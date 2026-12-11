const notes = {
  P0730: ["Unexpected transmission gear ratio", "The measured ratio differs from the expected ratio. Check for related codes and consult the service procedure for this transmission."],
  P0706: ["Transmission range sensor signal out of range", "Compare the reported gear with the selector position. Inspect the adjustment and wiring."],
  P0171: ["Lean mixture on bank 1", "Inspect for intake leaks and verify fuel delivery and air-meter readings."],
  P0299: ["Boost pressure below target", "Compare requested and measured boost. Inspect charge hoses and boost control."],
  P0420: ["Catalyst efficiency below threshold on bank 1", "Check for exhaust leaks and review oxygen sensor readings."]
};

export function reference(code) {
  let note = notes[code];
  if (/^P030[0-8]$/.test(code)) {
    const cylinder = Number(code[4]);
    note = [cylinder ? "Misfire detected on cylinder " + cylinder : "Random or multiple-cylinder misfire",
      "Check the affected cylinders for ignition, fueling and compression problems."];
  }
  if (!note) return null;
  return { title: note[0], detail: note[1], publisher: "OBD-Codes", url: "https://www.obd-codes.com/" + code.toLowerCase() };
}
