import { demoLink, scan } from "./obd.js";
import { connectVehicle, MissingAdapter } from "./connect.js";
import { BluetoothReader } from "./bluetooth.js";
import { liveDemo, recordLive } from "./live.js";
import { evCoverage } from "./ev-coverage.js";
import { transmissionProfiles } from "./profiles.js";
import { controllerCoverage } from "./controllers.js";
import { hexId } from "./frames.js";
import { lookupVin, validVehicle } from "./vin.js";
import { recordingSession, showRecordings } from "./recorder-view.js";
import { faultCard } from "./fault-card.js";
import { deleteVehicle, withVehicleHistory } from "./garage.js";
import { carForScan, dateKey, hasScannedVin, initialCar, isPropulsionReport, loadCar, newCar, scanFaults, scanForExport, serviceReading, serviceSummary, statusSummary, storeCar, vehicleKey } from "./garage.js";

const $ = id => document.getElementById(id);
let storage;
try { storage = window.localStorage; } catch { /* Storage may be unavailable in private contexts. */ }
const bleReader = new BluetoothReader(navigator.bluetooth, storage);
const modeKey = "glitchshift-odb.reader-mode";
let owner = newCar(), exampleCar = null, demo = false, busy = false;
let localBridge = false, recordingControl, currentRecording;
let exitDemoOnStop = false;
let removedVehicleVin;
let chooseUsbOnScan = false;
const active = () => demo ? exampleCar : owner;
function node(tag, value, cls) {
  const el = document.createElement(tag);
  el.textContent = value;
  if (cls) el.className = cls;
  return el;
}
function showProfileCoverage() {
  const box = $("profile-coverage");
  if (!$("reference-vehicles").open) return;
  box.replaceChildren();
  const normalize = value => value.normalize("NFD").replace(/[\p{M}.-]/gu, "").toLowerCase();
  const words = normalize($("coverage-filter").value).trim().split(/\s+/);
  const matches = text => words.every(word => normalize(text).includes(word));
  const makes = Map.groupBy(transmissionProfiles, p => p.make);
  const countries = new Map([...transmissionProfiles, ...evCoverage].map(row => [row.make, row.makeCountry]));
  const byOrigin = [...countries].sort(([a, ca], [b, cb]) => ca.localeCompare(cb) || a.localeCompare(b));
  let lastCountry;
  for (const [make, country] of byOrigin) {
    const group = node("details", "");
    group.append(node("summary", make));
    const models = Map.groupBy(makes.get(make) || [], p => p.model);
    for (const model of [...models.keys()].sort((a, b) => a.localeCompare(b))) {
      const byVariant = Map.groupBy(models.get(model), p => [p.role, p.variant].filter(Boolean).join(" · "));
      for (const [detail, profiles] of byVariant) {
        const years = new Set();
        for (const p of profiles) for (let y = p.years[0]; y <= p.years[1]; y++) years.add(y);
        if (!matches([country, make, model, ...profiles.map(p => p.vinModel), profiles[0].role || "Transmission", detail, ...years].join(" "))) continue;
        const ranges = [];
        for (const year of [...years].sort((a, b) => a - b)) {
          const range = ranges.at(-1);
          if (range && range[1] + 1 === year) range[1] = year;
          else ranges.push([year, year]);
        }
        const label = ranges.map(([a,b]) => a === b ? a : a + "–" + b).join(", ");
        group.append(node("p", [model, label, detail].filter(Boolean).join(" · "), "small"));
      }
    }
    const ev = evCoverage.find(e => e.make === make);
    if (ev && matches([country, make, ev.models, ...(ev.years || [])].join(" "))) {
      const years = ev.years ? " · " + ev.years.join(", ") : "";
      const line = node("p", ev.models + years + " · " + ev.detail + " ", "small");
      const source = node("a", "Reference");
      source.href = ev.source; source.target = "_blank"; source.rel = "noreferrer";
      line.append(source); group.append(line);
    }
    if (group.childElementCount > 1) {
      if (lastCountry !== country) box.append(node("h3", country));
      lastCountry = country;
      group.open = words.some(Boolean);
      box.append(group);
    }
  }
  if (!box.childElementCount) box.append(node("p", "No matching profile. Automatic controller discovery may still work.", "small"));
}
$("reference-vehicles").addEventListener("toggle", showProfileCoverage);
$("coverage-filter").addEventListener("input", showProfileCoverage);
function saveOwner() {
  if (demo || (removedVehicleVin && removedVehicleVin === owner.vin)) return;
  try { storeCar(storage, owner); }
  catch {
    $("storage-note").hidden = false;
    $("storage-note").textContent = "Browser storage is unavailable. Your changes will last for this tab session.";
  }
}
function addAction(parent, title, fn) {
  const button = node("button", title, "action-link");
  button.type = "button";
  button.addEventListener("click", fn);
  parent.append(button);
}
function showAlerts(car, faults) {
  const list = $("alerts");
  list.replaceChildren();
  for (const fault of faults) list.append(faultCard(fault, car.profile, $("online")));
  for (const [index, message] of car.alerts.entries()) {
    const row = node("article", "", "alert owner-alert");
    row.append(node("span", demo ? "Example warning" : "Reported by you", "origin"), node("h3", message));
    if (!demo) addAction(row, "Mark resolved", () => {
      if (busy) return;
      owner.alerts.splice(index, 1);
      saveOwner(); render();
    });
    list.append(row);
  }
  const modules = car.report?.controllers?.modules || [];
  const unread = modules.filter(m => m.state !== "read");
  if (unread.length) {
    const systems = [...new Set(unread.map(m => m.role === "Profiled controller" ? "Controller " + m.ecu : m.role))];
    list.append(node("p", systems.join(", ") + " check incomplete. If the warning persists, request a scan of that system.", "scan-gap"));
  } else if (car.report?.controllers?.reason) {
    list.append(node("p", car.report.controllers.reason, "scan-gap"));
  }
  if (!car.report && !car.alerts.length) list.append(node("p", "No warnings recorded.", "empty"));
  if (car.report && !faults.length) {
    if (isPropulsionReport(car.report)) {
      if (modules.some(m => m.state === "read")) list.append(node("p", "No faults reported by the propulsion controllers read.", "empty"));
    } else {
      list.append(node("p", !car.report.results.length || car.report.results.some(g => g.warning)
        ? "Emissions check incomplete. Check the reader connection and scan again."
        : "No emissions codes reported.", "empty"));
    }
  }
  if (car.report && !faults.length && car.alerts.length) {
    list.append(node("p", "The recorded dash warning is still unexplained. Follow the dash instructions and share this scan if the warning persists.", "next-step"));
  }
}
function serviceFields() {
  const fields = $("service-form").elements;
  const reading = active().intervals[fields.service.value];
  fields.recorded.max = dateKey();
  fields.recorded.value = reading?.recorded || dateKey();
  fields.days.value = reading?.days ?? "";
  fields.distance.value = reading?.distance ?? "";
  fields.unit.value = reading?.unit ?? "mi";
  $("service-error").textContent = "";
}
function rawLog(entries) {
  return entries?.map(e => [e.time + "  → " + e.command,
    e.error ? "Error · " + e.error : e.response.replace(/\r\n?/g, "\n").trimEnd()].join("\n")).join("\n\n") || "Scan again to capture raw data.";
}
function showReadiness(report) {
  const box = $("readiness");
  box.replaceChildren();
  const result = report?.readiness;
  if (!result?.controllers.length) {
    box.append(node("p", result?.warning || "Scan vehicle to check its emissions monitors.", "muted"));
    return;
  }
  if (result.warning) box.append(node("p", result.warning, "muted"));
  for (const [index, ctl] of result.controllers.entries()) {
    const supported = ctl.monitors.filter(m => m.status !== "Not supported");
    const incomplete = supported.filter(m => m.status === "Incomplete");
    const summary = !supported.length ? "No supported monitors reported" :
      incomplete.length ? incomplete.length + " incomplete · " + incomplete.map(m => m.name).join(", ") : "All supported monitors complete";
    box.append(node("strong", summary, incomplete.length ? "incomplete" : ""));
    box.append(node("p", "Check-engine light commanded " + (ctl.mil ? "on" : "off") + " · " + ctl.dtcCount + " stored emissions " + (ctl.dtcCount === 1 ? "code" : "codes")));
    const detail = node("details", "");
    detail.append(node("summary", "Monitor results · " + (ctl.ecu ? "ECU " + ctl.ecu : "Controller " + (index + 1))));
    const list = node("dl", "", "monitor-list");
    for (const m of ctl.monitors) list.append(node("dt", m.name), node("dd", m.status, m.status === "Incomplete" ? "incomplete" : ""));
    detail.append(list);
    box.append(detail);
  }
  box.append(node("p", "OBD self-tests since codes were cleared. Official inspection requirements vary by location.", "small"));
}
function showMode06(report) {
  const box = $("mode06");
  box.replaceChildren();
  if (!report) return;
  const result = report.mode06;
  if (!result || result.state === "unavailable") {
    box.append(node("p", result ? "Mode 06 test results unavailable." : "Scan again to check for Mode 06 results.", "muted"));
    return;
  }
  const tests = result.tests, failed = tests.filter(t => t.status === "Outside limits");
  const rated = tests.filter(t => t.status === "Within limits").length;
  const heading = failed.length ? failed.length + " outside limits · " + [...new Set(failed.map(t => t.name))].join(", ")
    : rated ? rated + " within limits" : tests.length ? "No rated tests" : "No tests reported";
  box.append(node("strong", heading, failed.length ? "incomplete" : ""));
  const unrated = tests.length - failed.length - rated;
  const detail = node("details");
  detail.append(node("summary", "Mode 06 results · " + tests.length));
  if (result.state === "partial" || unrated) box.append(node("p", [result.state === "partial" && "Partial results", unrated && (unrated + " unrated or incomplete")].filter(Boolean).join(" · "), "small"));
  for (const t of [...failed, ...tests.filter(t => t.status !== "Outside limits")]) {
    const row = node("div", "", "monitor-test");
    const limits = t.min == null ? "maximum " + t.max : t.max == null ? "minimum " + t.min : "range " + t.min + " to " + t.max;
    row.append(node("b", t.name + " · " + t.status), node("div", t.value + " " + t.unit + " · " + limits + " " + t.unit));
    row.append(node("div", [[t.mid,"MID"], [t.tid,"TID"], [t.cid,"CID"], [t.scale,"Scale"]].filter(([id]) => id != null)
      .map(([id,label]) => label + " $" + hexId(id)).concat(t.ecu ? ["ECU " + t.ecu] : []).join(" · "), "small"));
    detail.append(row);
  }
  for (const message of result.warnings) detail.append(node("p", message, "small"));
  box.append(detail);
}
function render() {
  const car = active(), p = car.profile, report = car.report;
  const faults = scanFaults(report);
  const profileName = [p.year, p.make, p.model].filter(Boolean).join(" ");
  const identity = report?.identity;
  const detected = identity?.vehicle;
  $("vehicle-name").textContent = detected ? [detected.year, detected.make, detected.model].join(" ") :
    demo ? profileName : report ? "Scan results" : "My vehicle";
  const label = [];
  if (identity?.vin) label.push((identity.vehicle ? "Identified by VIN at last scan" : "VIN read") + " · …" + identity.vin.slice(-6));
  if (identity?.state === "read") label.push("Year, make and model lookup unavailable");
  if (identity?.state === "unavailable") label.push("VIN unavailable");
  if (identity?.state === "conflict") label.push("Controllers reported different VINs");
  if (!demo && hasScannedVin(car) && profileName && !detected) label.push("Owner-entered details · " + profileName);
  if (!demo && report && !hasScannedVin(car)) label.push("Export to keep this scan");
  $("profile-label").textContent = label.join(" · ");
  $("profile-label").hidden = !label.length;
  $("retry-vin").hidden = demo || identity?.state !== "read";
  $("status-title").textContent = statusSummary(car);
  $("findings-title").textContent = report ? "Scan findings" : "Dashboard warnings";
  document.querySelector(".intro").classList.toggle("scanned", Boolean(report));
  document.querySelector(".intro").dataset.alert = String(car.alerts.length > 0 || faults.length > 0);
  $("last-scan").hidden = !report && !car.alerts.length;
  $("last-scan").textContent = report ? (demo ? "Example scan · " : "Last scan · ") + new Date(report.time).toLocaleString() : "No vehicle scan yet";
  $("demo-label").hidden = !demo;
  $("demo").hidden = demo;
  $("adapter-help").hidden = $("reader-mode").hidden = demo;
  $("connect").textContent = demo ? "Run demo scan" : "Scan vehicle";
  $("record-help").textContent = report ? "Live data records after the scan until you stop or disconnect." :
    "Park, plug in your reader and turn on the ignition. Scanning starts live recording.";
  $("record-start").textContent = demo ? "Record demo data" : "Record without scanning";
  for (const id of ["alert-editor", "service-editor", "profile-editor"]) {
    $(id).open = false;
    $(id).hidden = demo || !hasScannedVin(car);
  }
  for (const [key, value] of Object.entries(p)) $("profile-form").elements[key].value = value;
  for (const key of ["year", "make", "model"]) $("profile-form").elements[key].readOnly = Boolean(detected);
  showAlerts(car, faults);
  $("readiness").closest("section").hidden = isPropulsionReport(report);
  showReadiness(report);
  showMode06(report);
  void showRecordings(vehicleKey(car), demo);
  $("services").replaceChildren();
  for (const [key, title] of [["oil", "Oil change"], ["inspection", "Inspection"]]) {
    const reading = car.intervals[key];
    const item = serviceSummary(reading);
    const row = node(reading ? "details" : "div", "", "interval");
    const line = reading ? node("summary", "", "interval-line") : row;
    if (!reading) row.classList.add("interval-line");
    const value = node("span", reading ? item.headline : "Unknown", item.due ? "reading warning" : "reading");
    if (item.distanceSnapshot) value.append(node("small", item.distanceSnapshot, "origin"));
    line.append(node("strong", title), value);
    if (reading) row.append(line, node("p", item.detail), node("small", item.source, "origin"));
    $("services").append(row);
  }
  serviceFields();
  $("scan-details").hidden = !report;
  $("coverage").replaceChildren();
  if (report) {
    const transports = { usb: "USB", wifi: "Wi-Fi", ble: "Bluetooth LE" };
    $("scan-meta").textContent = [demo ? "Example" : transports[report.connection], report.adapter, report.protocol, identity?.vin && "VIN " + identity.vin].filter(Boolean).join(" · ");
    $("raw-log").textContent = rawLog(report.raw);
    for (const line of controllerCoverage(report.controllers)) $("coverage").append(node("p", line, "small"));
    for (const m of report.controllers?.modules ?? []) {
      const row = node("div", m.role + " · ECU " + m.ecu + " · ", "coverage");
      if (m.via === "zev") row.append("Regulated UDS responder");
      else if (m.via === "profile") {
        if (m.acronym) row.append(m.acronym + " · ");
        const source = node("a", "Reference vehicle" + (m.variant ? " · " + m.variant : ""));
        if (/^https:\/\//.test(m.source)) source.href = m.source;
        source.target = "_blank"; source.rel = "noreferrer"; row.append(source);
      } else row.append("Identified by vehicle as " + m.acronym);
      $("coverage").append(row);
    }
    for (const g of report.results) $("coverage").append(node("div", g.name + " · " + (g.warning || g.codes.length + " reported"), "coverage"));
  }
}
function lockScan(locked) {
  busy = locked;
  if (!locked && removedVehicleVin) {
    const wasRemoved = removedVehicleVin === owner.vin && !loadCar(storage, vehicleKey(owner), null);
    removedVehicleVin = undefined;
    if (wasRemoved) location.reload();
  }
  $("delete-vehicle").disabled = locked;
  for (const id of ["connect", "pair", "demo", "back", "reader-mode", "choose-ble", "record-start", "record-pair", "retry-vin"]) $(id).disabled = locked;
  for (const id of ["profile-form", "alert-form", "service-form"]) {
    for (const field of $(id).elements) field.disabled = locked;
  }
  if (!locked && exitDemoOnStop) leaveDemo();
}
async function requestWifiScan({ year, make, model, knownVin, knownVehicle }) {
  const response = await fetch("/api/wifi-scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ year, make, model, knownVin, knownVehicle }) });
  const data = await response.json();
  if (data.code === "adapter_absent") return null;
  if (!response.ok) throw Object.assign(Error(data.error || "Wi-Fi scan failed."), { raw: data.raw });
  return data;
}
async function wifiScan(profile) {
  const report = await requestWifiScan(profile);
  const identity = report?.identity;
  if (identity?.state !== "read") return report;
  const cached = cachedVehicle(identity.vin);
  if (!validVehicle(cached)) return report;
  Object.assign(identity, { state: "decoded", vehicle: cached });
  return report;
}
async function wifiRecord({ year, make, model }, signal, onSample) {
  const response = await fetch("/api/wifi-record", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ year, make, model }), signal
  });
  if (!response.ok) {
    const error = await response.json();
    if (error.code === "adapter_absent") return null;
    throw Error(error.error || "Could not record over Wi-Fi.");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) throw Error("The Wi-Fi stream ended. Captured samples are available below.");
      buffer += value;
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const message = JSON.parse(buffer.slice(0,end));
        buffer = buffer.slice(end+1);
        if (message.error) throw Error(message.error);
        if (message.done) return true;
        if (message.sample) await onSample(message.sample);
      }
    }
    return true;
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
async function runRecording(pair = false, connected = null) {
  if (!connected) {
    if (busy) return;
    lockScan(true);
  }
  $("record-pair").hidden = $("pair").hidden = $("record-start").hidden = true;
  $("record-stop").hidden = $("record-mark").hidden = false;
  $("record-stop").disabled = false;
  $("record-mark").disabled = true;
  if (demo) $("back").disabled = false;
  const recordingCar = connected || demo ? active() : newCar();
  const profile = recordingCar.profile;
  if (!connected && !demo) void showRecordings(vehicleKey(recordingCar), false);
  const control = recordingControl = new AbortController();
  const session = currentRecording = recordingSession(profile, demo ? "demo" : "vehicle");
  const ble = !pair && $("reader-mode").value === "ble";
  let reason, connection = connected?.connection ?? (demo ? "demo" : ble ? "ble" : "usb");
  const progress = message => { $("record-note").textContent = message; };
  const onSample = async sample => {
    await session.append(sample);
    $("record-mark").disabled = control.signal.aborted;
  };
  const operation = link => recordLive(link, { signal: control.signal, onSample });
  const wifi = p => {
    connection = "wifi";
    return wifiRecord(p,control.signal,onSample);
  };
  progress(demo ? "Starting demo recording…" : connected ? "Starting live recording…" : "Connecting to the reader…");
  try {
    if (connected?.link) await operation(connected.link);
    else if (connected?.connection === "wifi") {
      if (!await wifi(profile)) throw Error("Wi-Fi reader disconnected.");
    } else if (demo) await operation(liveDemo());
    else if (ble) await bleReader.scan(profile,progress,false,operation);
    else await connectVehicle({ serial: navigator.serial, wifi: localBridge && wifi, progress, profile, pair, operation });
  } catch (error) {
    if (!control.signal.aborted) {
      reason = connected ? "Recording stopped. " + error.message : error.message;
      if (!connected) $("record-pair").hidden = ble || !navigator.serial || !(pair || error instanceof MissingAdapter);
    }
  } finally {
    try { await session.finish(reason,connection); }
    finally {
      recordingControl = currentRecording = null;
      $("record-stop").hidden = $("record-mark").hidden = true;
      $("record-start").hidden = false;
      if (!connected) lockScan(false);
    }
  }
}
$("record-start").addEventListener("click", () => runRecording());
$("record-pair").addEventListener("click", () => runRecording(true));
$("record-mark").addEventListener("click", () => currentRecording?.mark());
$("record-stop").addEventListener("click", () => {
  recordingControl?.abort();
  $("record-stop").disabled = $("record-mark").disabled = true;
  $("record-note").textContent = "Finishing the recording…";
});
window.addEventListener("pagehide", () => recordingControl?.abort());
function cachedVehicle(vin) {
  const car = owner.vin === vin ? owner : loadCar(storage, "vin." + vin, null);
  return car?.report?.identity?.vehicle;
}
function resolveVin(vin) {
  const cached = cachedVehicle(vin);
  return validVehicle(cached) ? cached : lookupVin(vin);
}
async function retryVin() {
  const identity = owner.report?.identity;
  if (busy || demo || identity?.state !== "read") return;
  lockScan(true);
  $("scan-note").textContent = "Looking up the VIN…";
  try {
    const vehicle = await resolveVin(identity.vin);
    if (!vehicle) throw Error();
    identity.vehicle = vehicle;
    identity.state = "decoded";
    carForScan(storage, owner, identity);
    saveOwner();
    render();
    $("scan-note").textContent = "Vehicle identified.";
  } catch { $("scan-note").textContent = "Vehicle details unavailable. Retry with internet access or enter a profile in Vehicle details."; }
  finally { lockScan(false); }
}
$("retry-vin").addEventListener("click", retryVin);
window.addEventListener("online", retryVin);
async function runScan(pair = false, chooseBle = false) {
  if (busy) return;
  if (demo) return runDemo();
  if (!chooseBle && $("reader-mode").value === "auto" && chooseUsbOnScan) pair = true;
  $("record-pair").hidden = true;
  const profile = { ...owner.profile, knownVin: owner.vin, knownVehicle: owner.report?.identity?.vehicle };
  lockScan(true);
  $("pair").hidden = true;
  $("failed-raw").hidden = true;
  const ble = !pair && ($("reader-mode").value === "ble" || chooseBle);
  const progress = message => { $("scan-note").textContent = message; };
  progress("Looking for your adapter…");
  function showAndRecord(report, connection, link) {
    return withVehicleHistory(report.identity?.vin, "shared", () => finishScan(report, connection, link));
  }
  async function finishScan(report, connection, link) {
    removedVehicleVin = undefined;
    if (connection === "usb") chooseUsbOnScan = false;
    if (owner.vin !== report.identity?.vin) $("alert-form").reset();
    owner = carForScan(storage, owner, report.identity);
    owner.report = { ...report, source: "vehicle", connection };
    saveOwner();
    render();
    $("findings-title").focus({ preventScroll: true });
    $("findings-title").scrollIntoView({ block: "nearest" });
    progress(report.readiness?.warning || (report.kind === "zev" && report.controllers?.reason) || report.controllers?.modules.some(m => m.state !== "read") || report.results.some(g => g.warning) ? "Partial scan." : "Scan complete.");
    if (isPropulsionReport(report)) {
      $("record-note").textContent = "Live recording unavailable. The vehicle did not report supported engine sensors.";
    } else if (link?.failed) {
      $("record-note").textContent = "Reader disconnected before live recording could start.";
    } else {
      await runRecording(false, { connection, link });
    }
  }
  const operation = async (link, p) => {
    const report = await scan(link, p, progress, resolveVin);
    await showAndRecord(report, ble ? "ble" : "usb", link);
    return report;
  };
  try {
    if (ble) await bleReader.scan(profile, progress, chooseBle, operation);
    else {
      const result = await connectVehicle({ serial: navigator.serial, wifi: localBridge && wifiScan, progress, pair, profile, operation });
      if (result.connection === "wifi") await showAndRecord(result.report, "wifi");
    }
  } catch (error) {
    $("pair").hidden = ble || !navigator.serial || !(pair || error instanceof MissingAdapter);
    if (error.raw?.length) {
      $("failed-raw").hidden = false;
      $("failed-raw").querySelector("pre").textContent = rawLog(error.raw);
    }
    progress(error.message);
  } finally { lockScan(false); }
}
$("connect").addEventListener("click", () => runScan());
$("pair").addEventListener("click", () => runScan(true));
function rememberMode() {
  $("record-pair").hidden = true;
  $("pair").hidden = $("failed-raw").hidden = true;
  $("scan-note").textContent = "";
  try { storage?.setItem(modeKey, $("reader-mode").value); } catch { /* Session only. */ }
}
$("reader-mode").addEventListener("change", rememberMode);
$("choose-ble").addEventListener("click", () => {
  $("reader-mode").value = "ble";
  rememberMode();
  runScan(false, true);
});
async function runDemo() {
  if (busy) return;
  const entering = !demo;
  lockScan(true);
  try {
    exampleCar = newCar({ year: "2020", make: "Example", model: "Hatchback", country: "US" });
    const simulatedReader = { command: cmd => cmd === "0902"
      ? "7E8 10 14 49 02 01 5A 5A 5A\r7E8 21 54 45 53 54 31 30 4C\r7E8 22 41 30 30 30 30 30 31"
      : demoLink.command(cmd) };
    const { year, make, model } = exampleCar.profile;
    exampleCar.report = { ...await scan(simulatedReader, {}, undefined, () => ({ year, make, model })), source: "demo", connection: "demo" };
    for (const [key, days, distance] of [["oil", 72, 2400], ["inspection", 180, 6800]]) {
      exampleCar.intervals[key] = { days, distance, recorded: dateKey(), unit: "mi" };
    }
    demo = true;
    $("record-pair").hidden = true;
    $("failed-raw").hidden = true;
    $("scan-note").textContent = entering ? "" : "Demo scan complete.";
    $("pair").hidden = true;
    render();
    const recording = runRecording(false, { connection: "demo", link: liveDemo() });
    if (entering) $("back").focus();
    await recording;
  } finally { lockScan(false); }
}
$("demo").addEventListener("click", runDemo);
function leaveDemo() {
  exitDemoOnStop = false;
  demo = false;
  $("scan-note").textContent = "";
  render();
  $("demo").focus();
}
$("back").addEventListener("click", () => {
  if (!recordingControl) return leaveDemo();
  exitDemoOnStop = true;
  $("back").disabled = true;
  recordingControl.abort();
});
$("alert-form").addEventListener("submit", e => {
  e.preventDefault();
  const warning = e.target.elements.warning.value.trim();
  if (!warning || demo || busy || !hasScannedVin(owner)) return;
  if (!owner.alerts.includes(warning)) owner.alerts.push(warning);
  e.target.reset();
  saveOwner(); render();
});
$("service-form").elements.service.addEventListener("change", serviceFields);
$("service-form").addEventListener("submit", e => {
  e.preventDefault();
  if (busy || demo || !hasScannedVin(owner)) return;
  const data = Object.fromEntries(new FormData(e.target));
  try {
    owner.intervals[data.service] = serviceReading(data);
    saveOwner(); render();
  } catch (err) { $("service-error").textContent = err.message; }
});
$("profile-form").addEventListener("submit", e => {
  e.preventDefault();
  if (busy || demo || !hasScannedVin(owner)) return;
  const p = Object.fromEntries(Array.from(new FormData(e.target), ([k, v]) => [k, v.trim()]));
  p.country = p.country.toUpperCase();
  owner.profile = p;
  $("record-pair").hidden = true;
  $("failed-raw").hidden = true;
  $("scan-note").textContent = "";
  $("pair").hidden = true;
  saveOwner(); render();
});
$("delete-vehicle").addEventListener("click", async () => {
  if (busy || demo || !hasScannedVin(owner)) return;
  const { vin, profile } = owner;
  const name = [profile.year, profile.make, profile.model].filter(Boolean).join(" ");
  const label = [name, "VIN " + vin].filter(Boolean).join(" · ");
  if (!window.confirm("Delete " + label + " from this browser?\n\nThis permanently removes its saved scans, warnings, service readings, inspections and recordings.")) return;
  lockScan(true);
  try {
    await withVehicleHistory(vin, "exclusive", () => deleteVehicle(storage, vin));
    // Release in-memory scan reports, photos and recording samples as well.
    location.reload();
  } catch (error) {
    $("storage-note").hidden = false;
    $("storage-note").textContent = "Could not finish deleting the vehicle. " + error.message;
    lockScan(false);
  }
});
window.addEventListener("storage", event => {
  if (event.storageArea === storage && event.newValue === null && owner.vin &&
      event.key === "glitchshift-odb.garage.vin." + owner.vin) {
    if (busy) removedVehicleVin = owner.vin;
    else location.reload();
  }
});
$("save").addEventListener("click", () => {
  const report = active().report;
  if (!report) return;
  const vehicle = active().profile;
  const blob = new Blob([JSON.stringify(scanForExport(report, vehicle), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "glitchshift-odb-" + report.source + "-" + report.time.replaceAll(":", "-") + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
});
async function start() {
  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    try {
      const response = await fetch("/api/config");
      const config = response.ok ? await response.json() : {};
      localBridge = config.wifiBridge === true;
      if (config.localResearch === true) {
        $("online").dataset.research = "available";
        $("online").disabled = !config.webSearch;
        $("ai-settings").hidden = false;
      }
    } catch { /* A static preview can run on localhost too. */ }
  }
  owner = initialCar(storage);
  if (!localBridge) $("reader-mode").options[1].textContent = "USB";
  const supported = Boolean(navigator.bluetooth?.requestDevice);
  $("reader-mode").options[0].disabled = !supported;
  $("choose-ble").hidden = !supported;
  await bleReader.restore();
  let preferred;
  try { preferred = storage?.getItem(modeKey); } catch { /* Use available readers. */ }
  if (!preferred && owner.report?.connection) preferred = owner.report.connection === "ble" ? "ble" : "auto";
  if (!localBridge && navigator.serial) {
    const ports = await navigator.serial.getPorts().catch(() => []);
    chooseUsbOnScan = ports.filter(p => p.connected !== false).length !== 1;
  }
  const preferBluetooth = preferred ? preferred === "ble" : bleReader.device || !navigator.serial;
  $("reader-mode").value = supported && preferBluetooth ? "ble" : "auto";
  if (!navigator.serial && !supported && !localBridge) {
    $("scan-note").textContent = "Open this site in desktop Chrome or Edge to connect a reader, or try the demo.";
  }
  render();
  lockScan(false);
}
start();
