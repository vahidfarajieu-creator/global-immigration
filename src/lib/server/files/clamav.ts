import net from "node:net";

export type ScanResult = { status: "clean" } | { status: "infected"; signature: string } | { status: "error"; message: string };

/**
 * Scans a buffer with clamd using the INSTREAM command (no file is written to disk).
 * Any problem (unreachable, timeout, unexpected reply) is reported as "error", never as "clean".
 */
export function clamScan(data: Buffer, opts: { host: string; port: number; timeoutMs?: number }): Promise<ScanResult> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: opts.host, port: opts.port });
    let reply = "";
    let settled = false;
    const done = (r: ScanResult) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(r);
    };
    socket.setTimeout(opts.timeoutMs ?? 30_000, () => done({ status: "error", message: "timeout" }));
    socket.on("error", (e) => done({ status: "error", message: e.message }));
    socket.on("data", (chunk) => {
      reply += chunk.toString("utf8");
      if (reply.includes("\0")) finish();
    });
    socket.on("end", () => finish());
    function finish() {
      const text = reply.replace(/\0/g, "").trim();
      if (/:\s*OK$/.test(text)) done({ status: "clean" });
      else if (/FOUND$/.test(text)) done({ status: "infected", signature: text.replace(/^.*?:\s*/, "").replace(/\s*FOUND$/, "").slice(0, 200) });
      else done({ status: "error", message: text.slice(0, 200) || "no reply" });
    }
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      const CHUNK = 64 * 1024;
      for (let i = 0; i < data.length; i += CHUNK) {
        const part = data.subarray(i, i + CHUNK);
        const len = Buffer.alloc(4);
        len.writeUInt32BE(part.length);
        socket.write(len);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4)); // zero-length chunk ends the stream
    });
  });
}
