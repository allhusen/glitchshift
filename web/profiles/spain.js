import { samples as observations } from "./observations.js";

export const profiles = [
  ...observations("Cupra", "Formentor", "f1c7ffc85a0b1451cfee689e6be6b7434b1fc559", [
    ["7E1.7E9.222104", [2021, 2023, 2024]] // transmission fluid temperature
  ]),
  ...observations("Cupra", "Leon", "7bae87ffbfe440c55cb42845e5451ba2e4bc5682", [
    ["7E1.7E9.222104", [2021, 2023]], // transmission fluid temperature
    ["7E1.7E9.22105C", [2024]] // gearbox clutch readings
  ]),
  ...observations("SEAT", "Ateca", "a4944d88c4a5733025e03fc9b77a184ba15383ea", [
    ["7E1.7E9.222104", [2018, 2019, 2021, 2024]], // transmission fluid temperature
    ["7E1.7E9.223841", [2025]] // transmission controller data
  ]),
  ...observations("SEAT", "Ibiza", "043fb69654927bb965d01af67d0d6b9e3a9a819e", [
    ["7E1.7E9.22102B", [2023]] // gearbox clutch readings
  ]),
  {
    make: "SEAT", model: "Leon", years: [2019, 2019], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/SEAT-Leon/blob/1275f45aebbb145f24209e1dd31e6fd57e928035/tests/test_cases/2019/commands/7E1.7E9.22381D.yaml"
  },
  ...observations("SEAT", "Leon", "05357ccf98ef4da256e81c643946e10e7dea3f90", [
    ["7E1.7E9.222104", [2016, 2020, 2021, 2023]], // transmission fluid temperature
    ["7E1.7E9.22102B", [2017, 2018]] // gearbox clutch readings
  ]),
  ...observations("SEAT", "Tarraco", "15799fe7bdbf3283ac3b6699b13f60f6c62d49fb", [
    ["7E1.222104", [2022]], // transmission fluid temperature
    ["7E1.223841", [2021]] // transmission controller data
  ])
];
