// Each entry links to a model-year capture of transmission data at the address.
// The protocol is a filter on the negotiated bus. These records do not establish
// that every trim supports a fault read in the default diagnostic session.
function observations(make, model, years, file, revision, endpoint) {
  const repo = (make + "-" + model).replaceAll(" ", "-");
  return years.map(year => ({
    make, model, years: [year, year], ...endpoint,
    source: `https://github.com/OBDb/${repo}/blob/${revision}/tests/test_cases/${year}/commands/${encodeURIComponent(file)}.yaml`
  }));
}

const automatic = { protocol: 6, ecu: "7E9", variant: "Automatic transmission" };
const honda = { protocol: 7, ecu: "18DAF11D", variant: "Automatic transmission" };
const toyota = { protocol: 6, request: "701", ecu: "709", variant: "Automatic transmission" };
const santaFe = "1c6571782dc4e41e13cb286d7c8394ae6b98ebf3";
const sportage = "97affb24d30eb4223e705ef1038a8dff5d850485";
const identityScan = "https://lanepilot.io/field-notes/zero-modules-is-not-a-clean-car";

export const profiles = [
  ...observations("Acura", "RDX", [2013], "DA1D.1D.222201",
    "21c7b4d194097dd3e372eecd04bbd3e00ae27273", honda),
  ...observations("Genesis", "G70", [2022], "7E1.7E9.2201A0",
    "9d44c8f6bb10630d181cca71f576fc403e05635b", automatic),
  ...observations("Genesis", "G80", [2018, 2021], "7E1.7E9.2201A0",
    "4821677f173fad8deeb15effe5d2150f819b18d2", automatic),
  ...observations("Honda", "Civic", [2008, 2009, 2010, 2011], "DA1D.1D.222201|f=-2014",
    "c3afa90e3b289917940016b4a5d59a6ac51b225e", honda),
  ...observations("Honda", "CR-V", [2007, 2010, 2011], "DA1D.1D.222201",
    "19397777c43932e8fdc2bc2c8e8b87ca59c49dae", honda),
  // Identity responses establish these addresses. Enhanced DTCs were unread in the cited scans.
  { make: "Honda", model: "Odyssey", years: [2015, 2015], ...honda, source: identityScan },
  { make: "Subaru", model: "Impreza", years: [2010, 2010], ...automatic, source: identityScan },
  ...observations("Hyundai", "Santa Fe", [2011, 2013, 2014], "7E1.7E9.21A0|f=-2018", santaFe, automatic),
  ...observations("Hyundai", "Santa Fe", [2019, 2026], "7E1.7E9.2201A0", santaFe, automatic),
  ...observations("Hyundai", "Santa Fe", [2022, 2024], "7E1.7E9.2201A4", santaFe,
    { ...automatic, variant: "Dual-clutch transmission" }),
  ...observations("Kia", "Sportage", [2011, 2012, 2019, 2020], "7E1.7E9.21A0|f=-2021", sportage, automatic),
  ...observations("Kia", "Sportage", [2021, 2024], "7E1.7E9.2201A4", sportage,
    { ...automatic, variant: "Dual-clutch transmission" }),
  ...observations("Kia", "Sportage", [2022, 2023, 2025], "7E1.7E9.2201A0", sportage, automatic),
  ...observations("Lexus", "ES", [2019, 2020, 2024], "701.709.221627",
    "844951dec1a9db71fa4e67c9cee91ae6368deca2", toyota),
  ...observations("Lexus", "RX", [2017, 2020, 2022, 2023], "701.709.221627|f=2016-",
    "699927b8f096974964c717aebc5c58e5042b42d6", toyota),
  ...observations("Mazda", "CX-5", [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
    "7E1.7E9.221E1C", "82c30a1ed132ed45ab751cdb88eefc48658bf4b7", automatic),
  ...observations("Mitsubishi", "Lancer", [2008, 2015, 2016], "7E1.7E9.2106|fc=1",
    "fb8808570beb7b5e77965decd986dd0a999b7c0e", { ...automatic, variant: "Continuously variable transmission" }),
  ...observations("Nissan", "Rogue", [2018], "7E1.7E9.221102|din=C0,dout=81",
    "d7da46515a8110ece1b910e71cc99406269f920d", { ...automatic, variant: "Continuously variable transmission" }),
  ...observations("Toyota", "Camry", [2018, 2019, 2020, 2021, 2022, 2023, 2024],
    "701.709.221627|f=2018-", "f1d7781ed2584111bd9a5af733e3bf1bee8c9aee", toyota),
  ...observations("Toyota", "RAV4", [2020, 2021, 2023, 2024], "701.709.221627",
    "76220484f241217e68f74bfc16da86bed20e195c", toyota)
];
