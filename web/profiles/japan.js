import { yearsAtAddress as observations } from "./observations.js";

const automatic = { protocol: 6, ecu: "7E9", variant: "Automatic transmission" };
const cvt = { ...automatic, variant: "Continuously variable transmission" };
const honda = { protocol: 7, ecu: "18DAF11D", variant: "Automatic transmission" };
const toyota = { protocol: 6, request: "701", ecu: "709", variant: "Automatic transmission" };
const isRef = "777e445ed619524108e270488fcb82d78db9938f";
// These reports identify the controller address. Their enhanced fault reads were incomplete.
const identityScan = "https://lanepilot.io/field-notes/zero-modules-is-not-a-clean-car";

export const profiles = [
  ...observations("Acura", "RDX", [2013], "DA1D.1D.222201",
    "21c7b4d194097dd3e372eecd04bbd3e00ae27273", honda),
  ...observations("Honda", "Fit", [2013], "DA1D.1D.222201",
    "e3a4618fd91ad67db7df1cda109ad308872f61c9", honda),
  ...observations("Honda", "Pilot", [2009, 2013], "DA1D.1D.222201",
    "26135b68b19256bf0b7d1871a1f802e236bb6f72", honda),
  ...observations("Honda", "Civic", [2008, 2009, 2010, 2011], "DA1D.1D.222201|f=-2014",
    "c3afa90e3b289917940016b4a5d59a6ac51b225e", honda),
  ...observations("Honda", "CR-V", [2007, 2010, 2011], "DA1D.1D.222201",
    "19397777c43932e8fdc2bc2c8e8b87ca59c49dae", honda),
  { make: "Honda", model: "Odyssey", years: [2015, 2015], ...honda, source: identityScan },
  { make: "Subaru", model: "Impreza", years: [2010, 2010], ...automatic, source: identityScan },
  ...observations("Lexus", "GX", [2024], "701.709.221627",
    "3efe790ca89cec58b8aa89cd7a2f38ffaff42dff", toyota),
  ...observations("Lexus", "IS", [2021, 2022], "701.709.221627|f=2021-",
    isRef, toyota),
  ...observations("Lexus", "IS", [2017], "701.709.221620",
    isRef, toyota),
  ...observations("Lexus", "ES", [2019, 2020, 2024], "701.709.221627",
    "844951dec1a9db71fa4e67c9cee91ae6368deca2", toyota),
  ...observations("Lexus", "RX", [2017, 2020, 2022, 2023], "701.709.221627|f=2016-",
    "699927b8f096974964c717aebc5c58e5042b42d6", toyota),
  ...observations("Mazda", "CX-30", [2021, 2022, 2023, 2024, 2025, 2026], "7E1.7E9.221E1C",
    "247480964535a6cad1d0f0ab267f632a70ce4d6b", automatic),
  ...observations("Mazda", "CX-50", [2023, 2024, 2025, 2026], "7E1.7E9.221E1C",
    "e497e5defdeae5cb08ce79080b53e5bc5fb79b22", automatic),
  ...observations("Mazda", "CX-9", [2016, 2017, 2021, 2022, 2023], "7E1.7E9.221E1C",
    "be1e3ca605c11e9885a64387c4983c9b1c37c16e", automatic),
  ...observations("Mazda", "CX-5", [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
    "7E1.7E9.221E1C", "82c30a1ed132ed45ab751cdb88eefc48658bf4b7", automatic),
  ...observations("Mitsubishi", "Lancer", [2008, 2015, 2016], "7E1.7E9.2106|fc=1",
    "fb8808570beb7b5e77965decd986dd0a999b7c0e", cvt),
  ...observations("Nissan", "Murano", [2019, 2020], "7E1.7E9.221102|din=C0,dout=81",
    "cbae839e30f4bce2918fece11aadc804f6df6505", cvt),
  ...observations("Nissan", "Rogue", [2018], "7E1.7E9.221102|din=C0,dout=81",
    "d7da46515a8110ece1b910e71cc99406269f920d", cvt),
  ...observations("Toyota", "Corolla", [2020, 2021, 2022, 2024], "701.709.221627|f=2019-",
    "6cb044df1607e808e481e6e838fab47a670eb431", toyota),
  ...observations("Toyota", "Highlander", [2018, 2019, 2020, 2022, 2025], "701.709.221627",
    "53b2daf771eef55d611d6302e81bd5c3385ba3fa", toyota),
  ...observations("Toyota", "Sienna", [2017, 2018, 2019, 2020], "701.709.221627",
    "3651fe90a89bcfbdf3c33bc9021efd9d583a8543", toyota),
  ...observations("Toyota", "Tacoma", [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], "701.709.221627|f=2013-",
    "2d14ec48be32e162a114b0f5ca4e94d2bb2b07cd", toyota),
  ...observations("Toyota", "Tundra", [2022, 2023, 2024, 2025, 2026], "701.709.221627",
    "4b27abde78b4a306403e3153993b6577672b6583", toyota),
  ...observations("Toyota", "Camry", [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    "701.709.221627|f=2018-", "f1d7781ed2584111bd9a5af733e3bf1bee8c9aee", toyota),
  ...observations("Toyota", "RAV4", [2020, 2021, 2023, 2024], "701.709.221627",
    "76220484f241217e68f74bfc16da86bed20e195c", toyota)
];
