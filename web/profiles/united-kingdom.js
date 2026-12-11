import { samples as observations, gearboxExtended } from "./observations.js";

export const profiles = [
  ...observations("Jaguar", "XK", "b76010e7fbac8d3d59eb764e96deec40bc419820", [
    ["7E1.221E69", [2012]] // transmission fluid temperature
  ]),
  {
    make: "Land Rover", model: "Defender", years: [2023, 2023], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Land-Rover-Defender/blob/43f7b6c83603754936a4b9d5d1554587f157041b/tests/test_cases/2023/commands/7E1.221F12%7Cf%3D2020-.yaml"
  },
  ...observations("Land Rover", "Defender", "4e581795542c2bebfb6ca8654ddd1d2d1d9ddcff", [
    ["7E1.221E69|f=2020-", [2025, 2026]] // transmission fluid temperature
  ]),
  {
    make: "Land Rover", model: "Range Rover", years: [2017, 2017], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Land-Rover-Range-Rover/blob/1fa2a6276cb920490ae85c5cd37d1feab8b6f738/tests/test_cases/2017/commands/7E1.7E9.221E69.yaml"
  },
  ...observations("Land Rover", "Range Rover", "de0d949cd5fa977f7e7546125e8f0d9c6b17dbee", [
    ["7E1.221F12", [2020, 2025]] // torque converter readings
  ]),
  ...observations("Land Rover", "Range Rover Evoque", "83f2a322dc6b56224268773e7be8230174251d4f", [
    ["7E1.221E69", [2025]] // transmission fluid temperature
  ]),
  ...observations("Land Rover", "Range Rover Velar", "044a8a91af28ad2f558cd0e4451abd1eb5959ccc", [
    ["7E1.221E69", [2024, 2026]] // transmission fluid temperature
  ]),
  ...observations("MINI", "Cooper", "ec14e1202ddb44b0864ae9b0f475ef6ae7ab172b", [
    ["6F1.618.210A|e=18,fc=1,f=2023-;-2013", [2011]] // transmission fluid temperature
  ], gearboxExtended)
];
