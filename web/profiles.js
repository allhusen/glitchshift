import { profiles as china } from "./profiles/china.js";
import { profiles as czechia } from "./profiles/czechia.js";
import { profiles as france } from "./profiles/france.js";
import { profiles as germany } from "./profiles/germany.js";
import { profiles as italy } from "./profiles/italy.js";
import { profiles as japan } from "./profiles/japan.js";
import { profiles as southKorea } from "./profiles/south-korea.js";
import { profiles as spain } from "./profiles/spain.js";
import { profiles as sweden } from "./profiles/sweden.js";
import { profiles as unitedKingdom } from "./profiles/united-kingdom.js";
import { profiles as unitedStates } from "./profiles/united-states.js";

const catalogs = [
  ["China", china],
  ["Czechia", czechia],
  ["France", france],
  ["Germany", germany],
  ["Italy", italy],
  ["Japan", japan],
  ["South Korea", southKorea],
  ["Spain", spain],
  ["Sweden", sweden],
  ["United Kingdom", unitedKingdom],
  ["United States", unitedStates]
];

export const transmissionProfiles = catalogs.flatMap(([makeCountry, profiles]) =>
  profiles.map(profile => ({ ...profile, makeCountry })));
