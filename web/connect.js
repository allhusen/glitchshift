import { scan, SerialLink } from "./obd.js";

const rates = [115200, 38400, 9600, 57600, 19200, 230400, 500000, 1000000, 2000000, 3000000];
const lastRate = new WeakMap();
export class MissingAdapter extends Error {}

export async function scanUsb(port, progress, profile, operation = scan) {
  progress("Finding the USB adapter’s speed…");
  let opened = false;
  for (const rate of new Set([lastRate.get(port), ...rates].filter(Boolean))) {
    const link = new SerialLink(port);
    let identified = false;
    try {
      await link.open(rate);
      opened = true;
      identified = await link.identifiesAdapter();
      if (!identified) continue;
      lastRate.set(port, rate);
      progress("USB adapter found. Reading the vehicle…");
      return await operation(link, profile, progress);
    } catch (error) {
      if (identified) throw error; // Preserve vehicle-level failures after the adapter handshake.
      if (error.name === "SecurityError" || error.name === "InvalidStateError" || port.connected === false) break;
    } finally { await link.close(); }
  }
  throw new MissingAdapter(opened ? "The selected device did not respond as an OBD-II reader." :
    "Could not open the USB reader. Check the cable and close other apps using it.");
}

export async function connectVehicle({ serial, wifi, progress, profile, pair = false, operation = scan }) {
  if (pair) {
    // requestPort must run from the click gesture. Never defer this to a network callback.
    let port;
    try {
      port = await serial.requestPort();
    } catch (error) {
      if (error.name === "NotFoundError") throw new DOMException("No USB reader selected. Plug in your OBD-II adapter and try again.", "NotFoundError");
      throw error;
    }
    return { report: await scanUsb(port, progress, profile, operation), connection: "usb" };
  }
  const ports = serial ? (await serial.getPorts().catch(() => [])).filter(p => p.connected !== false) : [];
  let usbProblem = "";
  if (ports.length === 1) {
    try { return { report: await scanUsb(ports[0], progress, profile, operation), connection: "usb" }; }
    catch (error) {
      if (!(error instanceof MissingAdapter)) throw error;
      usbProblem = error.message + " ";
    }
  }
  if (wifi) {
    progress("Looking for a Wi-Fi adapter…");
    const report = await wifi(profile);
    if (report) return { report, connection: "wifi" };
  }
  if (ports.length > 1) throw new MissingAdapter("Several USB devices have permission. Choose the reader connected to this vehicle.");
  const usbHelp = serial ? "For USB, choose your reader below." : "For USB, use desktop Chrome or Edge.";
  throw new MissingAdapter(usbProblem + (wifi ? "For Wi-Fi, join your adapter’s network and scan again. " : "") + usbHelp);
}
