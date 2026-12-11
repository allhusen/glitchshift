# Glitchshift

Glitchshift is an open-source, read-only OBD-II/EOBD scanner for cars and light trucks. Scan for emissions codes, identify the vehicle by VIN, check readiness and Mode 06 results, or record sensor readings around an intermittent fault. **Try a demo** opens a simulated vehicle without a reader.

## Run locally

Use Node.js 22 or later. The app uses Node and browser built-ins.

```sh
npm start
```

Open [the local dashboard](http://127.0.0.1:8765/) in desktop Chrome. Connect an ELM327-compatible diagnostic adapter, park the vehicle, turn on the ignition and choose **Scan vehicle**.

| Reader | Connection |
| --- | --- |
| USB serial | Use desktop Chrome or Edge. On first use, choose the serial port when prompted. Glitchshift detects the adapter speed. A USB-C adapter or cable must carry data. |
| Bluetooth LE | Select **Bluetooth LE** and choose a compatible Veepeak OBDCheck BLE in the browser picker. The reader uses service FFF0 with FFF1 notifications and FFF2 writes. |
| Wi-Fi | For a Veepeak VP01, join the adapter network on the machine running the local server. The server connects to the reader at its standard TCP endpoint. |

## What a scan returns

- Stored, pending and permanent emissions codes where supported. On classic CAN, available freeze-frame readings are attached to the fault that triggered them.
- Model year, make and model from the VIN when available. The first lookup sends a partial VIN to NHTSA, omitting the check digit and production sequence. The decoded result is cached locally. After an offline scan, **Retry VIN lookup** can identify the saved scan once internet access returns. [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/)
- Readiness status, the commanded check-engine light, and the latest Mode 06 test values and limits. Results outside the controller's limits appear first. The readings can help diagnose an emissions issue. Official inspections may require additional tests.
- A timestamped command transcript in **Raw scan data**. Exported reports can contain the full VIN.

Vehicle support depends on the adapter, protocol and standard services exposed by the vehicle. Glitchshift supports classic CAN and legacy OBD-II protocols. Manufacturer-specific control modules, CAN FD, DoIP, ECU writes, fault clearing and electronic service resets are outside this release. Owners can track service intervals manually.

## Live recording

Choose **Start recording** before a symptom occurs. The app samples supported engine speed, vehicle speed, coolant, engine load, throttle and bank 1 fuel trims. It targets one sample cycle per second and checks stored and pending codes roughly every five seconds. Timing depends on the reader and vehicle.

A fault marked **At first check** was already present in the first successful reply. **First observed** marks a later observation. A passenger can select **Mark a warning** to add a dashboard event. Jump to a marker, scrub the timeline, or export the recording as JSON. History stays in the browser. Exports for identified vehicles can contain the VIN.

## Fault research

The offline library explains 14 common standardized codes, including P0301 (a misfire on cylinder 1). The scanner also displays codes outside the library. Those show **Definition unavailable** alongside the code and status. Manufacturer-specific definitions require service information for the vehicle and reporting module. Reading that module may also require a manufacturer-specific scan.

For optional AI research, run [Ollama](https://ollama.com/download) on the same computer and install the default model.

```sh
ollama pull qwen2.5:7b
```

Choose **Research with AI** on a code. Set `GLITCHSHIFT_MODEL` to use another local model. To include online references, supply `OLLAMA_API_KEY` in the server environment and enable online sources in **AI settings**. Queries use the selected code, vehicle details and pricing area. Estimates depend on available sources for that repair and market.

## Web hosting

Serve the contents of `web/` from the root of a static HTTPS site for USB and Bluetooth LE scanning. There is no build step. Allow `https://vpic.nhtsa.dot.gov` in `connect-src` for VIN lookup. Device access requires a browser that implements the relevant API. [Web Serial](https://developer.chrome.com/docs/capabilities/serial) · [Web Bluetooth](https://developer.chrome.com/docs/capabilities/bluetooth)

Wi-Fi readers using raw TCP need the local Node server on the reader’s network. A public site offering AI research needs a separate backend for its model and credentials. The included server binds to loopback.

## Verification

```sh
npm test
```

Tests use simulated readers and provider responses. Vehicle and adapter behavior can vary. Glitchshift is released under the MIT license.
