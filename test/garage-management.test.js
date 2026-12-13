import test from "node:test";
import assert from "node:assert/strict";
import { demoLink, scan } from "../web/obd.js";
import { carForScan, deleteVehicle, initialCar, newCar, storeCar, vehicleKey, withVehicleHistory } from "../web/garage.js";

const first = "ZZZTEST10LA000001", second = "ZZZTEST12LA000002";
const model = {year: "2020", make: "Example", model: "Hatchback"};
function browserStorage() {
  const entries = new Map();
  return { get length() { return entries.size; }, key: i => [...entries.keys()][i] ?? null,
    getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key) };
}
async function readCar(storage, current, vin) {
  const data = [0x49, 2, 1, ...Buffer.from(vin)];
  const chunks = [[0x10, data.length, ...data.slice(0, 6)], [0x21, ...data.slice(6, 13)], [0x22, ...data.slice(13)]];
  const reply = chunks.map(bytes => "7E8 " + Buffer.from(bytes).toString("hex").match(/../g).join(" ")).join("\r");
  const link = {command: cmd => cmd === "0902" ? reply : demoLink.command(cmd)};
  const report = await scan(link, {}, undefined, async () => model);
  const car = carForScan(storage, current, report.identity);
  car.report = {...report, source: "vehicle", connection: "usb"};
  storeCar(storage, car);
  return car;
}

test("scanning A, B, then A restores the matching VIN even when the cars are the same model", async () => {
  const storage = browserStorage();
  const a = await readCar(storage, newCar(), first);
  a.alerts.push("First vehicle warning");
  a.intervals.oil = {days: 31, distance: 200, recorded: "2026-01-04", unit: "mi"};
  storeCar(storage, a);
  const b = await readCar(storage, a, second);
  assert.deepEqual(b.alerts, []);
  assert.deepEqual(b.intervals, {});
  b.profile.engine = "Second vehicle engine";
  storeCar(storage, b);
  const again = await readCar(storage, initialCar(storage), first);
  assert.equal(again.vin, first);
  assert.deepEqual(again.alerts, a.alerts);
  assert.deepEqual(again.intervals, a.intervals);
  assert.equal(again.profile.engine, "");
  assert.equal(vehicleKey(again), vehicleKey(a));
  assert.equal(initialCar(storage).vin, first);
});

test("deletion is scoped to one VIN and can be retried after a recording storage error", async () => {
  const storage = browserStorage();
  const a = await readCar(storage, newCar(), first);
  const b = await readCar(storage, a, second);
  const history = vin => "glitchshift-odb.scan-history.vehicle/" + vin + "/123";
  const inspection = vin => "glitchshift-odb.inspection.vehicle/" + vin + "/123/brakes";
  for (const vin of [first, second]) {
    storage.setItem(history(vin), "scan");
    storage.setItem(inspection(vin), "photo");
  }
  const calls = [];
  await assert.rejects(deleteVehicle(storage, first, () => { throw Error("Database busy"); }), /busy/);
  assert.equal(storage.getItem(history(first)), "scan");
  assert.ok(storage.getItem("glitchshift-odb.garage." + vehicleKey(a)));
  await assert.rejects(deleteVehicle(storage, "", assert.fail), /VIN/);
  await deleteVehicle(storage, first, scope => calls.push(scope));
  assert.deepEqual(calls, ["car/vin." + first]);
  assert.deepEqual(initialCar(storage), b);
  assert.equal(storage.getItem(history(first)), null);
  assert.equal(storage.getItem(inspection(first)), null);
  assert.equal(storage.getItem(history(second)), "scan");
  assert.equal(storage.getItem(inspection(second)), "photo");
  assert.equal(storage.getItem("glitchshift-odb.garage." + vehicleKey(a)), null);
  await deleteVehicle(storage, second, () => {});
  assert.deepEqual(initialCar(storage), newCar());
  assert.equal(storage.length, 0);
  assert.deepEqual((await readCar(storage, newCar(), first)).alerts, []);
});

test("deletion refuses a VIN held by another tab's scan or recording", async () => {
  const lockers = {async request(name, options, fn) {
    assert.match(name, new RegExp(first + "$"));
    assert.equal(options.mode, "exclusive");
    assert.equal(options.ifAvailable, true);
    return fn(null);
  }};
  await assert.rejects(withVehicleHistory(first, "exclusive", assert.fail, lockers), /another tab/);
});
