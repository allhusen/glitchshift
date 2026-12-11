// These notes describe limits of the ELM reader; they are not transmission fallback addresses.
export const evCoverage = [
  { make: "Tesla", makeCountry: "United States", models: "Model 3, Model Y",
    detail: "A direct drive-unit fault read with this adapter is unverified. Tesla documents drive-unit diagnostics in Service Mode and Ethernet diagnostics for Toolbox.",
    source: "https://service.tesla.com/docs/ModelY/ServiceManual/2025/en-us/GUID-BB78BE60-83DF-49A9-9623-5A2CA9A29A5C.html" },
  { make: "BYD", makeCountry: "China", models: "Atto 3, Dolphin",
    detail: "Drive-motor fault coverage with this adapter is unverified. Published Atto 3 battery readings and a commercial Dolphin drive-motor scan cover different systems and tools.",
    source: "https://upcdn.zenithdiag.com/web_PCUTIL/2025_September_Update_Distributor_Bulletin.pdf#page=77" },
  { make: "XPeng", makeCountry: "China", models: "G6",
    detail: "A published G6 scan identifies the vehicle control unit over CAN. Glitchshift can request faults there on a matching vehicle. Direct inverter fault coverage is unverified.",
    source: "https://github.com/stevelea/xpcardata/blob/main/docs/XPENG_G6_PIDs.md" },
  { make: "Rivian", makeCountry: "United States", models: "R1T, R1S",
    detail: "Glitchshift has no verified direct drive-unit read for these models. Rivian specifies its RiDE diagnostic tool for repair scans.",
    source: "https://rts.i-car.com/images/pdf/oem-info/rivian/position-statements/71359x.pdf" }
];

export function g6Controller(vehicle, protocol) {
  const year = Number(vehicle?.year);
  if (protocol !== 6 || vehicle?.make?.trim().toLowerCase() !== "xpeng" ||
      vehicle.model?.trim().toUpperCase() !== "G6" || !Number.isInteger(year) || year < 2023 || year > 2026) return null;
  return { ecu: "7E8", role: "EV vehicle control", via: "profile", source: evCoverage.find(e => e.make === "XPeng").source };
}
