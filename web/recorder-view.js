import { signals } from "./live.js";
import { listSessions, loadSamples, saveSession } from "./recordings.js";

const $ = id => document.getElementById(id);
const formatTime = time => new Date(time).toLocaleTimeString();
const signalFor = pid => signals.find(s => s.pid === pid);
const channel = r => (r.ecu || "legacy") + "/" + r.pid;
const formatValue = n => Number(n.toFixed(2)).toString();
const memory = new Map();
let scope, demo, selection, frames = [], version = 0, writing = false, follow = true;
const channels = new Map();

function scopeSessions() {
  return [...memory.values()].filter(m => m.car === scope).sort((a,b) => b.start-a.start);
}
function history() {
  const entries = scopeSessions();
  $("session-list").replaceChildren(...entries.map(m => new Option(new Date(m.start).toLocaleString() + " · " + m.count + " samples",m.id)));
  $("session-list").hidden = entries.length < 2;
  if (selection) $("session-list").value = selection.id;
}
function addIndex(frame,index) {
  for (const r of frame.readings) {
    const key = channel(r);
    if (channels.has(key)) continue;
    channels.set(key,r.pid);
    $("signal-list").add(new Option(signalFor(r.pid).name + (r.ecu ? " · " + r.ecu : ""),key));
  }
  for (const event of frame.events) {
    const text = [formatTime(event.time),event.kind,event.status,event.code,event.ecu].filter(Boolean).join(" · ");
    $("event-list").add(new Option(text,String(index)));
    if (event.code) {
      const button = $("record-fault");
      button.hidden = false;
      button.value = String(index);
      button.textContent = event.status + " " + event.code + " · " + event.kind.toLowerCase() + " at " + formatTime(event.time);
    }
  }
}
function resetFrames(data) {
  follow = true;
  frames = data;
  channels.clear();
  $("record-fault").hidden = true;
  $("signal-list").replaceChildren();
  $("event-list").replaceChildren(new Option("Jump to a fault or marker",""));
  frames.forEach(addIndex);
  draw(frames.length-1);
}
function draw(index) {
  $("record-review").hidden = frames.length === 0;
  if (!frames.length) return;
  const frame = frames[index], key = $("signal-list").value;
  $("sample-position").max = String(frames.length-1);
  $("sample-position").value = index;
  $("sample-time").textContent = formatTime(frame.time) + " · sample " + (index+1) + " of " + frames.length;
  $("signal-list").hidden = !channels.size;
  $("event-list").hidden = $("event-list").options.length < 2;
  $("sample-values").textContent = frame.readings.map(r => {
    const s = signalFor(r.pid);
    return s.name + (r.ecu ? " (" + r.ecu + ")" : "") + " " + formatValue(r.value) + " " + s.unit;
  }).join(" · ") || "No sensor readings in this sample.";
  $("sample-flags").textContent = [...frame.events.map(e => [e.kind,e.status,e.code,e.ecu].filter(Boolean).join(" · ")),...frame.warnings].join(" · ");
  const canvas = $("signal-plot"), ctx = canvas.getContext("2d");
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const slice = frames.slice(Math.max(0,index-30),index+31);
  const points = slice.map(f => ({ time:f.time, value:f.readings.find(r => channel(r) === key)?.value }));
  const values = points.map(p => p.value).filter(Number.isFinite);
  canvas.hidden = !values.length;
  $("plot-caption").textContent = "";
  if (!values.length) return;
  const s = signalFor(channels.get(key)), low = Math.min(...values), high = Math.max(...values);
  const left = slice[0].time, right = slice.at(-1).time;
  const x = time => 4 + (time-left)/Math.max(1,right-left)*(canvas.width-8);
  const y = v => high === low ? canvas.height/2 : 5 + (high-v)/(high-low)*(canvas.height-10);
  ctx.strokeStyle = "#79796d"; ctx.beginPath(); ctx.moveTo(x(frame.time),0); ctx.lineTo(x(frame.time),canvas.height); ctx.stroke();
  ctx.strokeStyle = "#ffdf24"; ctx.lineWidth = 2; ctx.beginPath();
  let previous = false;
  for (const p of points) {
    if (p.value == null) { previous = false; continue; }
    if (previous) ctx.lineTo(x(p.time),y(p.value)); else ctx.moveTo(x(p.time),y(p.value));
    ctx.fillStyle = "#ffdf24"; ctx.fillRect(x(p.time)-1,y(p.value)-1,2,2);
    previous = true;
  }
  ctx.stroke();
  $("plot-caption").textContent = s.name + " · " + formatValue(low) + "–" + formatValue(high) + " " + s.unit + " · " + formatTime(left) + "–" + formatTime(right);
}

async function select(meta) {
  const token = ++version;
  selection = meta;
  resetFrames([]);
  if (!meta) return;
  try {
    const data = meta.cached || await loadSamples(meta.id);
    if (token === version) {
      resetFrames(data);
      $("record-note").textContent = meta.note || (meta.end ? "Saved recording." : "Recovered recording from an interrupted session.");
    }
  } catch { if (token === version) $("record-note").textContent = "Could not load the saved recording."; }
}
export async function showRecordings(car, isDemo) {
  const next = (isDemo ? "demo/" : "car/") + car;
  if (next === scope) return;
  scope = next; demo = isDemo;
  const token = ++version;
  selection = null; resetFrames([]); history();
  $("record-note").textContent = "";
  if (!demo) {
    try {
      const saved = await listSessions(scope);
      if (scope !== next) return;
      for (const m of saved) if (!memory.has(m.id)) memory.set(m.id,m);
    } catch { /* Still allow recording and export in this tab. */ }
  }
  history();
  if (version === token) await select(scopeSessions()[0]);
}

export function recordingSession(profile,source) {
  ++version;
  let meta, storageFailed = false;
  const markers = [];
  writing = true;
  $("session-list").disabled = true;
  const data = [];
  async function persist(sample) {
    if (!demo && !storageFailed) {
      try { await saveSession(meta,sample); } catch { storageFailed = true; }
    }
    if (demo || storageFailed) meta.cached = data;
  }
  return {
    mark() { markers.push({ time:Date.now(), kind:"Owner marked a warning" }); },
    async append(sample) {
      if (!meta) {
        meta = { id:crypto.randomUUID(),car:scope,vehicle:{ ...profile },source,start:sample.time,count:0 };
        selection = meta; memory.set(meta.id,meta); resetFrames(data); history();
      }
      sample.events.push(...markers.splice(0));
      data.push(sample); meta.count = data.length;
      addIndex(sample,data.length-1);
      draw(follow ? data.length-1 : Number($("sample-position").value));
      await persist(sample);
      $("record-note").textContent = "Recording · " + meta.count + " samples" + (storageFailed ? " · storage unavailable, export before closing" : "");
    },
    async finish(reason,connection) {
      writing = false; $("session-list").disabled = false;
      if (!meta) { $("record-note").textContent = reason || "No samples recorded."; return; }
      if (markers.length) {
        await this.append({ time:markers[0].time, readings:[], events:[], warnings:[] });
      }
      meta.end = Date.now(); meta.connection = connection;
      meta.note = reason || (demo ? "Demo recording complete." : "Recording complete.");
      await persist();
      $("record-note").textContent = meta.note + (storageFailed ? " Export before closing this tab." : "");
      history();
    }
  };
}

$("session-list").addEventListener("change", e => { if (!writing) select(memory.get(e.target.value)); });
function seek(index) {
  follow = index === frames.length-1;
  draw(index);
}
$("sample-position").addEventListener("input", e => {
  $("event-list").value = "";
  seek(Number(e.target.value));
});
$("signal-list").addEventListener("change", () => draw(Number($("sample-position").value)));
$("event-list").addEventListener("change", e => { if (e.target.value !== "") seek(Number(e.target.value)); });
$("record-fault").addEventListener("click", e => seek(Number(e.currentTarget.value)));
$("record-export").addEventListener("click", () => {
  if (!selection) return;
  const { cached, ...meta } = selection;
  const url = URL.createObjectURL(new Blob([JSON.stringify({ ...meta, samples:frames, signals:signals.map(({pid,name,unit}) => ({pid,name,unit})) })], { type:"application/json" }));
  const a = document.createElement("a"); a.href=url; a.download="glitchshift-recording-" + selection.id + ".json"; a.click();
  setTimeout(() => URL.revokeObjectURL(url),3000);
});
