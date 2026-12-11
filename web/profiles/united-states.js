import { yearsAtAddress } from "./observations.js";

// OBDb community vehicle observations, adapted into address and model-year lookups.
// Source data and the adapted observations below: CC BY-SA 4.0
// https://github.com/OBDb · https://creativecommons.org/licenses/by-sa/4.0/
// Every year has its own linked response. A matching address is a candidate until the vehicle replies.
function observed(make, model, revision, groups, options = {}) {
  const repository = make + "-" + model.replaceAll(" ", "-");
  const base = `https://github.com/OBDb/${repository}/blob/${revision}/tests/test_cases`;
  return groups.flatMap(([ecu, file, years]) => years.map(year => ({
    make, model, years: [year, year], protocol: ecu.length === 8 ? 7 : 6, ecu,
    source: `${base}/${year}/commands/${encodeURIComponent(file)}.yaml`,
    ...options
  })));
}

const chryslerProfiles = "https://github.com/commaai/opendbc/blob/3846073c45e548167ffb62d1a85b8f4932c5966a/opendbc/car/chrysler";

export const profiles = [
  ...observed("Buick", "Encore", "d06b6a7f038a4605d2bc8e47536d9af7e2bc720a", [
    ["7EA", "7E2.7EA.221940", [2018, 2021]]
  ]),
  ...observed("Buick", "Lucerne", "cb25a09330b3097b1fa7648d5c82e636215d43a0", [
    ["7EA", "7E2.7EA.221940", [2011]]
  ]),
  ...observed("Cadillac", "Escalade", "9a3ffc7e2d6170ae092116f30651786b2777cef0", [
    ["7EA", "7E2.7EA.221940|f=-2020", [2018]]
  ]),
  ...observed("Chevrolet", "Avalanche", "f6f14fd05c65c7d39b025feb2a98a74296bdcf82", [
    ["7EA", "7E2.7EA.221940", [2007, 2011]]
  ]),
  ...observed("Chevrolet", "Blazer", "86ceb2639a4601e3e05f7605998d86a92d407d2a", [
    ["7EA", "7E2.7EA.221940", [2020, 2022, 2023, 2024]]
  ]),
  ...observed("Chevrolet", "Camaro", "9be36492707b3960b7f47ab8edf285241603ebff", [
    ["7EA", "7E2.7EA.221940", [2013, 2016, 2019]]
  ]),
  ...observed("Chevrolet", "Colorado", "037a46bb0228043ddbe639d0644c9c5722e55c48", [
    ["7EA", "7E2.7EA.221940|f=-2022", [2016, 2018, 2019, 2020, 2021, 2022]]
  ]),
  ...observed("Chevrolet", "Cruze", "9e4a23e57c16f4e38631c10a600d7fe3e360ec65", [
    ["7EA", "7E2.7EA.221940", [2017]]
  ]),
  ...observed("Chevrolet", "Equinox", "6f3b3b2dedc6f386a7e134ede2964202451fd407", [
    ["7EA", "7E2.7EA.221940|f=-2024", [2014, 2017, 2018, 2019, 2020, 2022, 2023, 2024]]
  ]),
  ...observed("Chevrolet", "Express Cargo", "5b3ff60a00274e0ba51785a3604d4c152d95462f", [
    ["7EA", "7E2.7EA.221940", [2013, 2024]]
  ]),
  ...observed("Chevrolet", "HHR", "f662638f57b195eb5c366d7d7e04bd1658c63b9e", [
    ["7EA", "7E2.7EA.221940", [2011]]
  ]),
  ...observed("Chevrolet", "Impala", "c0c53081d5ff0d93f9fbffbaaf1bfc5a7ceaf17a", [
    ["7EA", "7E2.7EA.221940", [2017]]
  ]),
  ...observed("Chevrolet", "Malibu", "460506447590cb66609c5d0100a18195b955c7c6", [
    ["7EA", "7E2.7EA.221940", [2015, 2017, 2019, 2021, 2022]]
  ]),
  ...observed("Chevrolet", "S-10", "608bc3e6fa9a1273535eabf17c0e518b9b49096f", [
    ["7EA", "7E2.7EA.221940|f=-2022", [2018]]
  ]),
  ...observed("Chevrolet", "Silverado 1500", "e0c66d1c3d1a9d3170a77a02e9cf0a447a6c40dd", [
    ["7EA", "7E2.7EA.221940", [2010, 2012, 2016, 2017, 2019, 2020, 2021, 2022]]
  ], { vinModel: "Silverado", seriesToken: "1500" }),
  ...observed("Chevrolet", "Silverado 2500", "88e7de4d1837df0a0bec0db4b15cc08224368a0a", [
    ["7EA", "7E2.7EA.221940", [2010, 2015, 2017, 2023]]
  ], { vinModel: "Silverado", seriesToken: "2500" }),
  ...observed("Chevrolet", "Silverado 3500", "c02641773444aa400159ac32119df206b7af7c1b", [
    ["7EA", "7E2.7EA.221940|f=-2019", [2011]]
  ], { vinModel: "Silverado", seriesToken: "3500" }),
  ...observed("Chevrolet", "Sonic", "69e5d679f2afd97518f978ddbc2e558aec5ec09f", [
    ["7EA", "7E2.7EA.221940", [2013, 2014]]
  ]),
  ...observed("Chevrolet", "Tahoe", "faa6c08034f349f4963809e321059945df7ce981", [
    ["7EA", "7E2.7EA.221940|f=-2020", [2009, 2014, 2016, 2018, 2019]]
  ]),
  ...observed("Chevrolet", "Trailblazer", "1232d051bf2cd2d2842888b38730385ed1722367", [
    ["7EA", "7E2.7EA.221940|f=2021-", [2022, 2023]]
  ]),
  ...observed("Chevrolet", "Traverse", "06bf853aa14b5fd0b146c7a736836f03866ff87c", [
    ["7EA", "7E2.7EA.221940", [2018, 2019, 2021, 2022, 2023]]
  ]),
  ...observed("Chevrolet", "Trax", "f84a60a8fd6fd01e6a7ff1c9a465c99b424d2b5f", [
    ["7EA", "7E2.7EA.221940", [2019, 2020, 2024, 2025]]
  ]),
  ...observed("Chrysler", "300", "49765f9b028f9b1447ac71313a566e8dd0bc7411", [
    ["7E9", "7E1.7E9.2204FE", [2012, 2013, 2016, 2019, 2022, 2023]]
  ]),
  ...observed("Chrysler", "Pacifica", "7209522fa57e318fa4d56629d228badb654c1703", [
    ["7E9", "7E1.7E9.2204FE", [2017, 2020, 2022, 2023]]
  ], { variant: "Gasoline model" }),
  ...observed("Dodge", "Challenger", "994ad36b47a10d22431bb893b5582f9d4ad9c6a7", [
    ["7E9", "7E1.7E9.215C|fc=1,f=-2016", [2011, 2013]],
    ["7E9", "7E1.7E9.2204FE|f=2018-", [2019, 2021, 2023]]
  ]),
  ...observed("Dodge", "Charger", "85a956c30af9033bd7a44b88fc7c6c1c612183e4", [
    ["18DAF118", "DA18.18.2204FE|f=2024-", [2026]],
    ["7E9", "7E1.7E9.215C|fc=1,f=-2014", [2006]],
    ["7E9", "7E1.7E9.2204FE|f=2011-2023", [2013, 2015, 2016, 2018, 2019, 2021]]
  ]),
  ...observed("Dodge", "Dakota", "726e66e83a46d10b2f24bd867f8a2a845fd53cef", [
    ["7E9", "7E1.7E9.2118|fc=1", [2006]]
  ]),
  ...observed("Dodge", "Dart", "03e95892497e3dd2ef65e9cdce6db1cbe89e0970", [
    ["18DAF118", "DA18.18.2204FE", [2013, 2014]]
  ]),
  ...observed("Dodge", "Durango", "fd2b62781fd85b07c8c5178016cbc63ad2eaf2e1", [
    ["7E9", "7E1.7E9.2204FE", [2017, 2018, 2021, 2022, 2023, 2024, 2025, 2026]]
  ]),
  ...observed("Ford", "C-Max", "ceaac9e00d0fb278bfcd4dc6cad237838ba3bf72", [
    ["7E9", "7E1.7E9.22DD01", [2013]]
  ]),
  ...observed("Ford", "Everest", "7c6f95a96d22152d2d3d7230e86b9b8c100567cc", [
    ["7E9", "7E1.7E9.22DD01", [2022]]
  ]),
  ...observed("Ford", "Expedition", "8ebbaf636e3a8720418b97b2f7ca35320c98574f", [
    ["7E9", "7E1.7E9.22180F", [2019]],
    ["7E9", "7E1.7E9.22DD01", [2018]]
  ]),
  ...observed("Ford", "F-250", "412c20c834881dd98e8cd7b765ed38d3c3ef434a", [
    ["7E9", "7E1.7E9.22DD01", [2019, 2020, 2022, 2024, 2026]]
  ]),
  ...observed("Ford", "F-350", "75daafed9f4cf06c82fcf69a21b3ee66df644125", [
    ["7E9", "7E1.7E9.221674", [2009]],
    ["7E9", "7E1.7E9.22DD01", [2018, 2024, 2025, 2026]]
  ]),
  ...observed("Ford", "Focus", "e6499ee0707d5a6f3c788d4fd5011f95413794e8", [
    ["7E9", "7E1.7E9.22DD01", [2018, 2020, 2024]]
  ]),
  ...observed("Ford", "Mondeo", "b274d15e8b7304170a24a84b9b892dddee5cd545", [
    ["7E9", "7E1.7E9.22DD01", [2019]]
  ]),
  ...observed("Ford", "Transit Custom", "3af524b80a8a66caa13ab562d37c6f545efb0c41", [
    ["7E9", "7E1.7E9.221E1C", [2025]]
  ]),
  ...observed("GMC", "Acadia", "00b235ac8f3112d3f5ebb5929f5b4c369517beac", [
    ["7EA", "7E2.7EA.221940|f=-2023", [2011, 2017, 2018, 2020]]
  ]),
  ...observed("GMC", "Canyon", "d073bf5e19a29615258a4a399d0d994b063d7ffd", [
    ["7EA", "7E2.7EA.221940|f=-2022", [2019, 2021]]
  ]),
  ...observed("GMC", "Sierra 1500", "3db8409198eed9387494dc3d059115fb9fda0aca", [
    ["7EA", "7E2.7EA.221942", [2015, 2019, 2022]],
    ["7EA", "7E2.7EA.22199A", [2008, 2017, 2021]]
  ], { vinModel: "Sierra", seriesToken: "1500" }),
  ...observed("GMC", "Sierra 2500HD", "1c523c1ac2a3fed72c74a38a362ea37a25f41012", [
    ["7EA", "7E2.7EA.221940|f=-2019", [2017]]
  ], { vinModel: "Sierra", seriesToken: "2500" }),
  ...observed("GMC", "Terrain", "2ec4f0b7e3eb4c649f2087f0f7f93b8a27647f97", [
    ["7EA", "7E2.7EA.221940", [2013, 2018, 2024]]
  ]),
  ...observed("Jeep", "Avenger", "79d463d67dcff5a47756cea12f0c9b26c3565510", [
    ["689", "6A9.689.22D550|fc=1", [2024]]
  ], { request: "6A9" }),
  ...observed("Jeep", "Cherokee", "b4b0b3cb18c37606801493dd297c5eac23392c15", [
    ["18DAF118", "DA18.18.2204FE", [2014, 2016, 2017, 2019, 2023]]
  ]),
  ...observed("Jeep", "Compass", "9e73b61d07fb94dc88352badc55f6cf9e8aca99b", [
    ["18DAF118", "DA18.18.2204FE|f=2017-", [2018, 2019, 2020, 2026]],
    ["7E9", "7E1.7E9.2204FE|f=-2017", [2014, 2016]]
  ]),
  ...observed("Jeep", "Gladiator", "1534005224d60a0e6cc161d550bbd1087cd15808", [
    ["7E9", "7E1.7E9.2204FE", [2020, 2021, 2022, 2024, 2025]]
  ]),
  ...observed("Jeep", "Grand Cherokee", "146214098d4d2aae1baf7e511b15a3136a0f3efc", [
    ["18DAF118", "DA18.18.2204FE", [2021, 2022, 2023, 2024, 2025, 2026]],
    ["7E9", "7E1.7E9.2118|fc=1", [2005]],
    ["7E9", "7E1.7E9.2204FE", [2014, 2015, 2016, 2017, 2018, 2020, 2021]]
  ]),
  ...observed("Jeep", "Grand Wagoneer", "2ff2e051f3014a21926fabbb6fbd8b3264cd9b04", [
    ["18DAF118", "DA18.18.2204FE", [2022]]
  ]),
  ...observed("Jeep", "Renegade", "7ac8fbd3119a28d8390aabdb13dfb1e9247380a9", [
    ["18DAF118", "DA18.18.2204FE", [2015, 2016, 2018, 2019, 2020, 2021]]
  ]),
  ...observed("Jeep", "Wrangler 4xe", "17a638cd64e8a26c458e4f7d8a6e2c2955d3c609", [
    ["7E9", "7E1.7E9.2204FE", [2021, 2022, 2023, 2024, 2025]]
  ], { variant: "4xe plug-in hybrid" }),
  ...observed("Jeep", "Wrangler", "292733c9550245227c132b8925fa21929d80a1a7", [
    ["7E9", "7E1.7E9.215C|fc=1", [2012, 2013, 2014, 2015, 2016, 2017]],
    ["7E9", "7E1.7E9.2204FE", [2018, 2019, 2020, 2021, 2023, 2024, 2025]]
  ]),
  ...observed("Lincoln", "Navigator", "abfac5a17e54d29223407c368b5d80c64d6f7a23", [
    ["7E9", "7E1.7E9.22DD01", [2021]]
  ]),
  ...observed("Ram", "1500 Classic", "a71f1eee94406f3ecc05214b64249c1b26a57832", [
    ["7E9", "7E1.7E9.2204FE|f=-2024", [2019]]
  ], { variant: "Classic" }),
  ...observed("Ram", "1500", "22969ab557c5c15ce240d2212f7433828b0b1186", [
    ["18DAF118", "DA18.18.2204FE|f=2025-", [2025, 2026]],
    ["7E9", "7E1.7E9.2204FE|f=-2024", [2013, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024]]
  ]),
  ...observed("Ram", "2500", "31dc885662320dcb38eda1f82971d31effdb9b30", [
    ["18DAF118", "DA18.18.2204FE", [2026]],
    ["7E9", "7E1.7E9.2204FE", [2019, 2021, 2022, 2023, 2024]]
  ]),
  ...observed("Ram", "3500", "333ca91e99b3bb68954776ca5076efd89df935ae", [
    ["18DAF118", "DA18.18.2204FE|f=2025-", [2025]],
    ["7E9", "7E1.7E9.2204FE|f=-2024", [2024]]
  ]),
  ...observed("Ram", "ProMaster Cargo Van", "be7439f6f97ddbff3a49b88f1b87d966886e0a22", [
    ["18DAF118", "DA18.18.2204FE", [2023, 2024]]
  ]),
  ...observed("Ram", "ProMaster Window Van", "02bb11ffa32110fba20e0ca2a94d9223dd341e11", [
    ["18DAF118", "DA18.18.2204FE", [2025]]
  ]),

  // GM's certification diagrams identify the controller that stores transmission faults.
  {
    make: "Chevrolet", model: "Volt", years: [2012, 2012], protocol: 6, ecu: "7EA",
    source: "https://gsi.ext.gm.com/gmspo/mode6/pdf/2012/12OBDG01B%20Transmission%20Diagnostics.pdf#page=1"
  },
  ...[2010, 2012].flatMap(year => [
    ["Cadillac", "Escalade"], ["Chevrolet", "Tahoe"], ["GMC", "Yukon"]
  ].map(([make, model]) => ({
    make, model, years: [year, year], variant: "Two-mode hybrid (AHS2)", protocol: 6, ecu: "7EA",
    source: year === 2010
      ? "https://gsi.ext.gm.com/gmspo/mode6/pdf/2010/10OBDG10%20Hybrid%20Diagnostics.pdf#page=1"
      : "https://gsi.ext.gm.com/gmspo/mode6/pdf/2012/12OBDG06%20Hybrid%20Diagnostics.pdf#page=1"
  }))),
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
    make: "Dodge", model: "Durango", years: [2020, 2020], protocol: 6, ecu: "7E9",
    source: chryslerProfiles + "/fingerprints.py#L845"
  },
  {
    make: "Jeep", model: "Cherokee", years: [2020, 2022], protocol: 7, ecu: "18DAF118",
    variant: "Fifth generation, documented platform range",
    source: chryslerProfiles + "/fingerprints.py#L313"
  },
  {
    make: "Jeep", model: "Grand Cherokee", years: [2019, 2019], protocol: 6, ecu: "7E9",
    variant: "WK2",
    source: chryslerProfiles + "/fingerprints.py#L451"
  },
  ...yearsAtAddress("Cadillac", "XT5", [2025], "7E0.7E8.221940",
    "50d359736471c5571b37a82a47a3ef16eea74eda", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Bronco", [2025], "7E0.7E8.221E12",
    "1288ad87ae371e7e25c2120dcb071c3e446bbd39", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Bronco", [2022, 2023, 2024, 2026], "7E0.7E8.221E19",
    "1288ad87ae371e7e25c2120dcb071c3e446bbd39", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Bronco Sport", [2022, 2024], "7E0.7E8.221E12",
    "57ec9196f3c4522ddb8823356b9453087e1825de", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Bronco Sport", [2025], "7E0.7E8.221E19",
    "57ec9196f3c4522ddb8823356b9453087e1825de", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Edge", [2022], "7E0.7E8.221E12",
    "aa96b7e730fc02e6386dc279334ad854417c1cfd", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Escape", [2022], "7E0.7E8.221E12",
    "d89c4ea9a5df05a359ff1fa642e638f46ebfda00", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Escape", [2023, 2024], "7E0.7E8.221E19|f=2023-;-2019",
    "d89c4ea9a5df05a359ff1fa642e638f46ebfda00", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Everest", [2024], "7E0.7E8.221E12",
    "7c6f95a96d22152d2d3d7230e86b9b8c100567cc", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Everest", [2025], "7E0.7E8.221E19",
    "7c6f95a96d22152d2d3d7230e86b9b8c100567cc", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Expedition", [2022], "7E0.7E8.221E12",
    "8ebbaf636e3a8720418b97b2f7ca35320c98574f", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Expedition", [2023, 2024, 2025], "7E0.7E8.221E19",
    "8ebbaf636e3a8720418b97b2f7ca35320c98574f", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Explorer", [2022, 2023, 2024], "7E0.7E8.221E12",
    "a110f0855ea7e6a998ccaeb1518981b794ecc7ff", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Explorer", [2025, 2026], "7E0.7E8.221E19",
    "a110f0855ea7e6a998ccaeb1518981b794ecc7ff", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "F-150", [2022, 2023, 2024, 2025, 2026], "7E0.7E8.221E1A|f=2009-",
    "f54a4ae56947b462c0ae66c1c115966b3240c8ab", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "F-250", [2022, 2023, 2025, 2026], "7E0.7E8.221E1A|f=2017-",
    "412c20c834881dd98e8cd7b765ed38d3c3ef434a", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "F-350", [2023, 2024], "7E0.7E8.221E1C",
    "75daafed9f4cf06c82fcf69a21b3ee66df644125", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Kuga", [2022], "7E0.7E8.221E12",
    "38a335e41b892d6cc2ed0f5e905246db2d48cae9", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Kuga", [2023, 2024], "7E0.7E8.221E19",
    "38a335e41b892d6cc2ed0f5e905246db2d48cae9", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Maverick", [2023, 2024, 2025], "7E0.7E8.221E1A",
    "5c338a5c7d6ce1928f29ae01eaa44f03d8f65d0f", { protocol: 6, ecu: "7E8", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Maverick", [2022, 2023, 2024, 2025, 2026], "7E6.7EE.221E1C|fc=1",
    "5c338a5c7d6ce1928f29ae01eaa44f03d8f65d0f", { protocol: 6, ecu: "7EE", role: "Powertrain" }),
  ...yearsAtAddress("Ford", "Ranger", [2022, 2023, 2024, 2025, 2026], "7E0.7E8.221E1C",
    "063f10e028becbf732d57e11d4248c79b5ec9592", { protocol: 6, ecu: "7E8", role: "Powertrain" })
];
