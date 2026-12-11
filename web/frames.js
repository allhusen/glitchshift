export function lines(raw, command) {
  return raw.toUpperCase().replace(/SEARCHING\s*\.{1,3}|BUS INIT:\s*(?:\.{1,3}\s*)?OK/g, "")
    .split(/[\r\n]+/).map(s => s.trim()).filter(s => s && s !== command);
}

export function hexBytes(tokens) {
  if (!tokens.length || tokens.some(t => !/^[\dA-F]{2}$/.test(t))) throw Error("Unrecognized data from adapter");
  return tokens.map(t => parseInt(t, 16));
}

export function canFrames(rows, extended, rxAddress) {
  const sessions = new Map(), messages = [];
  const capacity = rxAddress ? 6 : 7;
  for (const row of rows) {
    const tokens = row.split(/\s+/);
    const id = extended && tokens[0].length === 2 ? tokens.splice(0, 4).join("") : tokens.shift();
    if (!(extended ? /^[\dA-F]{8}$/ : /^[\dA-F]{3}$/).test(id)) throw Error("Invalid CAN header");
    const data = hexBytes(tokens);
    if (rxAddress && data.shift() !== parseInt(rxAddress, 16)) throw Error("Unexpected ISO-TP receiver address");
    if (!data.length) throw Error("Missing ISO-TP frame");
    const [pci, ...rest] = data;
    const type = pci >> 4, nibble = pci & 15;
    if (rest.length > capacity) throw Error("Unexpected CAN frame length");
    if (type === 0) {
      if (sessions.has(id) || !nibble || rest.length < nibble) throw Error("Incomplete CAN message");
      messages.push({ ecu: id, bytes: rest.slice(0, nibble) });
    } else if (type === 1) {
      const size = nibble * 256 + rest[0];
      if (sessions.has(id) || rest.length !== capacity || size <= capacity) throw Error("Invalid multi-frame header");
      sessions.set(id, { size, bytes: rest.slice(1), next: 1 });
    } else if (type === 2) {
      const part = sessions.get(id);
      if (!part || nibble !== part.next || rest.length < Math.min(capacity, part.size - part.bytes.length)) {
        throw Error("Missing or out-of-order CAN frame");
      }
      part.bytes.push(...rest);
      part.next = (part.next + 1) & 15;
      if (part.bytes.length >= part.size) {
        messages.push({ ecu: id, bytes: part.bytes.slice(0, part.size) });
        sessions.delete(id);
      }
    } else throw Error("Unexpected CAN frame type");
  }
  if (sessions.size) throw Error("Incomplete multi-frame reply");
  return messages;
}

export function packets(raw, cmd, protocol, rxAddress) {
  const rows = lines(raw, cmd);
  if (!rows.length || rows.some(r => /NO DATA|ERROR|STOPPED|UNABLE|BUFFER FULL|BUS BUSY|\?/.test(r))) {
    throw Error("No complete reply to " + cmd);
  }
  return protocol >= 6 ? canFrames(rows, protocol === 7 || protocol === 9, rxAddress)
    : rows.map(row => ({ ecu: null, bytes: hexBytes(row.split(/\s+/)) }));
}

export const hexId = n => n.toString(16).toUpperCase().padStart(2, "0");
export function supportedIds(bytes, base) {
  const ids = [];
  for (let bit = 0; bit < 32; bit++) {
    if (bytes[bit >> 3] & (0x80 >> (bit % 8))) ids.push(base + bit + 1);
  }
  return ids;
}

export function dtc(a, b) {
  return "PCBU"[a >> 6] + ((a >> 4) & 3) +
    (a & 15).toString(16).toUpperCase() + b.toString(16).padStart(2, "0").toUpperCase();
}

export function decodeCodePackets(packets, mode, can) {
  const codes = [], warnings = [];
  for (const { ecu, bytes } of packets) {
    const [service, ...data] = bytes;
    if (service === 0x7f && data[0] === parseInt(mode, 16)) {
      warnings.push(`ECU ${ecu ?? "(legacy)"} declined this request (NRC ${(data[1] ?? 0).toString(16)}).`);
      continue;
    }
    if (service !== 0x40 + parseInt(mode, 16)) throw Error("Unexpected diagnostic service");
    const count = can ? data.shift() : data.length / 2;
    if (!Number.isInteger(count) || count * 2 > data.length || data.slice(count * 2).some(b => b !== 0)) {
      throw Error("Inconsistent trouble-code count");
    }
    for (let i = 0; i < count * 2; i += 2) {
      const a = data[i], b = data[i + 1];
      if (!(a || b)) {
        if (can) throw Error("Empty code within reported count");
        continue;
      }
      const code = dtc(a, b);
      if (!codes.some(c => c.code === code && c.ecu === ecu)) codes.push({ code, ecu });
    }
  }
  return { codes, warning: warnings.join(" ") };
}
