// These references identify a controller address. A scan must establish whether it answers the fault-list request.
const chryslerProfiles = "https://github.com/commaai/opendbc/blob/3846073c45e548167ffb62d1a85b8f4932c5966a/opendbc/car/chrysler";

function capture(make, model, year, ecu, revision, file) {
  const repository = make + "-" + model.replaceAll(" ", "-");
  const source = `https://github.com/OBDb/${repository}/blob/${revision}/tests/test_cases/${year}/commands/${encodeURIComponent(file)}.yaml`;
  return { make, model, years: [year, year], protocol: 6, ecu, source };
}

export const profiles = [
  ...[2018, 2020, 2024].map(year => capture("Ford", "Focus", year, "7E9",
    "e6499ee0707d5a6f3c788d4fd5011f95413794e8", "7E1.7E9.22DD01")),
  capture("Lincoln", "Navigator", 2021, "7E9",
    "abfac5a17e54d29223407c368b5d80c64d6f7a23", "7E1.7E9.22DD01"),
  capture("Buick", "Encore", 2018, "7EA",
    "d06b6a7f038a4605d2bc8e47536d9af7e2bc720a", "7E2.7EA.221941"),
  capture("Cadillac", "Escalade", 2018, "7EA",
    "9a3ffc7e2d6170ae092116f30651786b2777cef0", "7E2.7EA.221942"),
  capture("GMC", "Terrain", 2018, "7EA",
    "2ec4f0b7e3eb4c649f2087f0f7f93b8a27647f97", "7E2.7EA.221942"),
  capture("Chrysler", "300", 2012, "7E9",
    "49765f9b028f9b1447ac71313a566e8dd0bc7411", "7E1.7E9.225043"),
  capture("Dodge", "Charger", 2015, "7E9",
    "85a956c30af9033bd7a44b88fc7c6c1c612183e4", "7E1.7E9.2204FE|f=2011-2023"),
  capture("Jeep", "Wrangler", 2019, "7E9",
    "292733c9550245227c132b8925fa21929d80a1a7", "7E1.7E9.2204FE"),
  capture("Ram", "1500", 2015, "7E9",
    "22969ab557c5c15ce240d2212f7433828b0b1186", "7E1.7E9.225043|f=-2024"),
  {
    make: "Chevrolet", model: "Suburban", years: [2014, 2014], protocol: 6, ecu: "7EA",
    source: "https://lanepilot.io/field-notes/mode-09-whose-calibration-id"
  },
  {
    make: "Chevrolet", model: "Corvette", years: [2019, 2019], protocol: 6, ecu: "7EA",
    variant: "Grand Sport automatic",
    source: "https://www.corvetteforum.com/forums/c7-tech-performance/4708039-determine-modded-programming-ecm.html"
  },
  {
    make: "Dodge", model: "Durango", years: [2020, 2021], protocol: 6, ecu: "7E9",
    source: chryslerProfiles + "/fingerprints.py#L845"
  },
  {
    make: "Jeep", model: "Cherokee", years: [2019, 2023], protocol: 7, ecu: "18DAF118",
    variant: "Fifth generation",
    source: chryslerProfiles + "/fingerprints.py#L313"
  },
  {
    make: "Jeep", model: "Grand Cherokee", years: [2016, 2018], protocol: 6, ecu: "7E9",
    variant: "WK2",
    source: chryslerProfiles + "/fingerprints.py#L374"
  },
  {
    make: "Jeep", model: "Grand Cherokee", years: [2019, 2021], protocol: 6, ecu: "7E9",
    variant: "WK2",
    source: chryslerProfiles + "/fingerprints.py#L451"
  }
];
