import { addControllerFaults } from "./controllers.js";
import { isVin, validVehicle } from "./vin.js";
import { deleteRecordings } from "./recordings.js";

const prefix = "glitchshift-odb.garage.";
function saved(storage, key) {
  return storage.getItem(prefix + key);
}
export const profileFields = ["year", "make", "model", "engine", "country", "region"];

export function carKey(profile) {
  return JSON.stringify(["year", "make", "model"].map(k => String(profile[k] || "").trim().toLowerCase()));
}

export function newCar(profile = {}) {
  return { profile: Object.fromEntries(profileFields.map(k => [k, String(profile[k] || "").trim()])),
    alerts: [], intervals: {}, report: null };
}

export function vehicleKey(car) {
  return isVin(car.vin) ? "vin." + car.vin : carKey(car.profile);
}

export function hasScannedVin(car) {
  const report = car?.report;
  return report?.source === "vehicle" && ["usb", "ble", "wifi"].includes(report.connection) &&
    ["read", "decoded"].includes(report.identity?.state) && isVin(car.vin) && report.identity.vin === car.vin;
}

export function carForScan(storage, current, identity) {
  if (!isVin(identity?.vin) || !["read", "decoded"].includes(identity.state)) return newCar();
  const car = current.vin === identity.vin ? current :
    loadCar(storage, "vin." + identity.vin, { ...newCar(), vin: identity.vin });
  if (validVehicle(identity.vehicle)) {
    const { year, make, model } = identity.vehicle;
    Object.assign(car.profile, { year, make, model });
  }
  return car;
}

export function loadCar(storage, key, fallback) {
  try {
    const data = JSON.parse(saved(storage, key));
    if (hasScannedVin(data) && vehicleKey(data) === key && data.profile && Array.isArray(data.alerts) && data.intervals) return data;
  } catch { /* An unavailable store still allows a scan in this tab. */ }
  return fallback;
}

export function initialCar(storage) {
  const fallback = newCar();
  let selected;
  try { selected = saved(storage, "selected"); } catch { /* Start without a saved profile. */ }
  return selected ? loadCar(storage, selected, fallback) : fallback;
}

export function storeCar(storage, car) {
  if (!hasScannedVin(car)) return;
  const key = vehicleKey(car);
  storage.setItem(prefix + key, JSON.stringify(car));
  storage.setItem(prefix + "selected", key);
}

export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

// A second tab may still be recording for the VIN being removed.
export function withVehicleHistory(vin, mode, operation, locks = globalThis.navigator?.locks) {
  if (!isVin(vin) || !locks) return operation();
  return locks.request(prefix + "vin." + vin, { mode, ifAvailable: true }, lock => {
    if (!lock) throw Error("This vehicle is in use in another tab. Finish there and try again.");
    return operation();
  });
}

export async function deleteVehicle(storage, vin, removeRecordings = deleteRecordings) {
  if (!isVin(vin)) throw Error("A scanned VIN is required.");
  const key = "vin." + vin;
  const recordKey = prefix + key;
  const related = ["scan-history", "inspection"].map(kind => "glitchshift-odb." + kind + ".vehicle/" + vin + "/");
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const candidate = storage.key(i);
    if (related.some(start => candidate?.startsWith(start))) keys.push(candidate);
  }
  // Keep the profile available for a retry if its recordings cannot be removed.
  await removeRecordings("car/" + key);
  for (const item of keys) storage.removeItem(item);
  if (saved(storage, "selected") === key) storage.removeItem(prefix + "selected");
  storage.removeItem(recordKey);
}
const dayMs = 86400000;
function calendarDay(key) {
  return Date.parse(key + "T00:00:00Z") / dayMs;
}
export function serviceReading(values) {
  const integer = value => {
    if (value == null || String(value).trim() === "") return null;
    const n = Number(value);
    if (!Number.isSafeInteger(n) || Math.abs(n) > 999999) throw Error("Enter a whole number for the remaining interval.");
    return n;
  };
  const days = integer(values.days), distance = integer(values.distance);
  if (days === null && distance === null) throw Error("Enter the days or the distance shown in the vehicle.");
  if (days !== null && Math.abs(days) > 36500) throw Error("Check the number of days on the service display.");
  if (!["mi", "km"].includes(values.unit) || !/^\d{4}-\d{2}-\d{2}$/.test(values.recorded) ||
      !Number.isFinite(calendarDay(values.recorded)) || values.recorded > dateKey() ||
      new Date(calendarDay(values.recorded) * dayMs).toISOString().slice(0, 10) !== values.recorded) {
    throw Error("Check the unit and date of the reading.");
  }
  return { days, distance, unit: values.unit, recorded: values.recorded };
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
export function serviceSummary(reading, today = dateKey()) {
  if (!reading) return { headline: "Interval unknown", detail: "Awaiting a reading from the vehicle’s service display." };
  const { days, distance, unit, recorded } = reading;
  const remaining = days == null ? null : calendarDay(recorded) + days - calendarDay(today);
  const due = remaining !== null && remaining <= 0 || distance !== null && distance <= 0;
  const parts = [];
  if (remaining !== null) parts.push("Due " + dateFormat.format((calendarDay(recorded) + days) * dayMs));
  if (distance !== null) parts.push(Math.abs(distance).toLocaleString() + " " + unit +
    (distance < 0 ? " overdue" : " remaining") + " at last reading");
  const headline = due ? "Service due" : remaining !== null ? "In " + remaining + (remaining === 1 ? " day" : " days") :
    distance.toLocaleString() + " " + unit + " at last reading";
  const date = dateFormat.format(calendarDay(recorded) * dayMs);
  const distanceSnapshot = remaining !== null && distance !== null
    ? Math.abs(distance).toLocaleString() + " " + unit + (distance < 0 ? " overdue" : " left") + " on " + date : "";
  return { headline, detail: parts.join(" · "), source: "Display reading from " + date, distanceSnapshot, due };
}

export function scanFaults(report) {
  const unique = new Map();
  for (const group of report?.results ?? []) for (const { code, ecu } of group.codes) {
    const key = code + "/" + ecu;
    if (!unique.has(key)) unique.set(key, { code, ecu, statuses: [], frame: report.frames?.find(f => f.ecu === ecu && f.code === code) });
    unique.get(key).statuses.push(group.name);
  }
  return [...addControllerFaults(unique, report?.controllers), ...unique.values()];
}
export function scanForExport(report, vehicle) {
  const profile = report.identity?.vehicle ? { vehicleProfile: vehicle } : { ownerEnteredVehicle: vehicle };
  const result = { ...report, ...profile };
  if (report.controllers?.modules?.some(m => m.source?.startsWith("https://github.com/OBDb/"))) {
    result.profileDataAttribution = {
      appliesTo: "Controller address and model-year data adapted from OBDb",
      creator: "OBDb contributors", source: "https://github.com/OBDb",
      license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/"
    };
  }
  return result;
}

export function isPropulsionReport(report) {
  return ["zev", "ev-vcu", "ev-motor"].includes(report?.kind);
}

export function statusSummary(car) {
  const count = scanFaults(car.report).length;
  if (count) return count === 1 ? "1 code at last scan" : count + " codes at last scan";
  if (car.alerts.length) return car.alerts.length === 1 ? "Dashboard warning reported" : "Dashboard warnings reported";
  if (!car.report) return "Awaiting first scan";
  if (isPropulsionReport(car.report) && !car.report.controllers?.modules.length) return "Propulsion faults unavailable";
  if (car.report.controllers?.reason && (car.report.kind === "zev" || car.report.controllers.modules.some(m => m.via === "zev"))) return "Last scan incomplete";
  if (car.report.controllers?.modules.some(m => m.state !== "read") || car.report.results.some(group => group.warning) ||
      car.report.readiness?.warning) return "Last scan incomplete";
  return car.report.controllers?.modules.some(m => m.state === "read") ? "No codes in the systems read" : "No emissions codes at last scan";
}
