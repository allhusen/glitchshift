import { yearsAtAddress as observations } from "./observations.js";

const automatic = { protocol: 6, ecu: "7E9", variant: "Automatic transmission" };
const santaFe = "1c6571782dc4e41e13cb286d7c8394ae6b98ebf3";
const sportage = "97affb24d30eb4223e705ef1038a8dff5d850485";
const carnivalRef = "da7efc61a6f71c0f0dc3603f381552dac0416c4d";
const elantraRef = "5b71fecfc6408cd4f93d25d7eb9320dc685b9ec9";
const forteRef = "fd4c9f7e4f4ff722073e3863721f6b17fb7a129e";
const optimaRef = "e51386a7ae2db37bbc3ba81f42392a028355bf19";
const seltosRef = "293a29f80823453bb610736f2bb90826a3bb6407";
const sonataRef = "69ccb4acc46d3cd890a4ac8ea295bd13a79578b8";
const sorentoRef = "73982f09d6b05d7bf852a36d88d025ce7a71b9b2";
const tucsonRef = "b04b494b7d9ec7eaee5b4ca5ebc441524700d57d";

export const profiles = [
  ...observations("Genesis", "G70", [2022], "7E1.7E9.2201A0",
    "9d44c8f6bb10630d181cca71f576fc403e05635b", automatic),
  ...observations("Genesis", "G80", [2018, 2021], "7E1.7E9.2201A0",
    "4821677f173fad8deeb15effe5d2150f819b18d2", automatic),
  ...observations("Hyundai", "Elantra", [2017, 2021, 2023, 2024, 2025, 2026], "7E1.7E9.2201A0",
    elantraRef, automatic),
  ...observations("Hyundai", "Elantra", [2016], "7E1.7E9.21A0|f=-2020",
    elantraRef, automatic),
  ...observations("Hyundai", "Elantra", [2022], "7E1.7E9.2201A4|f=-2024",
    elantraRef, automatic),
  ...observations("Hyundai", "Kona", [2022, 2024, 2025, 2026], "7E1.7E9.2201A0",
    "6ed475a277ecf18ebceefa43755664e2f061d094", automatic),
  ...observations("Hyundai", "Sonata", [2015, 2021, 2022, 2025, 2026], "7E1.7E9.2201A0",
    sonataRef, automatic),
  ...observations("Hyundai", "Sonata", [2010], "7E1.7E9.21A0|f=-2010",
    sonataRef, automatic),
  ...observations("Hyundai", "Sonata", [2013, 2014, 2016, 2019], "7E1.7E9.21A0|f=2011-2023",
    sonataRef, automatic),
  ...observations("Hyundai", "Sonata", [2023, 2024], "7E1.7E9.2201A4|f=2018-;-2014",
    sonataRef, automatic),
  ...observations("Hyundai", "Tucson", [2022, 2023, 2024, 2025, 2026], "7E1.7E9.2201A0",
    tucsonRef, automatic),
  ...observations("Hyundai", "Tucson", [2014], "7E1.7E9.21A0",
    tucsonRef, automatic),
  ...observations("Hyundai", "Tucson", [2018], "7E1.7E9.2201A4|f=-2021",
    tucsonRef, automatic),
  ...observations("Hyundai", "Santa Fe", [2011, 2013, 2014], "7E1.7E9.21A0|f=-2018", santaFe, automatic),
  ...observations("Hyundai", "Santa Fe", [2019, 2026], "7E1.7E9.2201A0", santaFe, automatic),
  ...observations("Hyundai", "Santa Fe", [2022, 2024], "7E1.7E9.2201A4", santaFe,
    { ...automatic, variant: "Dual-clutch transmission" }),
  ...observations("Kia", "Carnival", [2020, 2026], "7E1.7E9.2201A0",
    carnivalRef, automatic),
  ...observations("Kia", "Carnival", [2009, 2016, 2018], "7E1.7E9.21A0",
    carnivalRef, automatic),
  ...observations("Kia", "Forte", [2019, 2020, 2023, 2024], "7E1.7E9.2201A0",
    forteRef, automatic),
  ...observations("Kia", "Forte", [2013, 2014, 2016], "7E1.7E9.21A0|f=-2018",
    forteRef, automatic),
  ...observations("Kia", "Forte", [2021, 2022], "7E1.7E9.2201A4|f=2018-;-2012",
    forteRef, automatic),
  ...observations("Kia", "Optima", [2018, 2019, 2020], "7E1.7E9.2201A0",
    optimaRef, automatic),
  ...observations("Kia", "Optima", [2012, 2013], "7E1.7E9.21A0",
    optimaRef, automatic),
  ...observations("Kia", "Seltos", [2020, 2025], "7E1.7E9.2201A0",
    seltosRef, automatic),
  ...observations("Kia", "Seltos", [2021, 2024], "7E1.7E9.2201A4",
    seltosRef, automatic),
  ...observations("Kia", "Sorento", [2016, 2024, 2025, 2026], "7E1.7E9.2201A0|f=2014-;-2009",
    sorentoRef, automatic),
  ...observations("Kia", "Sorento", [2011, 2013, 2014, 2017], "7E1.7E9.21A0|f=-2020",
    sorentoRef, automatic),
  ...observations("Kia", "Sorento", [2022, 2023], "7E1.7E9.2201A4|f=2021-;-2009",
    sorentoRef, automatic),
  ...observations("Kia", "Soul", [2010, 2011, 2015, 2016], "7E1.7E9.21A0|f=2023-;-2018",
    "003b01a338fb29cfc176f361260a0ebeba480d2d", automatic),
  ...observations("Kia", "Sportage", [2011, 2012, 2019, 2020], "7E1.7E9.21A0|f=-2021", sportage, automatic),
  ...observations("Kia", "Sportage", [2021, 2024], "7E1.7E9.2201A4", sportage,
    { ...automatic, variant: "Dual-clutch transmission" }),
  ...observations("Kia", "Sportage", [2022, 2023, 2025], "7E1.7E9.2201A0", sportage, automatic)
];
