import test from "node:test";
import assert from "node:assert/strict";
import { controllerCommand, controllerCoverage, readControllers } from "../web/controllers.js";
import { evCoverage } from "../web/ev-coverage.js";
import { transmissionProfiles } from "../web/profiles.js";
import { demoLink, scan } from "../web/obd.js";
import { scanFaults } from "../web/garage.js";
import { validateInput } from "../research.mjs";

function ecuName(ecu, acronym) {
  const name = acronym.padEnd(4, "\0") + "-Control".padEnd(16, "\0");
  const data = [0x49, 10, 1, ...Buffer.from(name)];
  const rows = [[0x10, data.length, ...data.splice(0, 6)]];
  while (data.length) rows.push([0x20 + rows.length, ...data.splice(0, 7)]);
  return rows.map(r => ecu + " " + r.map(b => b.toString(16).padStart(2,"0")).join(" ")).join("\r");
}
function reader(replies = {}) {
  const commands = [];
  return { commands, async command(cmd) {
    commands.push(cmd);
    return replies[cmd] ?? (cmd.startsWith("AT") ? "OK" : "NO DATA");
  } };
}
const known = { year: "2019", make: "Toyota", model: "Camry", country: "US", engine: "", region: "" };

test("an unknown protocol produces no enhanced adapter traffic", async () => {
  for (const protocol of [undefined, null, NaN, 6.5, "6", 10]) {
    const link = reader();
    assert.deepEqual((await readControllers(link, protocol, known)).modules, []);
    assert.deepEqual(link.commands, []);
  }
});

test("an ambiguous 29-bit setup acknowledgement stops before a targeted vehicle read", async () => {
  const ecu = "18DAF11D";
  for (const setup of ["ATCP18", "ATSHDA1DF1", "ATCRA18DAF11D"]) {
    const link = reader({ "090A":ecuName(ecu, "TCM"), [setup]:"ERROR\rOK" });
    assert.equal((await readControllers(link, 7)).modules[0].state, "unavailable");
    assert.deepEqual(link.commands.filter(c => !c.startsWith("AT")), ["090A"]);
    assert.deepEqual(link.commands.slice(-2), [setup, "ATD"]);
  }
});

test("live ECU names select multiple physical addresses on an unlisted vehicle without VIN", async () => {
  const names = [ecuName("7EB", "PCM1"), ecuName("7EA", "TCM2"), ecuName("7E9", "ECM")].join("\r");
  const link = reader({ "090A": names,
    "1901AF": "7EA 06 59 01 AF 00 00 01\r7EB 06 59 01 AF 00 00 00",
    "1902AF": "7EA 03 7F 19 78\r7EA 07 59 02 AF 07 30 16 09\r7EB 03 59 02 AF" });
  const result = await readControllers(link, 8);
  assert.deepEqual(result.modules.map(m => [m.role, m.ecu, m.records.length]), [["Powertrain","7EB",0], ["Transmission","7EA",1]]);
  assert.equal(result.modules[1].records[0].fullCode, "P073016");
  assert.ok(link.commands.includes("ATSH7E2") && link.commands.includes("ATSH7E3"));
  assert.ok(!link.commands.includes("ATSH7E1"));
  assert.equal(link.commands.at(-1), "ATD");
});

test("29-bit routing swaps the ECU and tester addresses and keeps private events raw", async () => {
  const ecu = "18DAF11D", link = reader({ "090A":ecuName(ecu, "TCM"), "1901AF":ecu+" 06 59 01 AF 01 00 01",
    "1902AF":ecu+" 07 59 02 AF 07 30 16 04" });
  const result = await readControllers(link, 7);
  assert.deepEqual(link.commands.slice(1,4), ["ATCP18","ATSHDA1DF1","ATCRA18DAF11D"]);
  const [fault] = scanFaults({ results:[], controllers:result });
  assert.equal(fault.fullCode, "0x073016");
  assert.deepEqual(fault.statuses, ["Pending"]);
  const body = { ...fault, status:"Pending", vehicle:known };
  assert.equal(validateInput(body).event.format, 1);
  assert.throws(() => validateInput({ ...body, code:"P0730" }), /match/);
});

test("a matched vehicle profile can address a nonstandard physical pair with directed flow control", async () => {
  const link = reader({ "1901AF":"709 06 59 01 AF 00 00 00", "1902AF":"709 03 59 02 AF" });
  const scan = await readControllers(link, 6, known);
  const [module] = scan.modules;
  assert.equal(module.state, "read");
  assert.equal(module.via, "profile");
  assert.equal(module.ecu, "709");
  assert.ok(controllerCoverage(scan)[0].includes("No faults reported"));
  assert.deepEqual(link.commands.slice(1,6), ["ATSH701","ATCRA709","ATFCSH701","ATFCSD300000","ATFCSM1"]);
  assert.ok(link.commands.every(c => c === "ATD" || controllerCommand(c)));
  const manual = reader();
  assert.equal((await readControllers(manual, 6, { ...known, transmission:"Manual/Standard" })).modules.length, 0);
  assert.deepEqual(manual.commands, ["090A"]);
  const legacy = reader();
  assert.match((await readControllers(legacy, 3, known)).reason, /classic CAN/);
  assert.deepEqual(legacy.commands, []);
});

test("live identity takes precedence over a model-year candidate and a conflict suppresses targeting", async () => {
  const link = reader({ "090A":ecuName("7EA","TCM") });
  const result = await readControllers(link, 6, known);
  assert.deepEqual(result.modules.map(m => m.ecu), ["7EA"]);
  assert.ok(!link.commands.includes("ATSH701"));
  const other = reader({ "090A": [ecuName("7E9","TCM"),ecuName("7E9","ECM")].join("\r") });
  assert.deepEqual((await readControllers(other,6)).modules,[]);
  assert.deepEqual(other.commands,["090A"]);
});

test("damaged, negative, foreign and inconsistent replies never become zero enhanced faults", async () => {
  for (const reply of ["NO DATA","7E9 03 7F 19 33","7E8 03 59 02 AF","7E9 10 0B 59 02 AF 07 30 00","7E9 03 59 02 AF","7E9 03 59 02 00"]) {
    const link = reader({ "090A":ecuName("7E9","TCM"), "1901AF":"7E9 06 59 01 AF 00 00 01", "1902AF":reply });
    const result = await readControllers(link,6);
    assert.equal(result.modules[0].state,"unavailable",reply);
    assert.ok(!controllerCoverage(result)[0].includes("No faults"));
    assert.equal(link.commands.at(-1),"ATD");
  }
});

test("a targeted emissions-only response preserves ECU and statuses and merges duplicate observations", async () => {
  const link = reader({ "090A":ecuName("7EA","TCM"), "03":"7EA 04 43 01 07 30", "07":"7EB 02 47 00" });
  const controllers = await readControllers(link,6);
  assert.equal(controllers.modules[0].state,"emissions");
  assert.deepEqual(controllers.modules[0].groups.map(g => g.name),["Stored"]);
  assert.match(controllerCoverage(controllers)[0], /Emissions only \(stored\)/);
  const results = [{ name:"Pending", codes:[{code:"P0730", ecu:"7EA"}] }];
  const faults = scanFaults({ results, controllers });
  assert.equal(faults.length,1);
  assert.deepEqual(faults[0].statuses,["Pending","Stored"]);
  assert.equal(faults[0].role,"Transmission");
});

test("the main scan keeps the full event in the report, dashboard and AI request", async () => {
  const report = await scan(demoLink);
  const [fault] = scanFaults(report);
  assert.equal(fault.fullCode,"P073000");
  assert.equal(fault.role,"Transmission");
  assert.deepEqual(fault.emissionsStatuses,["Stored"]);
  assert.equal(validateInput({ code:fault.code, status:fault.statuses[0], event:fault.event, vehicle:known }).event.fullCode,fault.fullCode);
  assert.equal(report.raw.at(-1).command,"ATD");
});

test("catalog entries have bounded year ranges, known physical addresses and evidence links", () => {
  const pairs = new Set();
  for (const p of transmissionProfiles) {
    assert.ok(p.make && p.model && /^https:\/\//.test(p.source));
    assert.ok(p.years.length === 2 && p.years.every(Number.isInteger) && p.years[0] <= p.years[1]);
    if (p.source.startsWith("https://github.com/OBDb/")) {
      const capture = new URL(p.source).pathname.match(/^\/OBDb\/[^/]+\/blob\/[0-9a-f]{40}\/tests\/test_cases\/(\d{4})\/commands\/[^/]+\.yaml$/);
      assert.ok(capture, "OBDb evidence must link to a specific revision and capture");
      assert.deepEqual(p.years, [Number(capture[1]), Number(capture[1])]);
    }
    if (p.request) {
      assert.ok([6,8].includes(p.protocol));
      assert.match(p.request,/^[0-7][0-9A-F]{2}$/);
      assert.match(p.ecu,/^[0-7][0-9A-F]{2}$/);
      assert.ok(p.request !== p.ecu && p.request !== "7DF");
    } else {
      assert.match(p.ecu, [7,9].includes(p.protocol) ? /^18DAF1[\dA-F]{2}$/ : /^7E[89A-F]$/);
    }
    for (let y = p.years[0]; y <= p.years[1]; y++) {
      const key = [p.make,p.model,y,p.protocol,p.ecu].join("/");
      assert.ok(!pairs.has(key),key);
      pairs.add(key);
    }
  }
  assert.ok(!controllerCommand("04") && !controllerCommand("14FFFFFF") && !controllerCommand("ATSH123"));
});

test("every catalog model year selects its documented address and accepts a simulated controller reply", async () => {
  for (const p of transmissionProfiles) {
    for (let year = p.years[0]; year <= p.years[1]; year++) {
      const count = p.rxAddress ? p.ecu + " " + p.rxAddress + " 06 59 01 AF 00 00 01" : p.ecu + " 06 59 01 AF 00 00 01";
      const list = p.rxAddress ? p.ecu + " " + p.rxAddress + " 10 07 59 02 AF 07 30\r" + p.ecu + " " + p.rxAddress + " 21 01 08" :
        p.ecu + " 07 59 02 AF 07 30 01 08";
      const link = reader({ "1901AF": count, "1902AF": list });
      const result = await readControllers(link, p.protocol, { make:p.make, model:p.model, year:String(year) });
      const module = result.modules.find(m => m.ecu === p.ecu);
      assert.equal(module?.records?.[0].fullCode, "P073001", [p.make,p.model,year].join(" "));
      assert.equal(module.via, "profile");
      const otherTarget = result.modules.some(m => m.ecu !== p.ecu);
      for (const cmd of link.commands) {
        assert.ok(cmd === "ATD" || controllerCommand(cmd) || (otherTarget && ["03", "07", "0A"].includes(cmd)), cmd);
      }
    }
  }
});

test("a stale garage profile cannot target a different VIN during an offline scan", async () => {
  const cmds = [];
  const vin = "7E8 10 14 49 02 01 5A 5A 5A\r7E8 21 54 45 53 54 31 30 4C\r7E8 22 41 30 30 30 30 30 31";
  const link = { command(cmd) { cmds.push(cmd); return cmd === "0902" ? vin : cmd === "090A" ? "NO DATA" : demoLink.command(cmd); } };
  await scan(link, { ...known, knownVin:"ZZZTEST10LA000002" }, undefined, async () => null);
  assert.ok(!cmds.includes("ATSH701"));
  cmds.length = 0;
  await scan(link, { ...known, knownVin:"ZZZTEST10LA000001" }, undefined, async () => null);
  assert.ok(cmds.includes("ATSH701"));
});

test("extended addressing requires the adapter to accept the receiver byte and every frame to match it", async () => {
  const p = transmissionProfiles.find(p => p.txAddress);
  const vehicle = { make:p.make, model:p.model, year:String(p.years[0]) };
  const rejected = reader({ ATCERF1:"?" });
  assert.equal((await readControllers(rejected, p.protocol, vehicle)).modules[0].state, "unavailable");
  assert.ok(!rejected.commands.includes("1901AF") && !rejected.commands.includes("1902AF"));
  assert.ok(rejected.commands.includes("ATFCSD18300000"));
  const wrongAddress = reader({ "1902AF":p.ecu + " 18 03 59 02 AF" });
  assert.equal((await readControllers(wrongAddress, p.protocol, vehicle)).modules[0].state, "unavailable");
});

test("a VIN family model needs its recorded series before selecting the truck profile", async () => {
  const p = transmissionProfiles.find(p => p.vinModel && p.seriesToken);
  const v = { make:p.make, model:p.vinModel, year:String(p.years[0]) };
  const noTrim = await readControllers(reader(),p.protocol,v);
  assert.ok(!noTrim.modules.some(m => m.source === p.source));
  const fit = await readControllers(reader(),p.protocol,{...v,series:"Truck / " + p.seriesToken});
  assert.ok(fit.modules.some(m => m.source === p.source));
});


test("make origins include EV notes and keep country searches distinct", () => {
  const origins = new Map();
  for (const { make, makeCountry } of [...transmissionProfiles, ...evCoverage]) {
    assert.ok(makeCountry);
    if (origins.has(make)) assert.equal(origins.get(make), makeCountry);
    origins.set(make, makeCountry);
  }
  const makesIn = country => [...origins].filter(([, origin]) => country === origin).map(([make]) => make).sort();
  for (const make of ["BYD", "Geely", "XPeng"]) assert.ok(makesIn("China").includes(make), make);
  for (const make of ["Genesis", "Hyundai", "Kia"]) assert.ok(makesIn("South Korea").includes(make), make);
  assert.ok(makesIn("Japan").includes("Toyota"));
});

test("a gearbox measurement at a powertrain address keeps its source and the responding ECU identity", async () => {
  const vehicle = { make: "Toyota", model: "Corolla", year: "2023" };
  const replies = { "1901AF": "708 06 59 01 AF 00 00 00", "1902AF": "708 03 59 02 AF" };
  for (const acronym of ["", "ECM", "PCM"]) {
    const link = reader({ ...replies, "090A": acronym ? ecuName("708", acronym) : "NO DATA" });
    const { modules: [module] } = await readControllers(link, 6, vehicle);
    assert.equal(module.role, "Powertrain");
    assert.equal(module.state, "read");
    assert.equal(module.via, acronym === "PCM" ? "name" : "profile");
    if (acronym) assert.equal(module.acronym, acronym);
    if (module.via === "profile") assert.ok(module.source.includes("Toyota-Corolla"));
  }
  const wrong = reader({ "090A": ecuName("708", "ABS") });
  assert.deepEqual((await readControllers(wrong, 6, vehicle)).modules, []);
});

test("the Mazda3 VIN spelling selects the recorded compact car gearbox", async () => {
  const link = reader();
  const { modules } = await readControllers(link, 6, { make: "Mazda", model: "Mazda3", year: "2024" });
  assert.ok(modules.some(module => module.ecu === "7E9" && module.source.includes("/Mazda-3/")));
});
