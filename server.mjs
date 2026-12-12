import http from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { localModel, research, validateInput } from "./research.mjs";
import { scanWifi, WifiUnavailable } from "./wifi.mjs";
import { once } from "node:events";
import { recordLive } from "./web/live.js";
import { isVin, validVehicle } from "./web/vin.js";

const files = new Map([["/", ["index.html", "text/html"]], ["/app.js", ["app.js", "text/javascript"]],
  ["/obd.js", ["obd.js", "text/javascript"]], ["/references.js", ["references.js", "text/javascript"]],
  ["/connect.js", ["connect.js", "text/javascript"]], ["/bluetooth.js", ["bluetooth.js", "text/javascript"]], ["/garage.js", ["garage.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]], ["/fault-card.js", ["fault-card.js", "text/javascript"]]]);
for (const name of ["frames", "mode06", "live", "recordings", "recorder-view", "vin", "controllers", "profiles", "ev-coverage", "zev"]) {
  files.set("/" + name + ".js", [name + ".js", "text/javascript"]);
}
for (const name of ["china", "czechia", "france", "germany", "italy", "japan", "south-korea", "spain", "sweden", "united-kingdom", "united-states", "observations"]) {
  files.set("/profiles/" + name + ".js", ["profiles/" + name + ".js", "text/javascript"]);
}
export function createServer(wifiReader = scanWifi) {
  let wifiBusy = false;
  return http.createServer(async (req, res) => {
    const send = (status, type, data) => {
      res.writeHead(status, { "Content-Type": type.startsWith("image/") ? type : type + "; charset=utf-8", "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self' https://vpic.nhtsa.dot.gov; frame-ancestors 'none'; base-uri 'none'; object-src 'none'" });
      res.end(data);
    };
    const json = (status, obj) => send(status, "application/json", JSON.stringify(obj));
    const allowed = ["127.0.0.1", "localhost"].map(h => h + ":" + req.socket.localPort);
    if (!allowed.includes(req.headers.host)) return json(403, { error: "Use the local Glitchshift ODB address." });
    try {
      if (req.method === "GET" && files.has(req.url)) {
        const [file, type] = files.get(req.url);
        return send(200, type, await readFile(new URL("./web/" + file, import.meta.url)));
      }
      if (req.method === "GET" && req.url === "/api/config") return json(200, {
        wifiBridge: true,
        localResearch: Boolean(process.env.GLITCHSHIFT_MODEL || process.env.OLLAMA_API_KEY),
        webSearch: Boolean(process.env.OLLAMA_API_KEY), model: localModel(process.env)
      });
      if (req.method !== "POST" || !["/api/research", "/api/wifi-scan", "/api/wifi-record"].includes(req.url)) return json(404, { error: "Unknown route" });
      if (req.headers.origin !== "http://" + req.headers.host ||
          req.headers["content-type"]?.split(";")[0] !== "application/json") return json(403, { error: "Use the local research page." });
      let size = 0, body = "";
      req.setEncoding("utf8");
      for await (const part of req) {
        size += Buffer.byteLength(part);
        if (size > 4096) return json(413, { error: "Vehicle profile is too long." });
        body += part;
      }
      if (req.url === "/api/wifi-scan" || req.url === "/api/wifi-record") {
        let profile;
        try {
          const values = JSON.parse(body);
          if (!values || typeof values !== "object" || Array.isArray(values)) throw Error();
          profile = Object.fromEntries(["year", "make", "model"].map(key => {
            const value = values[key] ?? "";
            if (typeof value !== "string" || value.length > 80) throw Error();
            return [key, value.trim()];
          }));
          if (isVin(values.knownVin)) {
            profile.knownVin = values.knownVin;
            if (validVehicle(values.knownVehicle)) {
              const { year, make, model, transmission } = values.knownVehicle;
              profile.knownVehicle = { year, make, model, series: typeof values.knownVehicle.series === "string" ? values.knownVehicle.series.slice(0, 160) : "", transmission: typeof transmission === "string" ? transmission : "" };
            }
          }
        } catch { return json(400, { error: "Invalid vehicle details." }); }
        if (wifiBusy) return json(409, { error: "A Wi-Fi scan is already running." });
        wifiBusy = true;
        const controller = new AbortController();
        const stop = () => controller.abort();
        res.once("close", stop);
        try {
          if (req.url === "/api/wifi-scan") return json(200, await wifiReader(undefined, profile));
          await wifiReader(undefined, profile, async link => {
            res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
            res.flushHeaders();
            await recordLive(link, { signal: controller.signal, async onSample(sample) {
              if (!res.write(JSON.stringify({ sample }) + "\n")) await once(res, "drain", { signal: controller.signal });
            } });
          }, controller.signal);
          if (!res.destroyed) res.end(JSON.stringify({ done: true }) + "\n");
          return;
        }
        catch (error) {
          if (res.destroyed) return;
          if (res.headersSent) return res.end(JSON.stringify({ error: error.message }) + "\n");
          if (error instanceof WifiUnavailable) return json(404, { code: "adapter_absent", error: error.message });
          return json(502, { error: error.message, raw: error.raw });
        }
        finally { res.removeListener("close", stop); wifiBusy = false; }
      }
      let input;
      try { input = validateInput(JSON.parse(body)); }
      catch (error) { return json(400, { error: error.message }); }
      try { return json(200, await research(input)); }
      catch (error) { return json(502, { error: error.message }); }
    } catch { return json(500, { error: "Local server could not complete the request." }); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createServer();
  server.on("error", e => { console.error("Could not start Glitchshift ODB:", e.message); process.exitCode = 1; });
  server.listen(Number(process.env.PORT || 8765), "127.0.0.1", () =>
    console.log("Glitchshift ODB is ready at http://127.0.0.1:" + server.address().port));
}
