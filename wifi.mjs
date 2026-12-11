import net from "node:net";
import { once } from "node:events";
import { Duplex } from "node:stream";
import { scan, SerialLink } from "./web/obd.js";
export class WifiUnavailable extends Error {}

// Fixed to the VP01 endpoint. The browser can request a scan, not a target or a command.
export async function scanWifi(connect = () => net.createConnection({ host: "192.168.0.10", port: 35000 }), profile, operation = scan, signal) {
  const socket = connect();
  const abort = () => socket.destroy();
  signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(() => socket.destroy(Error("Connection timed out")), 2200);
  try {
    await once(socket, "connect", { signal });
  } catch {
    signal?.removeEventListener("abort", abort);
    socket.destroy();
    throw new WifiUnavailable("No Wi-Fi adapter found.");
  } finally { clearTimeout(timeout); }
  const streams = Duplex.toWeb(socket);
  const link = new SerialLink({
    ...streams, open: async () => {}, close: async () => { socket.destroy(); }
  });
  try {
    await link.open();
    if (!await link.identifiesAdapter().catch(() => false)) throw new WifiUnavailable("No compatible Wi-Fi adapter found.");
    return await operation(link, profile);
  } finally {
    signal?.removeEventListener("abort", abort);
    socket.destroy();
    await link.close();
  }
}
