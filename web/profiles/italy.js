import { samples as observations } from "./observations.js";

export const profiles = [
  {
    make: "Alfa Romeo", model: "Giulia", years: [2018, 2018], protocol: 6, ecu: "7E9",
    source: "https://github.com/OBDb/Alfa-Romeo-Giulia/blob/b9137195dc63fc03fa70d2f707c37fb34003af0b/tests/test_cases/2018/commands/7E1.7E9.2204FE.yaml"
  },
  {
    make: "Fiat", model: "500X", years: [2022, 2022], protocol: 7, ecu: "18DAF118",
    source: "https://github.com/OBDb/Fiat-500X/blob/e7ecf9a51cbc313e53f9f6aa5b67b9ffd5a36b75/tests/test_cases/2022/commands/DA18.221D12.yaml"
  },
  ...observations("Maserati", "Ghibli", "e5f31cf1da49566b3641422edb81adaa10d1ee6c", [
    ["7E1.7E9.2204FE", [2018]] // transmission fluid temperature
  ])
];
