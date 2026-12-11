import { scan, SerialLink } from "./obd.js";

// OBDCheck BLE serial service: FFF1 carries replies and FFF2 accepts ELM commands.
const serviceId = 0xfff0;
const unsupportedChannel = "The selected reader lacks a compatible Bluetooth LE data channel. Choose another reader.";
const chooser = {
  filters: [{ namePrefix: "VEEPEAK" }, { namePrefix: "Veepeak" }, { services: [serviceId] }],
  optionalServices: [serviceId]
};

async function scanDevice(device, profile, progress, operation) {
  const gatt = device.gatt;
  if (!gatt) throw Error("This device has no Bluetooth LE connection.");
  let rx, tx, stream, link, waiting = false, closed = false, timer;
  const disconnected = () => stream?.error(Error("Bluetooth reader disconnected."));
  const receive = event => {
    if (!waiting || closed) return;
    const value = event.target.value;
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    stream.enqueue(bytes.slice());
    if (bytes.includes(62)) waiting = false; // ELM prompt '>'
  };
  async function open() {
    const server = await gatt.connect().catch(error => {
      if (error.name === "NotFoundError") throw Error("Could not reach the selected Bluetooth reader. Check that it’s plugged in and nearby.");
      throw error;
    });
    if (closed) return;
    try {
      const service = await server.getPrimaryService(serviceId);
      rx = await service.getCharacteristic(0xfff1);
      tx = await service.getCharacteristic(0xfff2);
    } catch (error) {
      if (error.name === "NotFoundError") throw Error(unsupportedChannel);
      throw error;
    }
    if (closed) return;
    if (!(rx.properties.notify || rx.properties.indicate) || !(tx.properties.write || tx.properties.writeWithoutResponse)) {
      throw Error(unsupportedChannel);
    }
    rx.addEventListener("characteristicvaluechanged", receive);
    await rx.startNotifications();
  }
  device.addEventListener("gattserverdisconnected", disconnected);
  try {
    progress("Connecting to the Bluetooth LE reader…");
    await Promise.race([open(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error("Bluetooth connection timed out. Check reader power and close other diagnostic apps.")), 12000);
    })]);
    clearTimeout(timer);
    const readable = new ReadableStream({ start(controller) { stream = controller; } });
    const writable = new WritableStream({ write(bytes) {
      waiting = true;
      // All allowlisted ELM commands including CR fit within the default 20-byte GATT payload.
      return tx.properties.write ? tx.writeValueWithResponse(bytes) : tx.writeValueWithoutResponse(bytes);
    } });
    link = new SerialLink({ readable, writable, open: async () => {}, close: async () => {} });
    await link.open();
    if (!await link.identifiesAdapter(3500)) throw Error("The selected Bluetooth device did not identify as an OBD-II reader.");
    progress("Bluetooth reader connected. Reading the vehicle…");
    return await operation(link, profile, progress);
  } finally {
    closed = true;
    clearTimeout(timer);
    rx?.removeEventListener("characteristicvaluechanged", receive);
    device.removeEventListener("gattserverdisconnected", disconnected);
    gatt.disconnect(); // Also cancels a pending connection and releases remote subscriptions.
    await link?.close();
  }
}

export class BluetoothReader {
  constructor(bluetooth, storage) {
    this.bluetooth = bluetooth;
    this.storage = storage;
  }

  async restore() {
    try {
      const id = this.storage?.getItem("glitchshift-odb.ble-device");
      if (id && this.bluetooth?.getDevices) {
        this.device = (await this.bluetooth.getDevices()).find(device => device.id === id);
      }
    } catch { /* The scan button can still request permission. */ }
  }

  async scan(profile, progress, choose = false, operation = scan) {
    if (!this.bluetooth?.requestDevice) throw Error("For Bluetooth LE, open Glitchshift in desktop Chrome or Edge.");
    if (choose || !this.device) {
      progress("Choose a Bluetooth OBD-II reader.");
      // Called directly from Scan vehicle while the browser click gesture is active.
      try {
        this.device = await this.bluetooth.requestDevice(chooser);
      } catch (error) {
        if (error.name === "NotFoundError") throw new DOMException("No Bluetooth reader selected. Plug in your OBD-II adapter and try again.", "NotFoundError");
        throw error;
      }
      try { this.storage?.setItem("glitchshift-odb.ble-device", this.device.id); } catch { /* Session only. */ }
    }
    return { report: await scanDevice(this.device, profile, progress, operation), connection: "ble" };
  }
}
