import { yearsAtAddress } from "./observations.js";

export const profiles = [
  // The Coolray report gives a platform range and one responding gearbox.
  {
    make: "Geely", model: "Coolray", years: [2019, 2024], variant: "BMA platform range, one vehicle reported",
    protocol: 6, ecu: "7E9",
    source: "https://carscan.app/en/blog/geely-diagnostika-obd2/"
  },
  ...yearsAtAddress("Haval", "H6 HEV", [2025], "7E0.220132",
    "0a05902229fb38aaa8d64a1013a371f2fda2dca7", { protocol: 6, ecu: "7E8", role: "Powertrain", vinModel: "H6", seriesToken: "HEV" }),
  ...yearsAtAddress("Haval", "Jolion", [2024], "7E0.220132",
    "c0c7ad616566bca36965c215b42df60511f7830c", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Haval", "Jolion HEV", [2024], "7E0.7E8.220132",
    "3d093c033a1412ff171b75b4088ea13e2561f057", { protocol: 6, ecu: "7E8", role: "Powertrain", vinModel: "Jolion", seriesToken: "HEV" }),
  // The response address is corroborated by https://carcoding.app/en/ecu/brand/gwm/
  {
    make: "GWM", model: "Cannon Alpha", years: [2025, 2025],
    protocol: 6, ecu: "7E9", variant: "Australian-market automatic",
    source: "https://www.scangauge.com.au/great-wall-gwm-x-gauges/"
  }
];
