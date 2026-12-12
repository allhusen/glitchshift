import { reference } from "./references.js";

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function link(title, url) {
  const a = element("a", title);
  a.href = url;
  a.target = "_blank";
  a.rel = "noreferrer";
  return a;
}

function researchForm(fault, profile, online) {
  const form = element("form", "", "inline-research");
  const submit = element("button", "Research with AI", "research-button");
  submit.setAttribute("aria-label", "Research " + fault.code + " with AI");
  const status = element("p", "", "small research-status");
  status.setAttribute("role", "status");
  const output = element("div", "", "research-result");
  form.append(submit, status, output);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const vehicle = { ...profile, ...Object.fromEntries(new FormData(form)) };
    const labels = { year: "Year", make: "Make", model: "Model and trim", country: "Country code" };
    const missing = Object.keys(labels).filter(key => !vehicle[key]?.trim());
    if (missing.length) {
      let fields = form.querySelector("fieldset");
      if (!fields) {
        fields = element("fieldset", "", "fields");
        fields.append(element("legend", "Vehicle details for this lookup"));
        for (const key of missing) {
          const label = element("label", labels[key]);
          const input = element("input");
          input.name = key;
          input.required = true;
          input.maxLength = key === "country" ? 2 : key === "year" ? 4 : 80;
          if (key === "country") { input.pattern = "[A-Za-z]{2}"; input.placeholder = "e.g. US"; }
          if (key === "year") { input.pattern = "[0-9]{4}"; input.inputMode = "numeric"; }
          label.append(input);
          fields.append(label);
        }
        form.prepend(fields);
      }
      form.elements[missing[0]].focus();
      return;
    }
    vehicle.country = vehicle.country.trim().toUpperCase();
    submit.disabled = true;
    status.textContent = online.checked ? "Researching online sources…" : "Researching local sources…";
    output.replaceChildren();
    try {
      const response = await fetch("/api/research", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: fault.code, status: fault.statuses[0], event: fault.event, frame: fault.frame, vehicle, web: online.checked })
      });
      const data = await response.json();
      if (!form.isConnected) return;
      if (!response.ok) throw Error(data.error || "Research failed. Try again.");
      const headings = { meaning: "Meaning", checks: "What to check", repairs: "Possible repairs", costs: "Estimated cost" };
      for (const [key, title] of Object.entries(headings)) {
        const claims = data.analysis[key];
        if (!claims.length) continue;
        output.append(element("h4", title));
        for (const claim of claims) {
          const source = data.sources[claim.source - 1];
          const line = element("p", claim.text + " ");
          line.append(link(source.title + " ↗", source.url));
          output.append(line);
        }
      }
      status.textContent = output.childElementCount ? "AI findings" : "No matching findings in the available sources.";
    } catch (error) {
      status.textContent = error.message;
    } finally { submit.disabled = false; }
  });
  return form;
}

export function faultLookup(fault, profile, system) {
  const vehicle = [profile.year, profile.make, profile.model, profile.engine]
    .filter(value => value && !/[A-HJ-NPR-Z0-9]{17}/i.test(value)).join(" ");
  const code = fault.fullCode || fault.code;
  const query = new URL("https://www.google.com/search");
  query.searchParams.set("q", [vehicle, system, code, "fault code"].filter(Boolean).join(" "));
  const frame = fault.frame || {};
  const readings = [[frame.rpm, "rpm"], [frame.speedKmh, "km/h"], [frame.coolantC, "°C coolant"]]
    .filter(([value]) => Number.isFinite(value)).map(([value, unit]) => value + " " + unit);
  const prompt = [
    "Help me understand a vehicle diagnostic fault I scanned.",
    vehicle && "Vehicle: " + vehicle,
    "Code: " + code,
    system && "System: " + system,
    fault.ecu && "Reporting controller: " + fault.ecu,
    fault.statuses.length && "Status: " + fault.statuses.join(", "),
    readings.length && "Freeze-frame readings: " + readings.join(", "),
    "Explain what the vehicle actually reported, plausible causes and the next check that would distinguish them. Cite sources that match this vehicle and code. Give a repair estimate only if the repair and market are supported. Say what is unknown."
  ].filter(Boolean).join("\n");
  return { url: query.href, prompt };
}

function lookupActions(fault, profile, system) {
  const lookup = faultLookup(fault, profile, system);
  const box = element("div", "", "fault-lookup");
  const copy = element("button", "Copy for Gemini", "action-link");
  copy.type = "button";
  const feedback = element("div", "", "small");
  feedback.setAttribute("role", "status");
  box.append(link("Search Google ↗", lookup.url), copy, feedback);
  copy.addEventListener("click", async () => {
    feedback.replaceChildren();
    copy.disabled = true;
    try {
      await navigator.clipboard.writeText(lookup.prompt);
      feedback.append("Copied. ");
    } catch {
      const field = element("textarea");
      field.readOnly = true;
      field.value = lookup.prompt;
      field.setAttribute("aria-label", "Fault details to copy");
      feedback.append("Copy these details. ", field);
      field.focus();
      field.select();
    } finally { copy.disabled = false; }
    feedback.append(link("Open Gemini ↗", "https://gemini.google.com/app"), " and paste.");
  });
  return box;
}

export function faultCard(fault, profile, online) {
  const card = element("article", "", "alert fault-card");
  const ref = fault.event && fault.event.format !== 0 ? null : reference(fault.code);
  const system = fault.role;
  const title = element("h3", ref?.title || (system && system !== "Profiled controller" ? system + " fault reported" : "Fault code reported"));
  const code = element("span", fault.fullCode || fault.code, "code-tag");
  const header = element("div", "", "fault-meta");
  header.append(code, element("span", [fault.role, fault.ecu && "ECU " + fault.ecu, ...fault.statuses.slice(0, 2)].filter(Boolean).join(" · "), "origin"));
  const next = element("p", "", "next-step");
  next.append(element("strong", "Next step"), document.createTextNode(ref?.detail ||
    "Definition unavailable. Ask a workshop to look up the full code for this vehicle and control unit."));
  card.append(title, header, next);
  if (fault.statuses.includes("Permanent")) card.append(element("p", "A permanent code may remain while the car verifies a repair.", "small"));

  const details = element("details", "", "evidence");
  details.append(element("summary", "Sources & scan data"));
  if (ref) details.append(link(ref.publisher + " reference ↗", ref.url));
  if (ref?.scope) details.append(element("p", ref.scope));
  if (fault.event) {
    details.append(element("p", "Controller event 0x" + fault.event.raw + " · " + fault.statuses.join(" · ")));
    if (fault.emissionsStatuses) details.append(element("p", "Emissions scan · " + fault.emissionsStatuses.join(" · ")));
  }
  if (fault.frame) {
    const { rpm, speedKmh, coolantC } = fault.frame;
    const readings = [rpm != null && rpm + " rpm", speedKmh != null && speedKmh + " km/h",
      coolantC != null && coolantC + " °C coolant"].filter(Boolean);
    if (readings.length) card.append(element("p", "When this code was stored · " + readings.join(" · "), "small"));
  }
  card.append(lookupActions(fault, profile, system));
  if (online?.dataset.research === "available") card.append(researchForm(fault, profile, online));
  if (details.childElementCount > 1) card.append(details);
  return card;
}
