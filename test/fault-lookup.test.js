import assert from "node:assert/strict";
import test from "node:test";
import { faultLookup } from "../web/fault-card.js";

test("public lookups preserve the full controller event and omit identifiers and raw traffic", () => {
  const vehicle = { year: "2020", make: "Example", model: "Hatchback", vin: "ZZZTEST10LA000001", region: "private area" };
  const fault = { code: "P0730", fullCode: "P073000", ecu: "7E9", statuses: ["Confirmed"],
    frame: { rpm: 0, speedKmh: 35 }, raw: "private traffic" };
  const { url, prompt } = faultLookup(fault, vehicle, "Transmission");
  const search = new URL(url);
  assert.equal(search.origin, "https://www.google.com");
  assert.equal(search.searchParams.get("q"), "2020 Example Hatchback Transmission P073000 fault code");
  assert.match(prompt, /Code: P073000\nSystem: Transmission/);
  assert.match(prompt, /0 rpm, 35 km\/h/);
  assert.doesNotMatch(url + prompt, /private|ZZZTEST/);
});

test("a fault with unknown vehicle details can still be researched", () => {
  const { url, prompt } = faultLookup({ code: "P0301", statuses: ["Pending"] }, {}, null);
  assert.equal(new URL(url).searchParams.get("q"), "P0301 fault code");
  assert.match(prompt, /Status: Pending/);
  assert.doesNotMatch(prompt, /undefined|Freeze-frame readings|Vehicle:/);
});
