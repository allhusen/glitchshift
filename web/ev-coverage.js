// IONIQ 6 address data adapted from OBDb contributors under CC BY-SA 4.0. See LICENSE.
const ioniqSource = year => "https://github.com/OBDb/Hyundai-IONIQ-6/blob/b489ef9bdfab04705160d7dd8140d07d179285ea/tests/test_cases/" +
  year + "/commands/7E3.7EB.22E001.yaml";

// These notes describe limits of the ELM reader; they are not transmission fallback addresses.
export const evCoverage = [
  { make: "Tesla", makeCountry: "United States", models: "Model 3, Model Y",
    detail: "A direct drive-unit fault read with this adapter is unverified. Tesla documents Service Mode on the vehicle and a diagnostic Ethernet cable for local Toolbox connections.",
    source: "https://service.tesla.com/en-US/diagnostic-software" },
  { make: "BYD", makeCountry: "China", models: "Atto 3, Dolphin",
    detail: "Drive-motor fault coverage with this adapter is unverified. A community reference lists battery readings for both models.",
    source: "https://github.com/loryanstrant/BYD-PID-list/blob/5a738118ffecc2ee61eceb2447a2a43b8fed831c/README.md" },
  { make: "XPeng", makeCountry: "China", models: "G6", years: [2023, 2024, 2025, 2026],
    detail: "A community reference identifies the vehicle controller on the 2023-on G6 platform. Individual model years have not been tested by Glitchshift. Direct inverter fault coverage is unverified.",
    source: "https://github.com/stevelea/xpcardata/blob/72002c601951acdfa884855b965fd317008b2be1/docs/XPENG_G6_PIDs.md" },
  { make: "Hyundai", makeCountry: "South Korea", models: "IONIQ 6", years: [2023, 2024],
    detail: "The motor controller returned inverter and motor data over CAN. Glitchshift can request faults at that address. A physical fault read is unverified.",
    source: ioniqSource(2023) },
  { make: "Rivian", makeCountry: "United States", models: "R1T, R1S",
    detail: "Glitchshift has no verified direct drive-unit read for these models. Rivian specifies RiDE for North American collision-repair scans.",
    source: "https://rts.i-car.com/images/pdf/oem-info/rivian/position-statements/71359x.pdf" }
];

function matchesModel(note, vehicle) {
  const normalize = s => s?.trim().replace(/[ -]/g, "").toLowerCase();
  return note.models.split(", ").some(model => normalize(model) === normalize(vehicle?.model));
}

export function wantsEvScan(vehicle) {
  const note = evCoverage.find(e => e.make.toLowerCase() === vehicle?.make?.trim().toLowerCase());
  return Boolean(note && (note.make !== "Hyundai" || matchesModel(note, vehicle)));
}

export function evController(vehicle, protocol) {
  if (protocol !== 6) return null;
  const note = evCoverage.find(e => e.make.toLowerCase() === vehicle?.make?.trim().toLowerCase() && matchesModel(e, vehicle));
  const year = Number(vehicle?.year);
  if (!Number.isInteger(year) || !note) return null;
  if (note.make === "Hyundai" && note.years.includes(year)) {
    return { ecu: "7EB", role: "EV motor control", via: "profile", source: ioniqSource(year) };
  }
  if (note.make === "XPeng" && note.years.includes(year)) {
    return { ecu: "7E8", role: "EV vehicle control", via: "profile", source: note.source };
  }
  return null;
}
