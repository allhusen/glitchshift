import test from "node:test";
import assert from "node:assert/strict";
import { connectVehicle, MissingAdapter } from "../web/connect.js";
import { demoLink, scan } from "../web/obd.js";
import { carKey, initialCar, loadCar, newCar, scanFaults, scanForExport, serviceReading, serviceSummary, statusSummary, storeCar } from "../web/garage.js";

function fakeReader(rate, audit, overrides = {}) {
  return {
    async open(options) {
      audit.push(["open", options.baudRate]);
      const mismatch = options.baudRate !== rate;
      let rx;
      this.readable = new ReadableStream({ start(c) { rx = c; } });
      this.writable = new WritableStream({ async write(buf) {
        const cmd = new TextDecoder().decode(buf).trim();
        audit.push([cmd, options.baudRate]);
        const reply = mismatch ? "?" : overrides[cmd] ?? await demoLink.command(cmd);
        rx.enqueue(new TextEncoder().encode(reply + "\r>"));
      } });
    },
    async close() { audit.push(["close"]); }
  };
}

test("an authorized reader finds its speed without a picker and tries the working speed first next time", async () => {
  const log = [], reader = fakeReader(38400, log);
  const args = { progress() {}, serial: { getPorts: async () => [reader] }, wifi: assert.fail,
    profile: { year: "2020", make: "Example", model: "Hatchback" } };
  const { connection, report } = await connectVehicle(args);
  assert.equal(connection, "usb");
  assert.ok(report.readiness.controllers.length);
  assert.equal(report.results[0].codes[0].code, "P0301");
  assert.deepEqual(log.filter(([cmd]) => cmd === "open"), [["open", 115200], ["open", 38400]]);
  assert.equal(log.find(([cmd]) => cmd === "ATZ")[1], 38400);
  assert.equal(log.filter(([cmd]) => cmd === "close").length, 2);
  log.length = 0;
  await connectVehicle(args);
  assert.deepEqual(log.filter(([cmd]) => cmd === "open"), [["open", 38400]]);
});

test("a confirmed adapter preserves the vehicle error without retrying another vehicle", async () => {
  const port = fakeReader(115200, [], { "0100": "NO DATA" });
  await assert.rejects(connectVehicle({ progress() {}, serial: { getPorts: async () => [port] }, wifi: assert.fail }), /No OBD-II response/);
});

test("USB picker guidance applies only when no port was selected", async () => {
  const missing = new DOMException("Missing", "NotFoundError");
  const serial = { async requestPort() { throw missing; } };
  const options = { serial, pair: true, progress() {} };
  await assert.rejects(connectVehicle(options), {
    name: "NotFoundError", message: "No USB reader selected. Plug in your OBD-II adapter and try again."
  });
  serial.requestPort = async () => fakeReader(115200, []);
  await assert.rejects(connectVehicle({ ...options, operation() { throw missing; } }), error => error === missing);
});

test("Wi-Fi works without browser serial support, and multiple USB readers require explicit selection", async () => {
  const report = await scan(demoLink);
  assert.deepEqual(await connectVehicle({ wifi: async () => report, progress() {} }), { connection: "wifi", report });
  const serial = { getPorts: async () => [{}, {}], requestPort: () => fakeReader(115200, []) };
  await assert.rejects(connectVehicle({ serial, wifi: async () => null, progress() {} }), MissingAdapter);
  assert.equal((await connectVehicle({ serial, wifi: assert.fail, pair: true, progress() {} })).connection, "usb");
  await assert.rejects(connectVehicle({ wifi: async () => null, progress() {} }), /Chrome or Edge/);
});

test("a silent port times out, releases its reader, and opens at the correct speed", async () => {
  const audit = [];
  const port = fakeReader(38400, audit);
  const open = port.open.bind(port);
  port.open = async options => {
    await open(options);
    if (options.baudRate === 115200) port.writable = new WritableStream({ write() {} });
  };
  const { report } = await connectVehicle({ serial: { getPorts: async () => [port] }, wifi: assert.fail, progress() {} });
  assert.ok(report.results.length);
  assert.equal(audit.filter(([cmd]) => cmd === "close").length, 2);
  assert.equal(port.readable.locked, false);
});

test("owner warnings survive empty scans and reload, and stay tied to the selected car", async () => {
  const saved = new Map();
  const store = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
  assert.deepEqual(initialCar(store), newCar());
  const car = newCar({ year: "2020", make: "Example", model: "Hatchback" });
  car.alerts.push("Check engine light");
  assert.equal(car.report, null);
  car.vin = "ZZZTEST10LA000001";
  car.report = { source: "vehicle", connection: "ble", identity: { state: "read", vin: car.vin },
    results: [{ name: "Stored", codes: [], warning: "" }], frames: [] };
  assert.match(statusSummary(car), /warning reported/);
  car.alerts = [];
  storeCar(store, car);
  assert.deepEqual(initialCar(store), car);
  const other = newCar({ year: "2020", make: "Ford", model: "Focus" });
  assert.equal(loadCar(store, carKey(other.profile), other).report, null);
  car.report.results[0].warning = "NO DATA";
  assert.match(statusSummary(car), /incomplete/);
  const report = await scan(demoLink);
  report.results[1].codes.push(report.results[0].codes[0]);
  const repeated = report.results[0].codes[0];
  const fault = scanFaults(report).find(f => f.code === repeated.code && f.ecu === repeated.ecu);
  assert.deepEqual(fault.statuses, ["Stored", "Pending"]);
});

test("service dates count down across calendar boundaries and distance stays tied to the recorded date", () => {
  const reading = serviceReading({ days: "2", distance: "500", unit: "mi", recorded: "2024-02-28" });
  assert.equal(serviceSummary(reading, "2024-02-29").headline, "In 1 day");
  assert.equal(serviceSummary(reading, "2024-03-01").headline, "Service due");
  assert.match(serviceSummary(reading, "2024-03-02").detail, /500 mi remaining at last reading/);
  const distanceOnly = serviceReading({ days: "", distance: "0", unit: "km", recorded: "2024-02-29" });
  assert.equal(distanceOnly.days, null);
  assert.equal(serviceSummary(distanceOnly).due, true);
  assert.match(serviceSummary(undefined).headline, /unknown/);
  assert.throws(() => serviceReading({ ...reading, recorded: "2024-02-30" }));
  assert.throws(() => serviceReading({ ...reading, days: "", distance: "" }));
});

test("a Wi-Fi endpoint that cannot identify an ELM reader receives no vehicle or reset commands", async () => {
  const { Duplex } = await import("node:stream");
  const { scanWifi, WifiUnavailable } = await import("../wifi.mjs");
  const cmds = [];
  const socket = new Duplex({
    read() {},
    write(chunk, enc, done) {
      cmds.push(chunk.toString().trim());
      this.push(Buffer.from("unrecognized\r>"));
      done();
    }
  });
  await assert.rejects(scanWifi(() => {
    setImmediate(() => socket.emit("connect"));
    return socket;
  }), WifiUnavailable);
  assert.deepEqual(cmds, ["ATI", "ATDPN"]);
});

test("exported reports credit adapted profile data and preserve the vehicle's own observations", () => {
  const vehicle = { make: "Example", model: "Example" };
  const module = { source: "https://github.com/OBDb/Example/blob/revision/sample", records: [] };
  const report = { identity: { vehicle }, raw: [], controllers: { modules: [module] } };
  const file = scanForExport(report, vehicle);
  assert.equal(file.profileDataAttribution.creator, "OBDb contributors");
  assert.equal(file.profileDataAttribution.license, "CC BY-SA 4.0");
  assert.equal(file.controllers.modules[0].source, module.source);
  assert.deepEqual(file.vehicleProfile, vehicle);
  assert.ok(!("profileDataAttribution" in report));
  const unprofiled = scanForExport({ raw: [] }, vehicle);
  assert.deepEqual(unprofiled, { raw: [], ownerEnteredVehicle: vehicle });
});
