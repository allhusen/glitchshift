import { samples as observations, gearboxCustom } from "./observations.js";

export const profiles = [
  ...observations("Peugeot", "2008", "140a5516c663a55cb3faa8ff366e332f58dde7f2", [
    ["6A9.689.22D550|fc=1", [2021]] // transmission fluid temperature
  ], gearboxCustom),
  ...observations("Peugeot", "208", "3413cc263c83510640f5849572a201e715a45944", [
    ["6A9.689.22D550|fc=1", [2021]] // transmission fluid temperature
  ], gearboxCustom),
  {
    make: "Peugeot", model: "3008", years: [2019, 2019], protocol: 6, request: "6A9", ecu: "689",
    variant: "ATN8 automatic",
    source: "https://github.com/OBDb/Peugeot-3008/blob/a5d2b645e9d1081246ed9e972bc5f9923ca90d01/tests/test_cases/2019/commands/6A9.689.22D750%7Cfc%3D1.yaml"
  },
  ...observations("Peugeot", "308", "0a638950de62f5ba15f94212cd59cae3d4911bd6", [
    ["6A9.689.22D550|fc=1", [2019, 2022, 2024]] // transmission fluid temperature
  ], gearboxCustom)
];
