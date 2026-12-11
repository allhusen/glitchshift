// OBDb observations identify a candidate address for one model year.
export function observation(make, model, year, revision, file, address) {
  const repo = (make + "-" + model).normalize("NFD").replace(/\p{M}/gu, "").replaceAll(" ", "-");
  return { make, model, years: [year, year], ...address,
    source: `https://github.com/OBDb/${repo}/blob/${revision}/tests/test_cases/${year}/commands/${encodeURIComponent(file)}.yaml` };
}

export const physical = { protocol: 6, ecu: "7E9" };
export const gearboxCustom = { protocol: 6, request: "6A9", ecu: "689" };
export const gearboxExtended = { protocol: 6, request: "6F1", ecu: "618", txAddress: "18", rxAddress: "F1" };

export function samples(make, model, revision, commands, address = physical) {
  return commands.flatMap(([file, years]) => years.map(year => observation(make, model, year, revision, file, address)));
}

export function yearsAtAddress(make, model, years, file, revision, address) {
  return years.map(year => observation(make, model, year, revision, file, address));
}
