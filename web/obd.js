import { readZev, zevResponders } from "./zev.js";
import { evController, wantsEvScan } from "./ev-coverage.js";
import { lines, hexBytes, canFrames, dtc, decodeCodePackets } from "./frames.js";
import { controllerCommand, readControllers } from "./controllers.js";
import { readMode06 } from "./mode06.js";
import { identifyVehicle, lookupVin, readVin } from "./vin.js";
// ELM327 auto-formatting inserts the request PCI and handles flow control.
// With headers enabled it displays the incoming CAN ID and ISO-TP frames.
const protocols = {
  1: "J1850 PWM", 2: "J1850 VPW", 3: "ISO 9141-2", 4: "KWP (slow init)",
  5: "KWP (fast init)", 6: "CAN 11-bit / 500 kbit/s", 7: "CAN 29-bit / 500 kbit/s",
  8: "CAN 11-bit / 250 kbit/s", 9: "CAN 29-bit / 250 kbit/s"
};
export { decodeCodePackets };
export const groups = { "03": "Stored", "07": "Pending", "0A": "Permanent" };

export function decodeGroup(raw, mode, protocol) {
  const can = protocol >= 6;
  const rows = lines(raw, mode);
  if (!rows.length) throw Error("Empty reply");
  const trouble = rows.find(r => /NO DATA|ERROR|STOPPED|UNABLE|BUFFER FULL|BUS BUSY|\?/.test(r));
  if (trouble) throw Error(trouble);
  const packets = can ? canFrames(rows, protocol === 7 || protocol === 9)
    : rows.map(r => ({ ecu: null, bytes: hexBytes(r.split(/\s+/)) }));
  return decodeCodePackets(packets, mode, can);
}

// Frame zero is the legislated emissions freeze frame. Keep the source ECU
// and triggering DTC together so another controller's snapshot cannot leak in.
const snapshotFields = {
  "020C00": { key: "rpm", size: 2, decode: ([a, b]) => (256 * a + b) / 4 },
  "020D00": { key: "speedKmh", size: 1, decode: ([a]) => a },
  "020500": { key: "coolantC", size: 1, decode: ([a]) => a - 40 }
};

async function freezeFrames(link, protocol) {
  const read = async (cmd, size) => {
    const rows = lines(await link.command(cmd), cmd);
    if (rows.length === 1 && rows[0] === "NO DATA") return [];
    return canFrames(rows, protocol === 7 || protocol === 9).filter(({ bytes }) =>
      bytes.length === size + 3 && bytes[0] === 0x42 &&
      bytes[1] === parseInt(cmd.slice(2, 4), 16) && bytes[2] === 0);
  };
  let triggers;
  try { triggers = await read("020200", 2); } catch { return []; }
  const frames = triggers.filter(({ bytes }) => bytes[3] || bytes[4])
    .map(({ ecu, bytes }) => ({ ecu, code: dtc(bytes[3], bytes[4]) }));
  if (!frames.length) return [];
  for (const [cmd, { key, size, decode }] of Object.entries(snapshotFields)) {
    try {
      for (const { ecu, bytes } of await read(cmd, size)) {
        const frame = frames.find(f => f.ecu === ecu);
        if (frame) frame[key] = decode(bytes.slice(3));
      }
    } catch { /* Optional PID. Omit unavailable measurements. */ }
  }
  return frames;
}

const commonMonitors = ["Misfire", "Fuel system", "Comprehensive components"];
const sparkMonitors = ["Catalyst", "Heated catalyst", "Evaporative system", "Secondary air", "A/C refrigerant",
  "Oxygen sensor", "Oxygen sensor heater", "EGR / variable valve timing"];
const dieselMonitors = ["Non-methane hydrocarbon catalyst", "NOx / SCR", null, "Boost pressure", null,
  "Exhaust gas sensor", "Particulate filter", "EGR / variable valve timing"];

export function decodeReadiness(raw, protocol) {
  const rows = lines(raw, "0101");
  const packets = protocol >= 6 ? canFrames(rows, protocol === 7 || protocol === 9)
    : rows.map(row => ({ ecu: null, bytes: hexBytes(row.split(/\s+/)) }));
  const controllers = [], warnings = [];
  for (const { ecu, bytes } of packets) {
    if (bytes.length !== 6 || bytes[0] !== 0x41 || bytes[1] !== 0x01) {
      warnings.push("Readiness unavailable for " + (ecu || "a controller") + ".");
      continue;
    }
    const [, , a, b, c, d] = bytes;
    const compression = Boolean(b & 8);
    const monitors = [];
    function add(names, supported, incomplete) {
      names.forEach((name, i) => {
        if (!name) return;
        const bit = 1 << i;
        monitors.push({ name, status: !(supported & bit) ? "Not supported" : incomplete & bit ? "Incomplete" : "Complete" });
      });
    }
    add(commonMonitors, b, b >> 4);
    add(compression ? dieselMonitors : sparkMonitors, c, d);
    controllers.push({ ecu, ignition: compression ? "Compression" : "Spark", mil: Boolean(a & 0x80), dtcCount: a & 0x7f, monitors });
  }
  if (!controllers.length) throw Error("No valid emissions readiness reply.");
  return { controllers, warning: warnings.join(" ") };
}

export async function scan(adapter, profile, progress = () => {}, resolveVin = lookupVin) {
  const raw = [];
  const link = { get failed() { return adapter.failed; }, async command(command) {
    const entry = { command, time: new Date().toISOString() };
    raw.push(entry);
    try {
      entry.response = await adapter.command(command);
      return entry.response;
    } catch (error) {
      entry.error = error.message;
      throw error;
    }
  } };
  try {
    return { ...await readVehicle(link, profile, progress, resolveVin), raw };
  } catch (error) {
    error.raw = raw;
    throw error;
  }
}

export async function initialize(link, { scanControllers = false, signal } = {}) {
  const ask = async cmd => {
    signal?.throwIfAborted();
    return lines(await link.command(cmd), cmd);
  };
  const ok = async cmd => {
    const reply = await ask(cmd);
    if (reply.length !== 1 || reply[0] !== "OK") throw Error("Adapter rejected " + cmd);
  };
  const version = (await ask("ATZ")).join(" ").slice(0, 80);
  for (const cmd of ["ATD", "ATE0", "ATL0", "ATS1", "ATH0", "ATSP0"]) await ok(cmd);
  const maps = (await ask("0100")).filter(r => /^41 00(?: [0-9A-F]{2}){4}$/.test(r)).map(r => hexBytes(r.split(" ").slice(2)));
  if (!maps.length && !scanControllers) throw Error("No OBD-II response. Park, switch the ignition on, and check the diagnostic adapter.");
  const protocol = Number((await ask("ATDPN")).join("\n").match(/^A?([1-9])$/)?.[1]);
  if (!maps.length && !(protocol >= 6 && protocol <= 9)) throw Error("No OBD-II response on an established CAN connection. Check vehicle and adapter compatibility.");
  if (!protocols[protocol]) throw Error("Unsupported OBD protocol");
  if (protocol >= 6) {
    for (const cmd of ["ATCAF1", "ATCFC1", "ATD0", "ATH1"]) await ok(cmd);
  }
  return { version, protocol, maps };
}

async function restoreCanScan(link, protocol) {
  // Physical EV reads restore the adapter defaults. Reopen ordinary discovery
  // only on the protocol this vehicle negotiated before the market check.
  if (link.failed) return false;
  try { return (await initialize(link, { scanControllers: true })).protocol === protocol; }
  catch { return false; }
}

async function scanZev(link, profile, protocol, version, resolveVin, priorIdentity) {
  if (protocol < 6 || protocol > 9 || link.failed) return null;
  let responders;
  try { responders = zevResponders(await link.command("22F810"), protocol); }
  catch { return null; }
  if (!responders.length) return null;
  const { modules, identity, reason } = await readZev(link, protocol, responders);
  let vehicle = identity;
  if (priorIdentity?.vin && identity.vin && priorIdentity.vin !== identity.vin) vehicle = { state: "conflict" };
  else if (identity.state !== "conflict" && priorIdentity?.state === "conflict") vehicle = priorIdentity;
  else if (identity.state !== "conflict" && priorIdentity?.vin && (!identity.vin || priorIdentity.vin === identity.vin)) vehicle = priorIdentity;
  if (!vehicle.vehicle) vehicle = await identifyVehicle(vehicle, resolveVin, profile);
  return { adapter: version, protocol: protocols[protocol], time: new Date().toISOString(), kind: "zev",
    results: [], frames: [], controllers: { modules, reason }, identity: vehicle };
}

async function readWithoutEmissions(link, profile, protocol, version, progress, resolveVin) {
  progress("Checking for electric propulsion diagnostics…");
  const zev = await scanZev(link, profile, protocol, version, resolveVin);
  if (zev?.controllers.modules.length) return zev;
  if (zev && !await restoreCanScan(link, protocol)) throw Error(zev.controllers.reason || "EV propulsion scan unavailable.");
  // An owner-entered or cached profile must refer to the VIN on this connection.
  const identity = await identifyVehicle(await readVin(link, protocol), resolveVin, profile);
  const vehicle = identity.vehicle ?? (identity.vin && identity.vin === profile?.knownVin ? profile : null);
  const target = evController(vehicle, protocol);
  if (target) {
    const controllers = await readControllers(link, protocol, vehicle);
    return { adapter: version, protocol: protocols[protocol], time: new Date().toISOString(),
      kind: target.role === "EV motor control" ? "ev-motor" : "ev-vcu",
      results: [], frames: [], controllers, identity };
  }
  throw Error(zev?.controllers.reason || "No OBD-II response or supported propulsion scan on this connection. Check the vehicle coverage list.");
}

async function readVehicle(link, profile, progress, resolveVin) {
  const { version, protocol, maps } = await initialize(link, { scanControllers: true });
  if (!maps.length) return readWithoutEmissions(link, profile, protocol, version, progress, resolveVin);
  const results = [];
  for (const [mode, name] of Object.entries(groups)) {
    try {
      results.push({ name, ...decodeGroup(await link.command(mode), mode, protocol) });
    } catch (error) {
      results.push({ name, codes: [], warning: error.message });
    }
  }
  let vinReply = { state: "unavailable" };
  if (!link.failed) {
    progress("Reading the vehicle VIN…");
    vinReply = await readVin(link, protocol);
  }
  // The decoder can use the network while the adapter reads vehicle data sequentially.
  const identification = identifyVehicle(vinReply, resolveVin, profile);
  const frames = protocol >= 6 && results.some(r => r.codes.length) ? await freezeFrames(link, protocol) : [];
  let readiness;
  try { readiness = decodeReadiness(await link.command("0101"), protocol); }
  catch { readiness = { controllers: [], warning: "The vehicle did not return usable readiness data." }; }
  progress("Reading emissions test results…");
  const mode06 = await readMode06(link, protocol);
  const report = { adapter: version, protocol: protocols[protocol], time: new Date().toISOString(),
    results, frames, readiness, mode06, identity: await identification };
  if (wantsEvScan(report.identity.vehicle)) {
    const ev = await scanZev(link, profile, protocol, version, resolveVin, report.identity);
    if (ev) {
      const combined = { ...report, identity: ev.identity, controllers: ev.controllers };
      if (ev.controllers.modules.length || !await restoreCanScan(link, protocol)) return combined;
      const vin = await readVin(link, protocol);
      if (!vin.vin || vin.vin !== report.identity.vin) return combined;
    }
  }
  progress("Checking powertrain controllers…");
  report.controllers = await readControllers(link, protocol, report.identity.vehicle ??
      (report.identity.vin && report.identity.vin === profile?.knownVin ? profile : null));
  return report;
}

const scanCommands = new Set(["22F810", "22F41C", "22F802", "1942330802", "1942330402", "ATI", "ATZ", "ATD", "ATE0", "ATL0", "ATS1", "ATH0", "ATSP0", "0100", "0101",
  "ATDPN", "ATCAF1", "ATCFC1", "ATD0", "ATH1",
  "0104", "0105", "0106", "0107", "010C", "010D", "0111", "0902", ...Object.keys(groups), "020200", ...Object.keys(snapshotFields)]);

export class SerialLink {
  constructor(port) { this.port = port; }

  async open(baudRate) {
    await this.port.open({ baudRate });
    this.opened = true;
    this.reader = this.port.readable.getReader();
    this.writer = this.port.writable.getWriter();
  }

  async identifiesAdapter(timeout = 1000) {
    const reply = lines(await this.command("ATI", timeout), "ATI");
    if (reply.some(line => /^(?:ELM32[079]|STN\d+|OBD[L ]?LINK|VLINKER)\b/i.test(line))) return true;
    // Some compatible adapters advertise their own brand. Verify an ELM-specific query.
    return lines(await this.command("ATDPN", timeout), "ATDPN").some(line => /^A?[0-9A-C]$/.test(line));
  }

  async command(cmd, timeout = cmd === "0100" ? 30000 : 6500) {
    if (typeof cmd !== "string" || (!scanCommands.has(cmd) && !controllerCommand(cmd) && !/^06[0-9A-F]{2}$/.test(cmd))) throw Error("Unsupported adapter command");
    if (this.failed) throw Error("Adapter disconnected or timed out");
    if (!this.opened) throw Error("Adapter connection is closed");
    if (this.pending) throw Error("An adapter command is already in progress");
    this.pending = true;
    let timer;
    const exchange = async () => {
      await this.writer.write(new TextEncoder().encode(cmd + "\r"));
      let buffer = "";
      const decoder = new TextDecoder();
      while (buffer.length < 65536) {
        const { value, done } = await this.reader.read();
        if (done) throw Error("Adapter disconnected");
        buffer += decoder.decode(value);
        if (buffer.includes(">")) return buffer.split(">")[0];
      }
      throw Error("Adapter reply exceeded buffer");
    };
    try {
      return await Promise.race([exchange(), new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("The adapter stopped responding. Check its power and connection.")), timeout);
      })]);
    } catch (error) {
      this.failed = true;
      throw error;
    } finally {
      clearTimeout(timer);
      this.pending = false;
    }
  }

  async close() {
    if (!this.opened) return;
    this.opened = false;
    try { await this.reader?.cancel(); } catch { /* Unplugged */ }
    try { await this.writer?.abort(); } catch { /* Unplugged */ }
    this.reader?.releaseLock();
    this.writer?.releaseLock();
    await this.port.close().catch(() => {});
  }
}

const example = { ATI: "ELM327 demo", ATZ: "ELM327 demo", "0100": "SEARCHING...\r41 00 BE 3F A8 13",
  "0600": "7E8 06 46 00 00 00 00 01", "0620": "7E8 06 46 20 80 00 00 00",
  "0621": "7E8 10 0A 46 21 80 01 00 69\r7E8 21 00 00 00 64",
  "090A": "7E9 10 17 49 0A 01 54 43 4D\r7E9 21 00 2D 54 72 61 6E 73\r7E9 22 6D 69 73 43 74 72 6C\r7E9 23 00 00 00",
  "1901AF": "7E9 06 59 01 AF 00 00 01", "1902AF": "7E9 07 59 02 AF 07 30 00 09",
  ATDPN: "A6", "0101": "7E8 06 41 01 81 07 65 04", "03": "7E8 04 43 01 03 01 00 00 00\r7E9 04 43 01 07 30 00 00 00", "07": "7E8 04 47 01 03 00 00 00 00",
  "0A": "7E8 02 4A 00 00 00 00 00 00", "020200": "7E8 05 42 02 00 03 01",
  "020C00": "7E8 05 42 0C 00 0C 80", "020D00": "7E8 04 42 0D 00 00", "020500": "7E8 04 42 05 00 73" };
export const demoLink = { command: async cmd => example[cmd] ?? "OK" };
