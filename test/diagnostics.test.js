import test from "node:test";
import assert from "node:assert/strict";
import { decodeGroup, demoLink, scan, SerialLink } from "../web/obd.js";
import { validateInput, research } from "../research.mjs";

test("demo runs the full scan and associates the freeze frame with its triggering ECU and code", async () => {
  const report = await scan(demoLink);
  assert.deepEqual(report.results.map(g => g.codes.map(c => c.code)), [["P0301", "P0730"], ["P0300"], []]);
  assert.deepEqual(report.frames, [{ ecu: "7E8", code: "P0301", rpm: 800, speedKmh: 0, coolantC: 75 }]);
});

test("two ECUs can interleave ISO-TP messages and use different code families", () => {
  const raw = "7E8 10 0A 43 04 03 01 40 01\r7E9 04 43 01 C1 23\r7E8 21 80 12 C0 01 00 00 00";
  const codes = decodeGroup(raw, "03", 6).codes;
  assert.deepEqual(codes.map(c => c.code), ["U0123", "P0301", "C0001", "B0012", "U0001"]);
  assert.equal(codes[0].ecu, "7E9");
});

test("29-bit segmented and compact headers and legitimate empty replies", () => {
  assert.deepEqual(decodeGroup("18 DA F1 10 04 47 01 0A FF", "07", 7).codes, [{ ecu: "18DAF110", code: "P0AFF" }]);
  assert.deepEqual(decodeGroup("18DAF110 02 4A 00 AA AA AA AA AA", "0A", 9), { codes: [], warning: "" });
});

test("legacy buses use code pairs and zero padding, including multiple codes", () => {
  // ELM327 datasheet, Retrieving Trouble Codes, legacy P0133 example.
  assert.deepEqual(decodeGroup("43 01 33 00 00 00 00", "03", 3).codes, [{ ecu: null, code: "P0133" }]);
  assert.deepEqual(decodeGroup("43 03 01 04 20 C1 00", "03", 5).codes.map(c => c.code), ["P0301", "P0420", "U0100"]);
});

test("data loss and malformed reports never become a successful zero-code result", () => {
  for (const bad of ["", "NO DATA", "CAN ERROR", "7E8 06 43 02 03", "7E8 02 43 02",
    "7E8 04 43 01 00 00", "7E8 10 08 43 03 01 01 01 02", "7E8 22 00 04", "7E8 02 47 00"]) {
    assert.throws(() => decodeGroup(bad, "03", 6));
  }
  const partial = decodeGroup("7E8 04 47 01 03 01\r7E9 03 7F 07 11", "07", 6);
  assert.equal(partial.codes[0].code, "P0301");
  assert.match(partial.warning, /declined/);
});

test("one unavailable group and missing optional PIDs preserve the other observations", async () => {
  const replacements = { "07": "NO DATA", "020D00": "NO DATA", "020500": "7E9 04 42 05 00 73" };
  const report = await scan({ command: cmd => replacements[cmd] ?? demoLink.command(cmd) });
  assert.match(report.results[1].warning, /NO DATA/);
  assert.deepEqual(report.frames, [{ ecu: "7E8", code: "P0301", rpm: 800 }]);
  await assert.rejects(scan({ command: cmd => cmd === "0100" ? "UNABLE TO CONNECT" : demoLink.command(cmd) }), /No OBD-II response/);
});

test("USB serial entry point handles fragmented prompts and closes its stream locks", async () => {
  let incoming, closed = false;
  const cmds = [];
  const port = {
    readable: new ReadableStream({ start(c) { incoming = c; } }),
    writable: new WritableStream({ async write(buffer) {
      const cmd = new TextDecoder().decode(buffer).trim();
      cmds.push(cmd);
      const bytes = new TextEncoder().encode(cmd + "\r" + await demoLink.command(cmd) + "\r>");
      incoming.enqueue(bytes.slice(0, 3));
      incoming.enqueue(bytes.slice(3));
    } }),
    open: async opts => assert.equal(opts.baudRate, 115200),
    close: async () => { closed = true; }
  };
  const link = new SerialLink(port);
  await link.open(115200);
  assert.equal((await scan(link)).results[0].codes[0].code, "P0301");
  await assert.rejects(link.command("04"), /Unsupported/);
  await link.close();
  assert.ok(closed && !port.readable.locked && !port.writable.locked);
  assert.ok(!cmds.includes("04"));
});

test("a mixed adapter setup response stops the scan before any vehicle queries", async () => {
  const commands = [];
  const reader = { async command(cmd) {
    commands.push(cmd);
    return cmd === "ATSP0" ? "ERROR\rOK" : demoLink.command(cmd);
  } };
  await assert.rejects(scan(reader), /Adapter rejected ATSP0/);
  assert.equal(commands.at(-1), "ATSP0");
  assert.ok(commands.every(cmd => cmd.startsWith("AT")));
});

function silentPort() {
  const writes = [];
  let incoming;
  const port = {
    readable: new ReadableStream({ start(controller) { incoming = controller; } }),
    writable: new WritableStream({ write(bytes) { writes.push(new TextDecoder().decode(bytes)); } }),
    async open() {}, async close() {}
  };
  return { link: new SerialLink(port), writes, reply: text => incoming.enqueue(new TextEncoder().encode(text)) };
}

test("fragmentary protocol identifiers do not select a vehicle protocol", async () => {
  const commands = [];
  const reader = { async command(cmd) {
    commands.push(cmd);
    return cmd === "ATDPN" ? "A\r6" : demoLink.command(cmd);
  } };
  await assert.rejects(scan(reader), /Unsupported OBD protocol/);
  assert.equal(commands.at(-1), "ATDPN");
});

test("only one query can reach an open reader at a time, including during close", async () => {
  const { link, writes, reply } = silentPort();
  await assert.rejects(link.command("ATI"), /closed/);
  await link.open();
  for (const input of [["0600"], 600, "0600 ", null]) {
    await assert.rejects(link.command(input), /Unsupported/);
  }
  const first = link.command("ATI");
  await assert.rejects(link.command("0100"), /already in progress/);
  reply("ELM327\r>");
  assert.equal(await first, "ELM327\r");
  const next = link.command("010C");
  const interrupted = assert.rejects(next, /disconnected/);
  const closing = link.close();
  await assert.rejects(link.command("010D"), /closed|disconnected/);
  await Promise.all([interrupted, closing]);
  assert.deepEqual(writes, ["ATI\r", "010C\r"]);
});

test("late replies after timeout cannot trigger another adapter write", async () => {
  const { link, writes, reply } = silentPort();
  await link.open();
  await assert.rejects(link.command("ATI", 10), /stopped responding/);
  reply("ELM327\r>");
  await assert.rejects(link.command("0100"), /disconnected or timed out/);
  await link.close();
  assert.deepEqual(writes, ["ATI\r"]);
});

const vehicle = { year: "2020", make: "Example", model: "Hatchback", country: "US", region: "", engine: "" };
const input = { code: "P0301", status: "Stored", vehicle };

test("research transmits only allowed context and rejects unknown flags and stale source IDs", async () => {
  assert.throws(() => validateInput({ ...input, code: "03" }));
  const parsed = validateInput({ ...input, vin: "private", frame: { rpm: 800, speedKmh: 888, extra: "private" }, web: "true" });
  assert.equal(parsed.web, false);
  assert.deepEqual(parsed.frame, { rpm: 800 });
  const call = async (url, options) => {
    assert.equal(url, "http://127.0.0.1:11434/api/chat");
    const payload = JSON.parse(options.body);
    assert.doesNotMatch(options.body, /"private"/);
    assert.equal(payload.stream, false);
    const report = { meaning: [{ text: "Cylinder 1 misfire", source: 1 }], checks: [{ text: "bad", source: 99 }],
      repairs: [], costs: [{ text: "USD 100–120", source: 2 }, { text: "USD 999", source: 2 }] };
    return Response.json({ message: { content: JSON.stringify(report) } });
  };
  const report = await research(parsed, {}, call);
  assert.equal(report.analysis.meaning.length, 1);
  assert.equal(report.analysis.costs.length, 0);
  assert.equal(report.analysis.checks.length, 0);
  assert.equal(report.sources.length, 1);
});

test("online research retrieves diagnostic and price evidence, then cites the actual sources", async () => {
  const calls = [];
  const call = async (url, config) => {
    calls.push(url);
    if (url.includes("web_search")) {
      assert.equal(config.headers.Authorization, "Bearer sample");
      return Response.json({ results: [{ title: "Vehicle bulletin", content: "Evidence.", url: "https://example.org/bulletin" },
        { title: "invalid", content: "x", url: "javascript:alert(1)" }] });
    }
    assert.equal(config.headers.Authorization, undefined);
    return Response.json({ message: { content: '{"meaning":[],"checks":[],"repairs":[],"costs":[]}' } });
  };
  const other = validateInput({ ...input, code: "P1234", web: true });
  await assert.rejects(research(other, {}, call), /OLLAMA_API_KEY/);
  const report = await research(other, { OLLAMA_API_KEY: "sample" }, call);
  assert.deepEqual(report.sources, [{ title: "Vehicle bulletin", url: "https://example.org/bulletin" }]);
  assert.equal(calls.length, 3);
});

test("the VP01 network connection uses the same framed scanner and releases the socket", async () => {
  const { Duplex } = await import("node:stream");
  const { scanWifi } = await import("../wifi.mjs");
  const socket = new Duplex({
    read() {},
    write(chunk, _encoding, done) {
      const cmd = chunk.toString().trim();
      demoLink.command(cmd).then(reply => {
        this.push(Buffer.from(reply));
        this.push(Buffer.from("\r>"));
        done();
      }, done);
    }
  });
  const report = await scanWifi(() => {
    setImmediate(() => socket.emit("connect"));
    return socket;
  }, vehicle);
  assert.ok(report.readiness.controllers.length);
  assert.equal(report.results[0].codes[0].code, "P0301");
  assert.ok(socket.destroyed);
});
