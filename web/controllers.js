import { decodeCodePackets, dtc, hexId, lines, packets } from "./frames.js";
import { evController } from "./ev-coverage.js";
import { transmissionProfiles } from "./profiles.js";

const statusMask = 0xaf;
const countRequest = "1901AF", listRequest = "1902AF";
const customHeaders = new Set(transmissionProfiles.filter(p => p.request).flatMap(p =>
  ["ATSH" + p.request, "ATCRA" + p.ecu, "ATFCSH" + p.request]));
export function controllerCommand(cmd) {
  return ["090A", countRequest, listRequest, "ATCP18", "ATFCSD300000", "ATFCSM1", "ATFCSM0",
    "ATCEA18", "ATCERF1", "ATFCSD18300000", "ATCEA"].includes(cmd) || customHeaders.has(cmd) ||
    /^ATSH(?:7E[0-7]|DA[\dA-F]{2}F1)$/.test(cmd) ||
    /^ATCRA(?:7E[89A-F]|18DAF1[\dA-F]{2})$/.test(cmd);
}

// Derive a physical request from a legislated OBD response address (ISO 15765-4).
export function addressing(ecu, protocol) {
  if ((protocol === 6 || protocol === 8) && /^7E[89A-F]$/.test(ecu)) {
    return ["ATSH" + hexId(parseInt(ecu, 16) - 8), "ATCRA" + ecu];
  }
  if ((protocol === 7 || protocol === 9) && /^18DAF1[\dA-F]{2}$/.test(ecu) && ecu.slice(-2) !== "F1") {
    return ["ATCP18", "ATSHDA" + ecu.slice(-2) + "F1", "ATCRA" + ecu];
  }
  return null;
}

function namedControllers(raw, protocol) {
  const names = new Map();
  for (const { ecu, bytes } of packets(raw, "090A", protocol)) {
    if (bytes[0] !== 0x49 || bytes[1] !== 10) continue;
    // Mode 09 InfoType 0A is one 20-byte name with a four-byte acronym and a hyphen.
    const valid = bytes.length === 23 && bytes[2] === 1 && bytes[7] === 45;
    const acronym = valid ? String.fromCharCode(...bytes.slice(3, 7)).replace(/[\x00 ]+$/, "") : "";
    // Two different identifications at a single address cannot establish its role.
    names.set(ecu, names.has(ecu) && names.get(ecu) !== acronym ? "" : acronym);
  }
  return names;
}

function targetsFor(names, vehicle, protocol) {
  const targets = [];
  for (const [ecu, acronym] of names) {
    const role = /^TCM[12]?$/.test(acronym) ? "Transmission" : /^PCM[12]?$/.test(acronym) ? "Powertrain" : null;
    if (role && addressing(ecu, protocol)) targets.push({ ecu, role, acronym, via: "name" });
  }
  const ev = evController(vehicle, protocol);
  if (ev) {
    const acronym = names.get(ev.ecu);
    if (!names.has(ev.ecu)) targets.push(ev);
    else {
      const expected = ev.role === "EV motor control" ? /^MCU[12]?$/ : /^VCU[12]?$/;
      if (expected.test(acronym)) targets.push({ ...ev, via: "name", acronym });
    }
  }
  if (!vehicle || targets.some(t => t.role === "Transmission") || /^manual\b/i.test(vehicle.transmission || "")) return targets;
  const match = text => text?.trim().normalize("NFD").replace(/\p{M}/gu, "").replace(/[ .-]/g, "").toLowerCase();
  const series = (vehicle.series || "").toUpperCase().split(/[^A-Z0-9]+/);
  const year = Number(vehicle.year);
  const candidates = transmissionProfiles.filter(p => p.protocol === protocol && match(p.make) === match(vehicle.make) &&
    (match(p.model) === match(vehicle.model) || (p.vinModel && match(p.vinModel) === match(vehicle.model) &&
      (!p.seriesToken || series.includes(p.seriesToken)))) &&
    year >= p.years[0] && year <= p.years[1] && (p.request || addressing(p.ecu, protocol)));
  // A variant is useful as a lead. Only the vehicle's own name reply confirms the role.
  for (const p of candidates) {
    if (targets.some(t => t.ecu === p.ecu)) continue;
    const target = { ecu: p.ecu, request: p.request, txAddress: p.txAddress, rxAddress: p.rxAddress };
    const acronym = names.get(p.ecu);
    if (/^TCM[12]?$/.test(acronym)) {
      targets.push({ ...target, role: "Transmission", acronym, via: "name" });
    } else if (p.role === "Powertrain" && /^PCM[12]?$/.test(acronym)) {
      targets.push({ ...target, role: "Powertrain", acronym, via: "name" });
    } else if (!names.has(p.ecu) || (p.role === "Powertrain" && /^ECM[12]?$/.test(acronym))) {
      targets.push({ ...target, role: p.role || "Profiled controller", via: "profile", acronym,
        variant: p.variant, source: p.source });
    }
  }
  return targets;
}

export function eventStatuses(status, availability) {
  return [[1, "Test failed"], [8, "Confirmed"], [4, "Pending"], [2, "Failed this cycle"],
    [32, "Failed since clear"], [128, "Warning requested"]]
    .filter(([bit]) => status & availability & bit).map(([, label]) => label);
}

export function eventCode(raw, format) {
  if (format !== 0 && format !== 4) return { code: null, fullCode: "0x" + raw };
  const code = dtc(parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16));
  return { code, fullCode: code + raw.slice(4) };
}

function udsReply(raw, cmd, protocol, target) {
  const replies = packets(raw, cmd, protocol, target.rxAddress).filter(p => p.ecu === target.ecu).map(p => p.bytes);
  const pending = b => b.length === 3 && b[0] === 0x7f && b[1] === 0x19 && b[2] === 0x78;
  while (replies.length > 1 && pending(replies[0])) replies.shift();
  if (replies.length !== 1) throw Error("No unique reply from the controller.");
  const [b] = replies;
  if (b[0] === 0x7f && b[1] === 0x19 && b.length === 3) throw Error("Controller declined or deferred the read (NRC " + hexId(b[2]) + ").");
  if (b[0] !== 0x59 || b[1] !== parseInt(cmd.slice(2, 4), 16) || !(b[2] & statusMask)) throw Error("Unrecognized controller reply.");
  return b;
}

async function readEventList(link, target, protocol) {
  const read = async cmd => udsReply(await link.command(cmd), cmd, protocol, target);
  let countReply, count, format = null;
  try {
    countReply = await read(countRequest);
  } catch (error) { if (link.failed) throw error; } // A controller may implement only the list request.
  if (countReply) {
    if (countReply.length !== 6) throw Error("Incomplete fault count.");
    count = countReply[4] * 256 + countReply[5];
    format = countReply[3];
  }
  const b = await read(listRequest);
  if (countReply && countReply[2] !== b[2]) throw Error("Controller reported inconsistent status support.");
  if ((b.length - 3) % 4) throw Error("Incomplete fault list.");
  const records = [];
  const seen = new Set();
  for (let i = 3; i < b.length; i += 4) {
    const raw = b.slice(i, i + 3).map(hexId).join("");
    const status = b[i + 3];
    if (raw === "000000" || seen.has(raw) || !(status & b[2] & statusMask)) throw Error("Invalid fault record.");
    records.push({ raw, status, ...eventCode(raw, format) });
    seen.add(raw);
  }
  if (count !== undefined && count !== records.length) throw Error("Fault count changed or the list is incomplete. Scan again.");
  return { ...target, state: "read", records, availability: b[2], format };
}

async function readTarget(link, target, protocol) {
  const { ecu, request, txAddress, rxAddress } = target;
  const setup = request ? ["ATSH" + request, "ATCRA" + ecu, "ATFCSH" + request,
    "ATFCSD" + (txAddress || "") + "300000", "ATFCSM1"] : addressing(ecu, protocol);
  if (txAddress) setup.push("ATCEA" + txAddress, "ATCER" + rxAddress);
  for (const cmd of setup) {
    const reply = lines(await link.command(cmd), cmd);
    if (reply.length !== 1 || reply[0] !== "OK") throw Error("Adapter rejected controller addressing.");
  }
  try { return await readEventList(link, target, protocol); }
  catch (error) {
    if (target.role === "EV vehicle control" || target.role === "EV motor control") return { ...target, state: "unavailable", reason: error.message };
    const groups = [];
    for (const [mode, name] of [["03", "Stored"], ["07", "Pending"], ["0A", "Permanent"]]) {
      if (link.failed) break;
      try {
        const data = packets(await link.command(mode), mode, protocol, rxAddress).filter(p => p.ecu === ecu);
        if (data.length !== 1) continue;
        const result = decodeCodePackets(data, mode, true);
        if (!result.warning) groups.push({ name, codes: result.codes });
      } catch { /* Keep the individual modes that the addressed controller answered. */ }
    }
    return { ...target, state: groups.length ? "emissions" : "unavailable", groups, reason: error.message };
  }
}

export async function readControllers(link, protocol, vehicle) {
  if (![6, 7, 8, 9].includes(protocol)) return { modules: [], reason: "Enhanced controller reads require classic CAN." };
  let names = new Map();
  try { names = namedControllers(await link.command("090A"), protocol); }
  catch { /* Some vehicles omit ECU names. A matching vehicle profile may supply a candidate. */ }
  if (link.failed) return { modules: [], reason: "The reader disconnected during discovery." };
  const targets = targetsFor(names, vehicle, protocol);
  if (!targets.length) return { modules: [], reason: "No transmission or powertrain controller identified for an enhanced read." };
  const modules = [];
  try {
    let customFlow = false, extendedAddress = false;
    for (const target of targets) {
      try {
        if (extendedAddress && lines(await link.command("ATCEA"), "ATCEA").join("\n") !== "OK") throw Error("Could not restore standard addressing.");
        if (customFlow && lines(await link.command("ATFCSM0"), "ATFCSM0").join("\n") !== "OK") throw Error("Could not restore automatic flow control.");
        customFlow = Boolean(target.request);
        extendedAddress = Boolean(target.txAddress);
        modules.push(await readTarget(link, target, protocol));
      }
      catch (error) { modules.push({ ...target, state: "unavailable", reason: error.message }); }
    }
  } finally {
    // Enhanced reads run last. Release physical addressing before closing the adapter.
    try { await link.command("ATD"); } catch { /* Connection already lost. */ }
  }
  return { modules };
}

export function addControllerFaults(standard, controllers) {
  const faults = [], matched = new Set();
  for (const module of controllers?.modules ?? []) {
    for (const group of module.groups ?? []) for (const { code, ecu } of group.codes) {
      const key = code + "/" + ecu;
      const fault = standard.get(key) ?? { code, ecu, statuses: [] };
      fault.role = module.role;
      if (!fault.statuses.includes(group.name)) fault.statuses.push(group.name);
      standard.set(key, fault);
    }
    for (const record of module.records ?? []) {
      const key = record.code + "/" + module.ecu;
      const related = module.format === 0 ? standard.get(key) : null;
      if (related) matched.add(key);
      const { ecu, format, availability, role } = module;
      faults.push({ code: record.code ?? record.fullCode, fullCode: record.fullCode, ecu, role,
        event: { raw: record.raw, format, availability, status: record.status, role },
        statuses: eventStatuses(record.status, availability), emissionsStatuses: related?.statuses, frame: related?.frame });
    }
  }
  for (const key of matched) standard.delete(key);
  return faults;
}

export function controllerCoverage(controllers) {
  if (!controllers) return [];
  if (!controllers.modules.length) return [controllers.reason];
  const summaries = controllers.modules.map(m => {
    const label = m.role + " · " + m.ecu;
    if (m.state === "partial") return label + " · Partial read. " + m.reason;
    if (m.state === "emissions") return label + " · Emissions only (" + m.groups.map(g => g.name.toLowerCase()).join(", ") + "). Enhanced faults unavailable.";
    if (m.state !== "read") return label + " · Unavailable. " + m.reason;
    return label + " · " + (m.records.length ? m.records.length + (m.records.length === 1 ? " fault" : " faults") : "No faults reported");
  });
  if (controllers.reason) summaries.push(controllers.reason);
  return summaries;
}

export function validatedEvent(body) {
  const event = body.event;
  if (!event || !["Transmission", "Powertrain", "Profiled controller", "EV propulsion", "EV vehicle control", "EV motor control"].includes(event.role) ||
      typeof event.raw !== "string" || !/^[0-9A-F]{6}$/.test(event.raw) || event.raw === "000000") throw Error("Invalid controller event.");
  const byte = n => Number.isInteger(n) && n >= 0 && n <= 255;
  if (!(event.format === null || byte(event.format)) || !byte(event.status) || !byte(event.availability)) throw Error("Invalid controller status.");
  const { code, fullCode } = eventCode(event.raw, event.format);
  if (body.code !== (code ?? fullCode) || !eventStatuses(event.status, event.availability).includes(body.status)) throw Error("Controller event does not match the scanned code.");
  return { role: event.role, raw: event.raw, format: event.format, status: event.status, availability: event.availability, fullCode };
}
