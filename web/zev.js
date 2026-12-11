import { addressing, eventCode } from "./controllers.js";
import { hexId, lines, packets } from "./frames.js";
import { isVin } from "./vin.js";

// SAE J1979-3 §§6.6, 7.2.2 and 8.1. SAE J1979DA's OBD-requirements
// enumeration is also published at https://pelican.clutch.engineering/cars/saej1979/parameters
const lightDuty = new Set([0x33, 0x39, 0x3a]);
const heavyDuty = new Set([0x1b, 0x38]);
const lists = [
  { name: "Confirmed", cmd: "1942330802", mask: 0x08 },
  { name: "Pending", cmd: "1942330402", mask: 0x04 }
];

// F810 is shared with emissions OBDonUDS. Its positive reply only identifies
// candidates for the individually addressed F41C market check.
export function zevResponders(raw, protocol) {
  const identified = new Map();
  try {
    for (const { ecu, bytes: b } of packets(raw, "22F810", protocol)) {
      if (!addressing(ecu, protocol) || pending(b, 0x22)) continue;
      const regulated = b.length === 4 && b[0] === 0x62 && b[1] === 0xf8 && b[2] === 0x10 && b[3] === 1;
      identified.set(ecu, regulated && identified.get(ecu) !== false);
    }
  } catch { return []; }
  return [...identified.keys()].filter(ecu => identified.get(ecu));
}

function pending(bytes, service) {
  return bytes.length === 3 && bytes[0] === 0x7f && bytes[1] === service && bytes[2] === 0x78;
}

async function addressedReply(link, cmd, protocol, ecu) {
  const service = parseInt(cmd.slice(0, 2), 16);
  const replies = packets(await link.command(cmd), cmd, protocol).filter(p => p.ecu === ecu);
  while (replies.length > 1 && pending(replies[0].bytes, service)) replies.shift();
  if (replies.length !== 1) throw Error("No unique response from the addressed ECU.");
  const b = replies[0].bytes;
  if (b.length === 3 && b[0] === 0x7f && b[1] === service) {
    throw Error("The ECU returned NRC " + hexId(b[2]) + ".");
  }
  return b;
}

function vinIdentity(replies, zevEcus) {
  const vins = new Set();
  for (const { ecu, bytes: b } of replies) {
    if (!zevEcus.has(ecu) || b[0] !== 0x62 || b[1] !== 0xf8 || b[2] !== 0x02) continue;
    if (b.length !== 20) return { state: "unavailable" };
    const vin = String.fromCharCode(...b.slice(3));
    if (!isVin(vin)) return { state: "unavailable" };
    vins.add(vin);
  }
  if (vins.size > 1) return { state: "conflict" };
  return vins.size ? { state: "read", vin: [...vins][0] } : { state: "unavailable" };
}

function faultList(b, mask, market) {
  if (b.length < 6 || b[0] !== 0x59 || b[1] !== 0x42 || b[2] !== 0x33 ||
      !(b[3] & mask) || !(b[4] & 2) || (b.length - 6) % 5) {
    throw Error("Incomplete or unrecognized ZEV propulsion list.");
  }
  const [, , , availability, severityAvailability, format] = b;
  // Passenger vehicles use SAE J2012-DA format 04. For an HD J1939-73
  // format 02 response, eventCode preserves the raw number.
  if (format !== 4 && !(format === 2 && heavyDuty.has(market))) throw Error("Unsupported DTC format.");
  const records = new Map();
  for (let i = 6; i < b.length; i += 5) {
    const [severity, high, middle, low, status] = b.slice(i, i + 5);
    const raw = [high, middle, low].map(hexId).join("");
    if (!(severity & 2) || (severity & ~severityAvailability) || !(status & mask) ||
        (status & ~availability) || raw === "000000" || records.has(raw)) throw Error("Invalid ZEV fault record.");
    records.set(raw, { raw, status, ...eventCode(raw, format) });
  }
  return { records, availability, severityAvailability, format };
}

async function readFaults(link, protocol, ecu, market) {
  let first;
  const records = new Map(), failures = [];
  for (const { name, cmd, mask } of lists) {
    try {
      if (link.failed) throw Error("Reader disconnected.");
      const result = faultList(await addressedReply(link, cmd, protocol, ecu), mask, market);
      if (first && (result.availability !== first.availability || result.format !== first.format ||
          result.severityAvailability !== first.severityAvailability)) throw Error("Inconsistent DTC list formats or masks.");
      first ??= result;
      for (const [raw, entry] of result.records) {
        const previous = records.get(raw);
        if (previous) previous.status |= entry.status;
        else records.set(raw, entry);
      }
    } catch (error) { failures.push(name + " list failed. " + error.message); }
  }
  return { role: "EV propulsion", via: "zev", ecu, market, availability: first?.availability ?? 0,
    format: first?.format ?? null, records: [...records.values()],
    state: first ? (failures.length ? "partial" : "read") : "unavailable", reason: failures.join(" ") };
}

// Called while the adapter is still functionally addressed. The caller passes
// only ECUs returned by zevResponders on the currently open link.
export async function readZev(link, protocol, responders) {
  const modules = [], zevEcus = new Set(), issues = [];
  const routes = [...new Set(responders)].filter(ecu => typeof ecu === "string" && addressing(ecu, protocol));
  const identity = { state: "unavailable" };
  if (!routes.length) return { modules, identity, reason: "No classic CAN ECU identified regulated UDS." };
  let vinReplies = [];
  try {
    try { vinReplies = packets(await link.command("22F802"), "22F802", protocol); }
    catch { /* VIN availability is independent of fault memory. */ }
    for (const ecu of routes) {
      if (link.failed) { issues.push("Reader disconnected before all ECU markets were checked."); break; }
      try {
        for (const cmd of addressing(ecu, protocol)) {
          const reply = lines(await link.command(cmd), cmd);
          if (reply.length !== 1 || reply[0] !== "OK") throw Error("Adapter rejected physical addressing.");
        }
        const b = await addressedReply(link, "22F41C", protocol, ecu);
        if (b.length !== 4 || b[0] !== 0x62 || b[1] !== 0xf4 || b[2] !== 0x1c) throw Error("Invalid market identifier.");
        const market = b[3];
        if (!lightDuty.has(market) && !heavyDuty.has(market)) {
          issues.push(ecu + " reported market identifier 0x" + hexId(market) + " outside supported ZEV markets.");
          continue;
        }
        zevEcus.add(ecu);
        modules.push(await readFaults(link, protocol, ecu, market));
      } catch (error) { issues.push(ecu + " market check failed. " + error.message); }
    }
  } finally {
    try { await link.command("ATD"); } catch { /* The reader may already be disconnected. */ }
  }
  return { modules, identity: vinIdentity(vinReplies, zevEcus), reason: issues.join(" ") };
}
