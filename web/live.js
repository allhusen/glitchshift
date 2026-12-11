import { initialize, decodeCodePackets, demoLink } from "./obd.js";
import { hexId, packets, supportedIds } from "./frames.js";

export const signals = [
  { pid: 0x0c, name: "Engine speed", unit: "rpm", size: 2, decode: (a,b) => (a*256+b)/4 },
  { pid: 0x0d, name: "Vehicle speed", unit: "km/h", decode: a => a },
  { pid: 0x05, name: "Coolant", unit: "°C", decode: a => a-40 },
  { pid: 0x04, name: "Engine load", unit: "%", decode: a => a*100/255 },
  { pid: 0x06, name: "Short fuel trim · bank 1", unit: "%", decode: a => (a-128)*100/128 },
  { pid: 0x07, name: "Long fuel trim · bank 1", unit: "%", decode: a => (a-128)*100/128 },
  { pid: 0x11, name: "Throttle", unit: "%", decode: a => a*100/255 }
];

function waitForSample(ms, signal) {
  if (signal.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(done, ms);
    function done() { clearTimeout(timer); signal.removeEventListener("abort", done); resolve(); }
    signal.addEventListener("abort", done, { once: true });
  });
}

async function pollCodes(link, protocol, previous, sample, signal) {
  let answered = false;
  for (const [cmd,status] of [["03","Stored"],["07","Pending"]]) {
    if (signal.aborted) break;
    try {
      const replies = packets(await link.command(cmd), cmd, protocol);
      const current = new Map();
      for (const packet of replies) {
        const group = decodeCodePackets([packet],cmd,protocol >= 6);
        if (group.warning) { sample.warnings.push(group.warning); continue; }
        answered = true;
        if (!current.has(packet.ecu)) current.set(packet.ecu,new Set());
        for (const { code } of group.codes) current.get(packet.ecu).add(code);
      }
      for (const [ecu, codes] of current) {
        const key = cmd + "/" + ecu, baseline = previous.get(key);
        for (const code of codes) if (!baseline?.has(code)) {
          sample.events.push({ time: Date.now(), ecu, code, status, kind: baseline ? "First observed" : "At first check" });
        }
        previous.set(key,codes);
      }
    } catch (e) {
      if (link.failed) throw e;
      sample.warnings.push(status + " codes unavailable");
    }
  }
  return answered;
}

export async function recordLive(link, { signal, onSample, interval = 1000, faultInterval = 5000 }) {
  if (signal.aborted) return;
  const { protocol, maps } = await initialize(link, { signal });
  const ids = new Set(maps.flatMap(map => supportedIds(map,0)));
  const available = signals.filter(s => ids.has(s.pid));
  if (!available.length) throw Error("The vehicle did not advertise any of the supported live signals.");
  const previous = new Map();
  let nextFaultCheck = 0, silentCycles = 0;
  // A USB-powered reader can stay connected after its vehicle plug is removed.
  const silenceLimit = 5;
  while (!signal.aborted) {
    const sample = { time: Date.now(), readings: [], events: [], warnings: [] };
    let failure;
    for (const s of available) {
      if (signal.aborted) break;
      const cmd = "01" + hexId(s.pid);
      try {
        const replies = packets(await link.command(cmd), cmd, protocol).filter(({ bytes }) =>
          bytes[0] === 0x41 && bytes[1] === s.pid && bytes.length === 2 + (s.size ?? 1));
        if (!replies.length || (protocol < 6 && replies.length > 1)) throw Error("No unambiguous reading");
        for (const { ecu, bytes } of replies) sample.readings.push({ time: Date.now(), ecu, pid: s.pid,
          value: Number(s.decode(bytes[2],bytes[3]).toFixed(3)) });
      } catch (e) {
        sample.warnings.push(s.name + " unavailable");
        if (link.failed) { failure = e; break; }
      }
    }
    silentCycles = sample.readings.length ? 0 : silentCycles + 1;
    if (!failure && !signal.aborted && (Date.now() >= nextFaultCheck || silentCycles >= silenceLimit)) {
      try {
        if (await pollCodes(link,protocol,previous,sample,signal)) silentCycles = 0;
      } catch (e) { failure = e; }
      nextFaultCheck = Date.now() + faultInterval;
    }
    if (sample.readings.length || sample.events.length || sample.warnings.length) await onSample(sample);
    if (failure) throw failure;
    if (!signal.aborted && silentCycles >= silenceLimit) throw Error("The vehicle stopped responding to the reader.");
    await waitForSample(Math.max(0, interval - (Date.now()-sample.time)),signal);
  }
}

export function liveDemo() {
  let cycle = 0;
  return { async command(cmd) {
    if (cmd === "0100") return "41 00 BE 3F 80 00";
    if (cmd === "010C") cycle++;
    if (cmd === "03") return "7E8 02 43 00";
    if (cmd === "07") return cycle >= 4 ? "7E8 04 47 01 03 01" : "7E8 02 47 00";
    const rpm = Math.round((1100 + Math.sin(cycle/2)*350)*4);
    const values = { "010C":[rpm>>8,rpm&255], "010D":[Math.round(40+10*Math.sin(cycle/3))],
      "0105":[125], "0104":[90], "0106":[cycle >= 4 ? 155 : 128], "0107":[134], "0111":[65] };
    if (values[cmd]) return "7E8 " + [values[cmd].length+2, 0x41, parseInt(cmd.slice(2),16), ...values[cmd]].map(hexId).join(" ");
    return demoLink.command(cmd);
  } };
}
