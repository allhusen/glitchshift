import { packets } from "./frames.js";

export const isVin = value => typeof value === "string" && /^[A-HJ-NPR-Z0-9]{17}$/.test(value) && !/^(.)\1+$/.test(value);

export function readVinReply(raw, protocol) {
  const replies = packets(raw, "0902", protocol).map(p => p.bytes)
    .filter(bytes => !(bytes[0] === 0x7f && bytes[1] === 9));
  if (!replies.length || replies.some(b => b[0] !== 0x49 || b[1] !== 2)) throw Error("No VIN response");
  let payloads;
  if (protocol >= 6 || replies.every(b => b.length === 20)) {
    if (replies.some(b => b.length !== 20 || b[2] !== 1)) throw Error("Incomplete VIN");
    payloads = replies.map(b => b.slice(3));
  } else {
    // Headerless legacy messages have a sequence byte, four data bytes and three leading pad bytes.
    // Reject repeated sequence numbers because their sending controllers cannot be distinguished.
    const sorted = replies.sort((a,b) => a[2] - b[2]);
    if (sorted.length !== 5 || sorted.some((b,i) => b.length !== 7 || b[2] !== i+1)) throw Error("Incomplete legacy VIN");
    const data = sorted.flatMap(b => b.slice(3));
    if (data.slice(0,3).some(b => b !== 0)) throw Error("Invalid VIN padding");
    payloads = [data.slice(3)];
  }
  const vins = new Set(payloads.map(bytes => String.fromCharCode(...bytes)));
  if ([...vins].some(v => !isVin(v))) throw Error("Invalid VIN characters");
  if (vins.size !== 1) return { state: "conflict" };
  return { state: "read", vin: [...vins][0] };
}

export function validVehicle(v) {
  return typeof v?.year === "string" && /^\d{4}$/.test(v.year) &&
    [v.make, v.model].every(s => typeof s === "string" && s.trim().length > 0 && s.length <= 80);
}

export async function lookupVin(vin, request = fetch) {
  if (!isVin(vin)) throw Error("Invalid VIN");
  // vPIC accepts partial VINs. Low-volume manufacturers can use positions 12–14 as an extended WMI.
  const pattern = vin.slice(0,8) + "*" + vin.slice(9, vin[2] === "9" ? 14 : 11);
  const url = "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/" + pattern + "?format=json";
  const response = await request(url, { signal: AbortSignal.timeout(4500), credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw Error("VIN lookup unavailable");
  const rows = (await response.json()).Results;
  const row = rows?.[0];
  // 6 means partial VIN; 14 includes manufacturer positions unused in an otherwise unique decode.
  if (rows?.length !== 1 || row.VIN?.toUpperCase() !== pattern || row.SuggestedVIN || row.PossibleValues ||
      !String(row.ErrorCode).split(",").every(code => ["0","6","14"].includes(code.trim()))) return null;
  const vehicle = { year: row.ModelYear?.trim(), make: row.Make?.trim(), model: row.Model?.trim() };
  if (!validVehicle(vehicle)) return null;
  if (row.TransmissionStyle) vehicle.transmission = row.TransmissionStyle.trim();
  const series = [row.Series, row.Series2, row.Trim, row.Trim2].filter(v => typeof v === "string" && v.trim()).join(" ").slice(0, 160);
  if (series) vehicle.series = series;
  return vehicle;
}

export async function readVin(link, protocol) {
  try { return readVinReply(await link.command("0902"), protocol); }
  catch { return { state: "unavailable" }; }
}

export async function identifyVehicle(identity, resolveVin, profile) {
  if (!identity.vin) return identity;
  try {
    const vehicle = identity.vin === profile?.knownVin && validVehicle(profile.knownVehicle)
      ? profile.knownVehicle : await resolveVin(identity.vin);
    if (validVehicle(vehicle)) return { ...identity, state: "decoded", vehicle };
  } catch { /* Keep the VIN and all diagnostic results when the decoder is offline. */ }
  return identity;
}
