import { samples as observations } from "./observations.js";

export const profiles = [
  ...observations("Volvo", "V60", "432ca12fffe9313c9af72ead52c43f5133300551", [
    ["7E1.221E3F", [2015]] // transmission fluid temperature
  ])
];
