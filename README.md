# Glitchshift

Glitchshift is an open-source, read-only OBD-II/EOBD scanner for cars and light trucks. Scan for emissions codes, identify the vehicle by VIN, check readiness and Mode 06 results, or record sensor readings around an intermittent fault. **Try a demo** opens a simulated vehicle without a reader.

## Scan from the website

Plug an ELM327-compatible USB reader into the vehicle and computer. While parked with the ignition on, open the site in desktop Chrome or Edge and select **Scan vehicle**. On first use the browser asks which reader to use. Glitchshift detects its speed, reads the vehicle and starts recording supported live data.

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

Glitchshift creates a saved vehicle profile when a scan reads one consistent VIN. Each VIN has its own entry in this site's browser local storage, including its latest scan, warnings and service readings. On reload, the dashboard shows the last saved vehicle. A new scan uses the VIN from the connected car. There is no account or fixed profile count. Capacity depends on the browser's storage quota. Demo scans stay in memory. If a vehicle omits the VIN or its controllers disagree, you can still review and export that scan in the current tab.

To switch cars, connect the reader to the next car and select **Scan vehicle**. A matching VIN brings back that car’s saved details, warnings, service readings and recordings in this browser. To erase a car’s local data, stop recording, open **Vehicle tools & guides → Vehicle details → Delete saved vehicle**, and confirm the VIN. A later scan of that VIN starts a new profile.

### Transmission and powertrain coverage

On classic 11-bit and 29-bit CAN, **Scan vehicle** asks the responding controllers for their names (Mode 09, InfoType 0A). It reads enhanced fault records from controllers that identify themselves as transmission or powertrain modules. This path works offline and across makes. If a controller omits its name, a matching model, year and active protocol can supply a documented address to try. The report links to the reference vehicle. **Powertrain** profiles identify controllers that returned gearbox data, such as transmission-fluid temperature or shaft speed. Some of these are engine controllers. A gearbox reading alone does not establish that the controller exposes dedicated transmission fault memory. Model and year come from the VIN lookup or a saved profile for the same VIN. Engine, gearbox and market variants can differ. Open **Which systems can I scan? → Vehicle profiles** to search by country, make, model or year. Countries identify each make’s origin.

A complete enhanced response includes the controller address, event ID and status. If the controller accepts only emissions requests, the report shows which stored, pending or permanent groups it answered. Missing or incomplete responses are shown separately from a successful read with zero faults. A private-format event keeps its raw ID until a matching definition is available.

Glitchshift also reads confirmed and pending regulated **EV propulsion faults** when a controller identifies SAE J1979-3 on an established classic CAN connection. Coverage is decided from the controller’s protocol and market replies. A vehicle that requires Ethernet diagnostics needs a different interface. The XPeng G6 also has a documented vehicle-control address that Glitchshift can try after identification. Its inverter fault access is unverified. On the 2023 and 2024 Hyundai IONIQ 6, Glitchshift can query a motor controller that has returned motor and inverter data. Fault reads on physical vehicles are still unverified. The coverage browser includes EV notes for Tesla, BYD and Rivian. [SAE J1979-3](https://doi.org/10.4271/J1979-3_202310) · [XPeng G6 measurements](https://github.com/stevelea/xpcardata/blob/72002c601951acdfa884855b965fd317008b2be1/docs/XPENG_G6_PIDs.md)

Some BMW and MINI gearboxes require an adapter that accepts extended ISO-TP addressing and configurable flow control. A reader that declines setup shows the controller as unavailable.

The standard emissions scan also supports legacy OBD-II protocols. Enhanced K-line, CAN FD, DoIP, ABS, airbags and gateway-protected functions are outside this release. Owners can track service intervals manually. [SAE J1979](https://doi.org/10.4271/J1979_201702) · [ISO 14229](https://www.iso.org/standard/87962.html) · [ELM327 adapter addressing](https://www.elmelectronics.com/wp-content/uploads/2016/07/ELM327DSH.pdf)

On vehicles that use Diagnostics over Internet Protocol (DoIP), individual systems may require an Ethernet diagnostic interface. An ordinary website cannot open the raw network sockets for a direct DoIP connection. Supporting that path would require a compatible diagnostic interface with a browser-accessible connection or a local software bridge. A USB ELM327 can still read whichever supported systems the vehicle exposes over classic CAN. Available data depends on the platform, market and controller. Tesla, for example, documents a diagnostic Ethernet adapter for local Toolbox access on certain Model Y builds. [ISO 13400-2](https://www.iso.org/standard/13400-2) · [Tesla Model Y Toolbox connection](https://service.tesla.com/docs/ModelY/ServiceManual/en-au/air/GUID-1255FAF4-AB26-4104-91E0-132F0AAFF872.html)

### Vehicle safety

Scan while parked with a compatible diagnostic adapter. Glitchshift requests diagnostic information and configures the reader. The vehicle-command allowlist excludes fault clearing, programming, actuator control and service resets. Updating an interval in the dashboard changes the local record only. Unplug the reader after use to limit draw on the vehicle’s low-voltage battery. Fault clearing and vehicle service-interval resets are planned for a future release. Hardware testing is pending. [Veepeak adapter guidance](https://veepeak.com/products/obdcheck-ble)

For hardware validation, first connect the adapter to a diagnostic bench simulator. Use an independent bus logger to capture startup, scan, automatic recording, stop, unplug and power loss. Compare the traffic with the intended diagnostic requests and transport acknowledgements. Check the bus load, error counters and when transmissions cease. On a parked, compatible test vehicle, compare fault memory and readiness before and after with an independent reader, then measure whether the vehicle returns to sleep and its usual standby current. Record the adapter model and firmware, vehicle platform and protocol with each result.

## Live recording

**Scan vehicle** saves the report and any freeze-frame readings, then starts recording supported live data. Keep the tab open and the computer awake. Select **Stop recording** or disconnect the adapter to end the session. Samples are saved as they arrive in this browser. Recording uses local storage and power and has no subscription or AI fees.

The app samples supported engine speed, vehicle speed, coolant, engine load, throttle and bank 1 fuel trims. It targets one sample cycle per second and checks stored and pending emissions codes roughly every five seconds. Manufacturer-specific transmission codes are read during the scan. Timing depends on the reader and vehicle.

A fault marked **At first check** was already present in the first successful reply. **First observed** marks a later observation. If a dash warning returns, a passenger can select **Mark a warning** to timestamp it alongside the sensor readings. Jump to a marker, scrub the timeline, or export the recording as JSON. History stays in the browser. Exports for identified vehicles can contain the VIN.

## Fault research

The offline library explains 14 common standardized codes, including P0301 (a misfire on cylinder 1). The scanner also displays codes outside the library. Those show **Definition unavailable** alongside the code and status. Manufacturer-specific definitions require service information for the vehicle and reporting module. Reading that module may also require a manufacturer-specific scan.

Choose **Search Google** on a fault card to look up the full code, vehicle and reporting system. **Copy for Gemini** prepares a question with the code status and any matching freeze-frame readings. Open Gemini and paste the question to send it. The static site handles these actions without a server key, account setup in Glitchshift or local AI installation.

## Web hosting

Serve the contents of `web/` from the root of a static HTTPS site for USB and Bluetooth LE scanning. There is no build step. Allow `https://vpic.nhtsa.dot.gov` in `connect-src` for VIN lookup. Device access requires a browser that implements the relevant API. [Web Serial](https://developer.chrome.com/docs/capabilities/serial) · [Web Bluetooth](https://developer.chrome.com/docs/capabilities/bluetooth)

For Cloudflare Pages, connect the GitHub repository, select production branch `main` and framework preset **None**, use `exit 0` for the build command, and set the output directory to `web`. The root directory is the repository root. Pushes to `main` deploy the static dashboard to the project’s HTTPS address. [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/)

Wi-Fi readers using raw TCP still need the local Node server on the reader’s network. The included server binds to loopback.

## Verification

```sh
npm test
```

The automated suite routes each catalog model year to a simulated controller and checks how Glitchshift handles valid faults, incomplete responses and conflicting controller identities. A successful hardware read requires the real vehicle to return a valid fault list. To validate a vehicle in the field, compare the reporting controller, full codes and statuses with a trusted diagnostic tool on the same vehicle before clearing anything.

## Coverage sources and reuse

The [vehicle profile audit](docs/vehicle-profile-audit.md) lists the sources, their reuse terms and the evidence behind the model-year ranges. Each vehicle profile links to its evidence. A model-year capture can establish that a controller returned gearbox data at an address. A manufacturer diagram can identify the controller directly. An adapter vendor may instead document a range of model years for a particular market or powertrain. Keep those distinctions when adding profiles. Record the vehicle, model year or documented range, protocol, controller address, and a source that supports them. For community captures, link the exact revision and check the returned address, service and parameter against the record.

Glitchshift software uses the MIT license. The transmission and EV motor records adapted from OBDb contributors use CC BY-SA 4.0. Glitchshift selected measurements relevant to the powertrain, grouped years and added routing and coverage labels. [Project license](LICENSE) · [OBDb attribution guidance](https://github.com/OBDb#attributing-the-obdb-in-your-app) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

Use original explanations and link to manufacturer service information, diagnostic tool documentation and field reports. For third-party code, data compilations, text or artwork, establish permission to redistribute the material and preserve the applicable notices before including it. Search results serve as evidence for locally generated research summaries. Readers can open the cited publications for the originals.
