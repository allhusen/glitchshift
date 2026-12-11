import test from "node:test";
import assert from "node:assert/strict";
import { liveDemo, recordLive } from "../web/live.js";
import { decodeTest, readMode06 } from "../web/mode06.js";
import { demoLink, scan } from "../web/obd.js";

async function capture(link, count) {
  const control = new AbortController(), samples = [];
  await recordLive(link, {
    signal: control.signal, interval: 0, faultInterval: 0,
    onSample(sample) {
      samples.push(sample);
      if (samples.length === count) control.abort();
    }
  });
  return samples;
}

test("a recording marks the first observation of a pending code and preserves readings on either side", async () => {
  const samples = await capture(liveDemo(), 6);
  assert.equal(samples[0].readings.length, 7);
  assert.equal(samples[0].readings.find(r => r.pid === 5).value, 85);
  assert.ok(samples.every(s => s.readings.every(r => r.ecu === "7E8" && r.time >= s.time)));
  assert.ok(samples[0].readings[0].value !== samples[3].readings[0].value);
  assert.equal(samples.flatMap(s => s.events).length, 1);
  assert.deepEqual(samples[3].events[0], { time:samples[3].events[0].time, ecu:"7E8", code:"P0301", status:"Pending", kind:"First observed" });
});

test("fault checks retain per-ECU baselines through missing replies and only request advertised sensors", async () => {
  const calls = [];
  let cycle = 0;
  const link = { command(cmd) {
    calls.push(cmd);
    if (cmd === "0100") return "41 00 00 10 00 00";
    if (cmd === "010C") { cycle++; return cycle === 2 ? "NO DATA" : "7E8 04 41 0C 0F A0\r7E9 04 41 0C 0C 80"; }
    if (cmd === "03") return cycle === 2 ? "NO DATA" : "7E8 04 43 01 03 01";
    if (cmd === "07") return (cycle === 1 ? "7E9 02 47 00" : "7E9 04 47 01 03 01");
    return demoLink.command(cmd);
  } };
  const [one, two, three] = await capture(link, 3);
  assert.deepEqual(one.readings.map(r => r.value), [1000,800]);
  assert.equal(one.events[0].kind, "At first check");
  assert.equal(one.events[0].ecu, "7E8");
  assert.equal(two.readings.length, 0);
  assert.ok(two.warnings.length);
  assert.equal(two.events[0].ecu, "7E9");
  assert.equal(two.events[0].kind, "First observed");
  assert.equal(three.events.length, 0);
  assert.ok(!calls.includes("010D"));
});

test("legacy samples use raw headerless replies and keep ambiguous values out of the timeline", async () => {
  let speedReads = 0;
  const link = { command(cmd) {
    if (cmd === "ATDPN") return "A3";
    if (cmd === "0100") return "41 00 00 08 00 00";
    if (cmd === "010D") return ++speedReads === 1 ? "41 0D 22" : "41 0D 08\r41 0D 22";
    if (cmd === "03") return "43 03 01 00 00 00 00";
    if (cmd === "07") return "47 00 00";
    return demoLink.command(cmd);
  } };
  const [valid, ambiguous] = await capture(link, 2);
  assert.equal(valid.readings[0].value, 34);
  assert.equal(valid.readings[0].ecu, null);
  assert.equal(valid.events[0].code, "P0301");
  assert.equal(ambiguous.readings.length, 0);
  assert.equal(ambiguous.warnings.length, 1);
});

test("disconnect returns partial samples and stops polling", async () => {
  const demo = liveDemo(), captured = [];
  const link = { command(cmd) {
    if (cmd === "0105") { this.failed = true; throw Error("unplugged"); }
    return demo.command(cmd);
  } };
  await assert.rejects(recordLive(link, { signal: new AbortController().signal, onSample: s => captured.push(s) }), /unplugged/);
  assert.equal(captured.length, 1);
  assert.equal(captured[0].readings.length, 2);
  assert.ok(captured[0].warnings.length);
});

test("a powered reader stops recording when the vehicle stops answering", async () => {
  const demo = liveDemo(), samples = [];
  let cycles = 0;
  const link = { command(cmd) {
    if (cmd === "010C") cycles++;
    return cycles > 1 ? "NO DATA" : demo.command(cmd);
  } };
  await assert.rejects(recordLive(link, {
    signal: AbortSignal.timeout(2000), interval: 0, onSample: s => samples.push(s)
  }), /vehicle stopped responding/);
  assert.ok(samples[0].readings.length);
  assert.equal(samples.length, 6);
  assert.ok(samples.at(-1).warnings.length);
});

test("stopping during setup prevents any further reader commands", async () => {
  const control = new AbortController(), calls = [];
  const link = { command(cmd) { calls.push(cmd); control.abort(); return "ELM327"; } };
  await assert.rejects(recordLive(link, { signal: control.signal, onSample: assert.fail }), { name: "AbortError" });
  assert.deepEqual(calls, ["ATZ"]);
});

test("a generic scan discovers advertised Mode 06 pages and decodes a multi-frame catalyst result", async () => {
  const report = await scan(demoLink, { year:"2014", make:"Toyota", model:"Camry" });
  assert.equal(report.mode06.state, "read");
  assert.deepEqual(report.raw.filter(r => r.command.startsWith("06")).map(r => r.command), ["0600","0620","0621"]);
  const [result] = report.mode06.tests;
  assert.equal(result.ecu, "7E8");
  assert.equal(result.name, "Catalyst · bank 1");
  assert.equal(result.value, 105);
  assert.equal(result.max, 100);
  assert.equal(result.status, "Outside limits");
});

test("Mode 06 signed scaling, inclusive boundaries, unknown units and unfinished tests stay distinct", () => {
  const bytes = [0x46, 1, 3, 0x82, 0xff,0xec, 0xff,0xec, 0,100, 1, 4, 0xff, 0,3, 0,0, 0,2];
  const [signed,unknown] = decodeTest(bytes,1,"7E8",true);
  assert.equal(signed.min, -2);
  assert.equal(signed.status, "Within limits");
  assert.equal(unknown.status, "Unrated");
  assert.deepEqual(unknown.raw, [3,0,2]);
  assert.equal(decodeTest([0x46,0xa2,0x0c,0x24,0,3,0,0,255,255],0xa2,"7E8",true)[0].status, "Full range reported");
  assert.equal(decodeTest([0x46,1,3,0x16,0,0,0,0,0,0],1,"7E9",true)[0].status, "No completed result");
  assert.throws(() => decodeTest(bytes.slice(0,-1),1,"7E9",true));
});

test("Mode 06 preserves valid 29-bit ECU results when another advertiser stays silent", async () => {
  const replies = { "0600":"18 DA F1 10 06 46 00 80 00 00 00\r18DAF118 06 46 00 80 00 00 00",
    "0601":"18 DA F1 10 10 0A 46 01 02 01 00 63\r18DAF110 21 00 00 00 64" };
  const result = await readMode06({ command: cmd => replies[cmd] },7);
  assert.equal(result.state, "partial");
  assert.equal(result.tests[0].ecu, "18DAF110");
  assert.equal(result.tests[0].status, "Within limits");
  assert.match(result.warnings.join(" "),/18DAF118/);
});

test("legacy Mode 06 compares the correct one-sided limits and handles absent support", async () => {
  const replies = { "0600":"46 00 FF 80 00 00 00", "0601":"46 01 8A 00 07 00 08\r46 01 0B 00 08 00 08" };
  const result = await readMode06({ command: cmd => replies[cmd] },3);
  assert.equal(result.state, "read");
  assert.deepEqual(result.tests.map(t => [t.cid,t.min,t.max,t.status]), [[10,8,null,"Outside limits"],[11,null,8,"Within limits"]]);
  const read = raw => readMode06({ command: () => raw },6);
  assert.equal((await read("NO DATA")).state, "unavailable");
  assert.equal((await read("7E8 06 46 00 00 00 00 00")).tests.length, 0);
  assert.equal((await read("7E8 03 7F 06 11")).state, "unavailable");
});
