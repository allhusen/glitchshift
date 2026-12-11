import test from "node:test";
import assert from "node:assert/strict";
import { decodeReadiness, scan, demoLink } from "../web/obd.js";

test("readiness decodes spark and diesel monitors per ECU and ignores unsupported completion bits", () => {
  const data = decodeReadiness("7E8 06 41 01 82 17 05 06\r7E9 06 41 01 00 08 C0 40", 6);
  const [spark, diesel] = data.controllers;
  const status = (ctl, name) => ctl.monitors.find(m => m.name === name)?.status;
  assert.equal(data.warning, "");
  assert.equal(spark.ecu, "7E8");
  assert.equal(spark.dtcCount, 2);
  assert.equal(spark.mil, true);
  assert.equal(status(spark, "Misfire"), "Incomplete");
  assert.equal(status(spark, "Fuel system"), "Complete");
  assert.equal(status(spark, "Evaporative system"), "Incomplete");
  assert.equal(status(spark, "Heated catalyst"), "Not supported");
  assert.equal(diesel.ignition, "Compression");
  assert.equal(diesel.mil, false);
  assert.equal(status(diesel, "Particulate filter"), "Incomplete");
  assert.equal(status(diesel, "Evaporative system"), undefined);
});

test("legacy and extended CAN readiness use the vehicle-reported ignition type", () => {
  const legacy = decodeReadiness("41 01 00 0F 08 00", 3).controllers[0];
  assert.equal(legacy.ecu, null);
  assert.equal(legacy.monitors.find(m => m.name === "Boost pressure").status, "Complete");
  const extended = decodeReadiness("18 DA F1 10 06 41 01 00 07 05 00", 7).controllers[0];
  assert.equal(extended.ecu, "18DAF110");
  assert.equal(extended.ignition, "Spark");
  assert.throws(() => decodeReadiness("NO DATA", 6));
  assert.throws(() => decodeReadiness("7E8 04 41 01 00 07", 6));
  const mixed = decodeReadiness("7E8 06 41 01 00 00 00 00\r7E9 03 7F 01 11", 6);
  assert.equal(mixed.controllers.length, 1);
  assert.ok(!mixed.controllers[0].monitors.some(m => m.status === "Complete"));
  assert.match(mixed.warning, /7E9/);
});

test("raw records retain literal replies and transport errors without affecting other scan results", async () => {
  const report = await scan({ async command(cmd) {
    if (cmd === "0101") throw Error("Lost reply");
    if (cmd === "07") return "07\rNO DATA\r";
    return demoLink.command(cmd);
  } });
  assert.equal(report.raw.find(e => e.command === "07").response, "07\rNO DATA\r");
  assert.equal(report.raw.find(e => e.command === "0101").error, "Lost reply");
  assert.ok(report.raw.every(e => Number.isFinite(Date.parse(e.time))));
  assert.deepEqual(report.readiness.controllers, []);
  assert.ok(report.results[0].codes.length);
  await assert.rejects(scan({ command: cmd => cmd === "0100" ? "NO DATA" : demoLink.command(cmd) }),
    e => e.raw.find(entry => entry.command === "0100")?.response === "NO DATA");
});
