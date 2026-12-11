import test from "node:test";
import assert from "node:assert/strict";
import { scan, SerialLink } from "../web/obd.js";
import { scanFaults, statusSummary } from "../web/garage.js";
import { readZev, zevResponders } from "../web/zev.js";

const confirmed = "1942330802", pending = "1942330402";
const empty = "7E8 06 59 42 33 AF 02 04";
const withFault = "7E8 10 0B 59 42 33 AF 02 04\r7E8 21 02 0A 80 1B 08";

function simulate(replies = {}) {
  return { commands: [], async command(cmd) {
    this.commands.push(cmd);
    return replies[cmd] ?? (cmd.startsWith("AT") ? "OK" : "NO DATA");
  } };
}

function vehicle(replies) {
  return simulate({ "22F41C": "7E8 04 62 F4 1C 33", [confirmed]: empty, [pending]: empty, ...replies });
}

// Generate synthetic VIN contents solely for the transport parser.
function vinFrames(ecu, fill = 0x58) {
  const byte = fill.toString(16);
  return [ecu + " 10 14 62 F8 02 " + [byte, byte, byte].join(" "),
    ecu + " 21 " + Array(7).fill(byte).join(" "),
    ecu + " 22 " + Array(6).fill(byte).join(" ") + " 31"].join("\r");
}

test("discovers exact, nonconflicting regulated-UDS responders on the negotiated CAN protocol", () => {
  const raw = ["7E8 03 7F 22 78", "7E8 04 62 F8 10 01", "7E9 04 62 F8 10 02",
    "7E9 04 62 F8 10 01", "7EA 05 62 F8 10 01 00", "7EB 04 62 F8 10 01",
    "711 04 62 F8 10 01", "7EC 04 62 F4 1C 01"].join("\r");
  assert.deepEqual(zevResponders(raw, 6), ["7E8", "7EB"]);
  assert.deepEqual(zevResponders("18 DA F1 03 04 62 F8 10 01\r18 DA F1 F1 04 62 F8 10 01", 9), ["18DAF103"]);
  assert.deepEqual(zevResponders(raw, 7), []);
  assert.deepEqual(zevResponders("NO DATA", 6), []);
  assert.deepEqual(zevResponders("7E8 04 62 F8 10 01", 5), []);
});

test("reads only the two physical propulsion groups, combines status by DTC, and decodes a functional VIN", async () => {
  const link = vehicle({ "22F802": vinFrames("7E8"),
    [confirmed]: "7E8 03 7F 19 78\r" + withFault,
    [pending]: withFault.slice(0, -2) + "04" });
  const { modules: [module], identity } = await readZev(link, 6, ["7E8", "7E8"]);
  assert.deepEqual(link.commands, ["22F802", "ATSH7E0", "ATCRA7E8", "22F41C", confirmed, pending, "ATD"]);
  assert.deepEqual(identity, { state: "read", vin: "X".repeat(16) + "1" });
  assert.deepEqual(module.records, [{ raw: "0A801B", code: "P0A80", fullCode: "P0A801B", status: 12 }]);
  assert.equal(module.role, "EV propulsion");
  assert.equal(module.via, "zev");
  assert.equal(module.state, "read");
  assert.equal(module.format, 4);
  assert.equal(module.availability, 0xaf);
});

test("reports a complete empty list only when both groups answered with a valid, consistent format", async () => {
  for (const market of ["33", "39", "3A", "1B", "38"]) {
    const link = vehicle({ "22F41C": "7E8 04 62 F4 1C " + market });
    const { modules: [m] } = await readZev(link, 8, ["7E8"]);
    assert.equal(m.state, "read");
    assert.deepEqual(m.records, []);
  }
  const badReplies = ["NO DATA", "7E8 03 7F 19 31", empty.replace("42 33", "42 34"),
    empty.replace("59 42", "59 02"), empty.replace("AF", "08"), empty.replace("AF", "FF"),
    empty.replace("02 04", "00 04"), empty + "\r" + empty, "7E8 07 59 42 33 AF 02 04 02",
    "7E8 10 0B 59 42 33 AF 02 04", empty.replace("7E8", "7E9"), withFault];
  for (const reply of badReplies) {
    const { modules: [m] } = await readZev(vehicle({ [pending]: reply }), 6, ["7E8"]);
    assert.equal(m.state, "partial", reply);
    assert.match(m.reason, /Pending list failed/);
    assert.deepEqual(m.records, []);
  }
});

test("retains whichever list answered, and rejects corrupt or duplicate DTC records", async () => {
  const pendingFault = withFault.slice(0, -2) + "04";
  const duplicate = "7E8 10 10 59 42 33 AF 02 04\r7E8 21 02 0A 80 1B 08 02 0A\r7E8 22 80 1B 08";
  for (const bad of ["NO DATA", withFault.replace("0A 80 1B", "00 00 00"), duplicate,
    withFault.replace("21 02", "21 03"), withFault.slice(0, -2) + "18"]) {
    const { modules: [m] } = await readZev(vehicle({ [confirmed]: bad, [pending]: pendingFault }), 6, ["7E8"]);
    assert.equal(m.state, "partial");
    assert.equal(m.records[0].status, 4);
  }
  const link = vehicle({ [confirmed]: withFault, [pending]: "NO DATA" });
  const { modules: [m] } = await readZev(link, 6, ["7E8"]);
  assert.equal(m.state, "partial");
  assert.equal(m.records[0].status, 8);
  const missing = await readZev(vehicle({ [confirmed]: "NO DATA", [pending]: "NO DATA" }), 6, ["7E8"]);
  assert.equal(missing.modules[0].state, "unavailable");
  assert.equal(missing.modules[0].format, null);
});

test("unknown, invalid or mismatched market and rejected setup never trigger fault reads", async () => {
  for (const market of ["7E8 04 62 F4 1C 01", "7E8 05 62 F4 1C 33 00", "7E8 03 7F 22 31",
    "7E9 04 62 F4 1C 33", "NO DATA"]) {
    const link = vehicle({ "22F41C": market, "22F802": vinFrames("7E8") });
    const result = await readZev(link, 6, ["7E8"]);
    assert.deepEqual(result.modules, []);
    assert.deepEqual(result.identity, { state: "unavailable" });
    assert.match(result.reason, /7E8/);
    assert.equal(link.commands.includes(confirmed), false);
  }
  const rejected = vehicle({ ATCRA7E8: "?" });
  const result = await readZev(rejected, 6, ["7E8"]);
  assert.match(result.reason, /addressing/);
  assert.deepEqual(rejected.commands, ["22F802", "ATSH7E0", "ATCRA7E8", "ATD"]);
  for (const [protocol, addresses] of [[6, []], [5, ["7E8"]], [7, ["7E8"]], [6, ["123", null]]]) {
    const link = simulate();
    assert.deepEqual((await readZev(link, protocol, addresses)).modules, []);
    assert.deepEqual(link.commands, []);
  }
});

test("addresses individual 29-bit ECUs; J1939-format HD events stay raw", async () => {
  const ecu = "18DAF104";
  const link = simulate({ "22F41C": ecu + " 04 62 F4 1C 1B",
    [confirmed]: withFault.replaceAll("7E8", ecu).replace("AF 02 04", "AF 02 02"),
    [pending]: empty.replace("7E8", ecu).replace("AF 02 04", "AF 02 02") });
  const { modules: [m] } = await readZev(link, 7, [ecu]);
  assert.equal(m.state, "read");
  assert.deepEqual(m.records, [{ raw: "0A801B", status: 8, code: null, fullCode: "0x0A801B" }]);
  assert.deepEqual(link.commands, ["22F802", "ATCP18", "ATSHDA04F1", "ATCRA18DAF104", "22F41C", confirmed, pending, "ATD"]);
  const ld = vehicle({ [confirmed]: empty.replace("AF 02 04", "AF 02 02") });
  assert.equal((await readZev(ld, 6, ["7E8"])).modules[0].state, "partial");
});

test("conflicting VINs with qualifying ECUs preserve fault results; unqualified replies do not identify the car", async () => {
  const link = vehicle({ "22F802": vinFrames("7E9") + "\r" + vinFrames("7EA", 0x59) });
  assert.deepEqual((await readZev(link, 6, ["7E8"])).identity, { state: "unavailable" });
  const both = vehicle({ "22F802": vinFrames("7E8") + "\r" + vinFrames("7E9", 0x59),
    "22F41C": "7E8 04 62 F4 1C 33\r7E9 04 62 F4 1C 33",
    [confirmed]: empty + "\r" + empty.replace("7E8", "7E9"),
    [pending]: empty + "\r" + empty.replace("7E8", "7E9") });
  const result = await readZev(both, 6, ["7E8", "7E9"]);
  assert.deepEqual(result.identity, { state: "conflict" });
  assert.deepEqual(result.modules.map(m => m.state), ["read", "read"]);
});

test("Scan vehicle includes EV faults when classic emissions is silent and the negotiated CAN interface answers", async () => {
  const link = vehicle({ ATDPN:"A6", "22F810":"7E8 04 62 F8 10 01", "22F802":vinFrames("7E8"), [confirmed]:withFault });
  const report = await scan(link, {}, undefined, () => ({ make:"Example", model:"Electric", year:"2026" }));
  assert.equal(report.kind, "zev");
  assert.equal(report.identity.vehicle.model, "Electric");
  assert.equal(scanFaults(report)[0].fullCode, "P0A801B");
  assert.deepEqual(report.results, []);
  assert.equal(report.raw.at(-1).command, "ATD");
  assert.ok(!link.commands.includes("03") && !link.commands.includes("1902AF"));
});

test("an unknown CAN protocol or failed EV market check never reports a clean scan", async () => {
  const unknown = vehicle({ ATDPN:"A0" });
  await assert.rejects(scan(unknown), /No OBD-II response/);
  assert.ok(!unknown.commands.includes("22F810"));
  const market = vehicle({ ATDPN:"A6", "22F810":"7E8 04 62 F8 10 01", "22F41C":"7E8 04 62 F4 1C 01" });
  await assert.rejects(scan(market), /market/);
  assert.ok(!market.commands.includes(confirmed));
  const partial = vehicle({ ATDPN:"A6", "22F810":"7E8 04 62 F8 10 01", [pending]:"NO DATA" });
  const report = await scan(partial);
  assert.equal(statusSummary({ report, alerts:[] }), "Last scan incomplete");
});

test("a matching G6 can read its vehicle controller, without claiming an inverter response", async () => {
  const vinReply = vinFrames("7E8").replace("62 F8 02", "49 02 01");
  const link = simulate({ ATDPN:"A6","0902":vinReply, "1901AF":"7E8 06 59 01 AF 00 00 01", "1902AF":"7E8 07 59 02 AF 12 34 56 08" });
  const report = await scan(link, {}, undefined, () => ({ make:"XPENG", model:"G6", year:"2025" }));
  const [fault] = scanFaults(report);
  assert.equal(report.kind, "ev-vcu");
  assert.equal(fault.role, "EV vehicle control");
  assert.equal(fault.fullCode, "P123456");
  assert.deepEqual(link.commands.filter(c=>c.startsWith("ATSH")), ["ATSH7E0"]);
});

test("a non-ZEV market response still permits a VIN-identified G6 vehicle controller scan", async () => {
  const vin = vinFrames("7E8").replace("62 F8 02", "49 02 01");
  const model = () => ({ make: "XPeng", model: "G6", year: "2025" });
  for (const supported of ["NO DATA", "41 00 00 00 00 00"]) {
    const link = simulate({ ATDPN: "A6", "0100": supported, "0902": vin, "22F810": "7E8 04 62 F8 10 01",
      "22F41C": "7E8 04 62 F4 1C 01", "1901AF": "7E8 06 59 01 AF 00 00 01", "1902AF": "7E8 07 59 02 AF 12 34 56 08" });
    const report = await scan(link, {}, undefined, model);
    assert.equal(scanFaults(report)[0].role, "EV vehicle control");
    assert.ok(!link.commands.includes(confirmed));
    assert.ok(link.commands.lastIndexOf("0902") > link.commands.indexOf("22F41C"));
  }
});

test("the serial transport rejects fault clearing, service writes and actuator commands before any adapter I/O", async () => {
  const link = new SerialLink({});
  for (const command of ["04", "14FFFFFF", "14FFFF33", "1003", "1101", "2701", "2EF19000", "2F123403", "3101FF00", "34", "08",
    "ATFCSD14FFFF33", "ATMA", "ATSH7E0\r04"]) {
    await assert.rejects(link.command(command), /Unsupported adapter command/);
  }
});

test("IONIQ 6 addresses only the evidenced motor controller and years on classic CAN", async () => {
  const vin = vinFrames("7E8").replace("62 F8 02", "49 02 01");
  const replies = { "0902": vin, ATDPN: "A6", "1901AF": "7EB 06 59 01 AF 00 00 01", "1902AF": "7EB 07 59 02 AF 12 34 56 08" };
  for (const year of ["2023", "2024"]) {
    const link = simulate(replies);
    const report = await scan(link, {}, undefined, () => ({ make: "Hyundai", model: "Ioniq 6", year }));
    const [module] = report.controllers.modules;
    assert.equal(report.kind, "ev-motor");
    assert.equal(module.role, "EV motor control");
    assert.equal(scanFaults(report)[0].ecu, "7EB");
    assert.ok(module.source.includes("/" + year + "/"));
    assert.deepEqual(link.commands.filter(c => c.startsWith("ATSH")), ["ATSH7E3"]);
  }
  for (const model of [{ model: "Ioniq 5", year: "2024" }, { model: "Ioniq 6", year: "2025" }]) {
    const link = simulate(replies);
    await assert.rejects(scan(link, {}, undefined, () => ({ make: "Hyundai", ...model })), /supported propulsion scan/);
    assert.ok(!link.commands.includes("ATSH7E3"));
  }
});
