import { profiles as additionalMarkets } from "./profiles/additional-markets.js";
import { profiles as northAmerica } from "./profiles/north-america.js";
import { profiles as japanKorea } from "./profiles/japan-korea.js";
import { profiles as europe } from "./profiles/europe.js";

export const transmissionProfiles = [...northAmerica, ...japanKorea, ...europe, ...additionalMarkets];
