import test from "node:test";
import assert from "node:assert/strict";
import { BluetoothReader } from "../web/bluetooth.js";
import { demoLink } from "../web/obd.js";

const vehicle = { year: "2020", make: "Example", model: "Hatchback" };
function veepeak({ acknowledged = true, drop, replies = {} } = {}) {
  const device = new EventTarget();
  const rx = new EventTarget();
  const audit = [];
  device.id = "test-adapter";
  rx.properties = { notify: true };
  rx.startNotifications = async () => audit.push("subscribed");
  const write = async bytes => {
    const cmd = new TextDecoder().decode(bytes).trim();
    audit.push(cmd);
    if (cmd === drop) { device.gatt.disconnect(); return; }
    const response = replies[cmd] ?? await demoLink.command(cmd);
    for (const part of [response.slice(0, 2), response.slice(2), "\r>"]) {
      const buffer = new TextEncoder().encode("xx" + part + "yy");
      rx.value = new DataView(buffer.buffer, 2, buffer.byteLength - 4);
      rx.dispatchEvent(new Event("characteristicvaluechanged"));
    }
  };
  const tx = { properties: { write: acknowledged, writeWithoutResponse: !acknowledged },
    writeValueWithResponse: acknowledged ? write : assert.fail,
    writeValueWithoutResponse: acknowledged ? assert.fail : write };
  device.gatt = {
    async connect() { this.connected = true; return this; },
    async getPrimaryService(id) {
      assert.equal(id, 0xfff0);
      return { async getCharacteristic(id) {
        if (id === 0xfff1) return rx;
        assert.equal(id, 0xfff2);
        return tx;
      } };
    },
    disconnect() {
      if (this.connected) device.dispatchEvent(new Event("gattserverdisconnected"));
      this.connected = false;
    }
  };
  return { device, audit };
}

test("the Veepeak chooser runs in the click gesture and subsequent BLE scans reuse its permission", async () => {
  const { device, audit } = veepeak();
  let selections = 0;
  const api = { requestDevice(options) {
    selections++;
    assert.ok(options.optionalServices.includes(0xfff0));
    return Promise.resolve(device);
  }, getDevices: async () => [device] };
  const values = new Map();
  const storage = { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v) };
  const reader = new BluetoothReader(api, storage);
  const first = reader.scan(vehicle, () => {});
  assert.equal(selections, 1);
  const { report, connection } = await first;
  assert.equal(connection, "ble");
  assert.ok(report.raw.some(entry => entry.command === "0902"));
  assert.equal(report.readiness.controllers[0].mil, true);
  assert.equal(device.gatt.connected, false);
  assert.deepEqual(audit.slice(0, 3), ["subscribed", "ATI", "ATZ"]);
  const reloaded = new BluetoothReader(api, storage);
  await reloaded.restore();
  await reloaded.scan(vehicle, () => {});
  assert.equal(selections, 1);
  await reloaded.scan(vehicle, () => {}, true);
  assert.equal(selections, 2);
});

test("write-without-response reads emissions diagnostics", async () => {
  const { device, audit } = veepeak({ acknowledged: false });
  const reader = new BluetoothReader({ requestDevice: async () => device });
  const { report } = await reader.scan({ year: "2015", make: "Toyota", model: "Camry" }, () => {});
  assert.equal(report.results[0].codes[0].code, "P0301");
  assert.ok(audit.includes("0101"));
});

test("an empty Bluetooth selection prompts for an adapter without assuming a brand or cause", async () => {
  const cancelled = new BluetoothReader({ requestDevice: async () => { throw new DOMException("Cancelled", "NotFoundError"); } });
  const progress = [];
  await assert.rejects(cancelled.scan(vehicle, message => progress.push(message)), {
    name: "NotFoundError", message: "No Bluetooth reader selected. Plug in your OBD-II adapter and try again."
  });
  assert.deepEqual(progress, ["Choose a Bluetooth OBD-II reader."]);
  assert.equal(cancelled.device, undefined);
});

test("a selected reader reports connection and compatibility failures at the corresponding stage", async () => {
  for (const [method, expected] of [["connect", /could not reach the selected Bluetooth reader/i],
    ["getPrimaryService", /lacks a compatible Bluetooth LE data channel/i]]) {
    const { device } = veepeak();
    device.gatt[method] = async () => { throw new DOMException("Missing", "NotFoundError"); };
    const reader = new BluetoothReader({ requestDevice: async () => device });
    await assert.rejects(reader.scan(vehicle, () => {}), expected);
  }
});

test("Bluetooth disconnects and unidentified readers do not fabricate scan results", async () => {
  for (const options of [{ drop: "0100" }, { replies: { ATI: "unknown", ATDPN: "?" } }]) {
    const { device, audit } = veepeak(options);
    const reader = new BluetoothReader({ requestDevice: async () => device });
    await assert.rejects(reader.scan(vehicle, () => {}), /disconnected|did not identify/i);
    assert.equal(device.gatt.connected, false);
    assert.ok(!audit.includes("0902"));
  }
});
