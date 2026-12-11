import { hexId, packets, supportedIds } from "./frames.js";

// SAE J1979 unit/scaling IDs. Unmapped IDs retain their original words.
const scales = new Map([
  [1,[1,"count"]], [2,[0.1,"count"]], [3,[0.01,"count"]], [4,[0.001,"count"]],
  [7,[0.25,"rpm"]], [8,[0.01,"km/h"]], [9,[1,"km/h"]], [10,[0.122,"mV"]],
  [11,[0.001,"V"]], [12,[0.01,"V"]], [16,[1,"ms"]], [17,[100,"ms"]], [18,[1,"s"]],
  [0x0d,[1/256,"mA"]], [0x0e,[0.001,"A"]], [0x0f,[0.01,"A"]],
  [0x16,[0.1,"°C",-40]], [0x17,[0.01,"kPa"]], [0x1a,[1,"kPa"]], [0x1b,[10,"kPa"]],
  [0x1c,[0.01,"°"]], [0x1d,[0.5,"°"]], [0x1e,[0.0000305,"ratio"]],
  [0x1f,[0.05,"ratio"]], [0x20,[1/256,"ratio"]], [0x22,[1,"Hz"]], [0x24,[1,"count"]],
  [0x25,[1,"km"]], [0x27,[0.01,"g/s"]], [0x2f,[0.01,"%"]], [0x30,[0.001526,"%"]],
  [0x33,[0.00024414,"ratio"]], [0x39,[0.01,"%",-327.68]], [0x40,[1,"ppm"]],
  [0x81,[1,"count"]], [0x82,[0.1,"count"]], [0x83,[0.01,"count"]], [0x84,[0.001,"count"]],
  [0x87,[1,"ppm"]], [0x8b,[0.001,"V"]], [0x8c,[0.01,"V"]], [0x90,[1,"ms"]], [0x96,[0.1,"°C"]],
  [0x99,[0.1,"kPa"]], [0x9c,[0.01,"°"]], [0x9d,[0.5,"°"]], [0xaf,[0.01,"%"]]
]);
const word = (bytes, i) => bytes[i] * 256 + bytes[i+1];
export function monitorName(id) {
  if (id >= 1 && id <= 16) return "Oxygen sensor · bank " + (1 + ((id-1) >> 2)) + ", sensor " + (1 + ((id-1) % 4));
  if (id >= 0x21 && id <= 0x24) return "Catalyst · bank " + (id-0x20);
  if (id >= 0x31 && id <= 0x34) return "EGR · bank " + (id-0x30);
  if (id >= 0x35 && id <= 0x38) return "Variable valve timing · bank " + (id-0x34);
  if (id >= 0x39 && id <= 0x3c) return "Evaporative system";
  if (id === 0x3d) return "Purge flow";
  if (id >= 0x41 && id <= 0x50) return "Oxygen sensor heater · bank " + (1 + ((id-0x41) >> 2)) + ", sensor " + (1 + ((id-0x41) % 4));
  if (id >= 0x61 && id <= 0x64) return "Heated catalyst · bank " + (id-0x60);
  if (id >= 0x71 && id <= 0x74) return "Secondary air · system " + (id-0x70);
  if (id >= 0x81 && id <= 0x84) return "Fuel system · bank " + (id-0x80);
  if (id === 0x90 || id === 0x91) return "NOx absorber · bank " + (id-0x8f);
  if (id === 0x98 || id === 0x99) return "NOx catalyst · bank " + (id-0x97);
  if (id === 0xb0 || id === 0xb1) return "Particulate filter · bank " + (id-0xaf);
  if (id === 0xa1) return "Misfire monitoring";
  if (id >= 0xa2 && id <= 0xad) return "Misfire · cylinder " + (id-0xa1);
  return "Monitor $" + hexId(id);
}
function evaluate(value, min, max) {
  if (min != null && max != null && min > max) return "Unrated";
  return (min != null && value < min) || (max != null && value > max) ? "Outside limits" : "Within limits";
}
export function decodeTest(bytes, id, ecu, can) {
  if (bytes[0] !== 0x46 || bytes[1] !== id) throw Error("Unexpected test response");
  if (!can) {
    if (bytes.length !== 7) throw Error("Incomplete legacy test");
    const value = word(bytes, 3), limit = word(bytes, 5), lower = Boolean(bytes[2] & 128);
    const min = lower ? limit : null, max = lower ? null : limit;
    return [{ ecu, tid: id, cid: bytes[2] & 127, name: "Legacy test $" + hexId(id), value, min, max, unit: "raw",
      status: value === 0 && limit === 0 ? "Unrated" : evaluate(value,min,max) }];
  }
  if ((bytes.length-1) % 9 || bytes.length < 10) throw Error("Incomplete CAN test record");
  const results = [];
  for (let i = 1; i < bytes.length; i += 9) {
    if (bytes[i] !== id) throw Error("Unexpected monitor ID");
    const tid = bytes[i+1], scale = bytes[i+2], spec = scales.get(scale);
    const raw = [word(bytes,i+3),word(bytes,i+5),word(bytes,i+7)];
    const [value,min,max] = raw.map(n => {
      if (!spec) return n;
      const signed = scale >= 128 && n >= 32768 ? n - 65536 : n;
      return Number((signed * spec[0] + (spec[2] ?? 0)).toPrecision(10));
    });
    let status = "Unrated";
    if (raw.every(n => n === 0)) status = "No completed result";
    else if (spec) {
      const fullRange = scale >= 128 ? raw[1] === 0x8000 && raw[2] === 0x7fff : raw[1] === 0 && raw[2] === 0xffff;
      status = fullRange ? "Full range reported" : evaluate(value,min,max);
    }
    results.push({ ecu, mid: id, tid, scale, raw, name: monitorName(id), unit: spec?.[1] ?? "raw", value,min,max,status });
  }
  return results;
}
export async function readMode06(link, protocol) {
  const can = protocol >= 6, tests = [], warnings = [];
  const pending = new Map([[0, new Set()]]);
  let discovered = false;
  for (const [id, expected] of pending) {
    const cmd = "06" + hexId(id), seen = new Set();
    try {
      const replies = packets(await link.command(cmd),cmd,protocol);
      for (const { ecu, bytes } of replies) {
        if (id && !expected.has(ecu)) continue;
        if (bytes[0] !== 0x46 || bytes[1] !== id) {
          warnings.push(cmd + " declined or unexpected reply" + (ecu ? " · " + ecu : ""));
          continue;
        }
        if (id % 32 === 0) {
          const offset = can ? 2 : 3;
          if (bytes.length !== offset + 4 || (!can && bytes[2] !== 255)) { warnings.push(cmd + " · invalid support map"); continue; }
          discovered = true;
          for (const next of supportedIds(bytes.slice(offset), id)) {
            if (next > 255) continue;
            if (!pending.has(next)) pending.set(next,new Set());
            pending.get(next).add(ecu);
          }
        } else {
          try { tests.push(...decodeTest(bytes,id,ecu,can)); }
          catch (e) { warnings.push(cmd + " · " + e.message); continue; }
        }
        seen.add(ecu);
      }
      for (const ecu of expected) if (!seen.has(ecu)) warnings.push(cmd + " · missing result" + (ecu ? " from " + ecu : ""));
    } catch (e) {
      warnings.push(cmd + " · " + e.message);
      if (link.failed) break;
    }
  }
  return { state: !discovered ? "unavailable" : warnings.length ? "partial" : "read", tests, warnings };
}
