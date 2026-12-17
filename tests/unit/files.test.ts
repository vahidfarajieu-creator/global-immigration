import { afterEach, describe, expect, it } from "vitest";
import net from "node:net";
import { randomBytes } from "node:crypto";
import { clamScan } from "@/lib/server/files/clamav";
import { decryptFile, encryptFile, safeFilename, sniffType } from "@/lib/server/files/file-crypto";
import { newReference, TRANSITIONS } from "@/modules/cases/service";

const KEY = randomBytes(32).toString("base64");

describe("file encryption", () => {
  it("round-trips and is bound to the object key", () => {
    const plain = randomBytes(1000);
    const blob = encryptFile(plain, "docs/a/b/1-x", KEY);
    expect(blob.includes(plain.subarray(0, 32))).toBe(false);
    expect(decryptFile(blob, "docs/a/b/1-x", KEY).equals(plain)).toBe(true);
    // Moving a file to another key (or another client's folder) makes it unreadable.
    expect(() => decryptFile(blob, "docs/other/b/1-x", KEY)).toThrow();
    const tampered = Buffer.from(blob);
    tampered[40]! ^= 1;
    expect(() => decryptFile(tampered, "docs/a/b/1-x", KEY)).toThrow();
    expect(() => decryptFile(blob, "docs/a/b/1-x", randomBytes(32).toString("base64"))).toThrow();
  });
  it("refuses a missing or short key", () => {
    expect(() => encryptFile(Buffer.from("x"), "k", Buffer.alloc(16).toString("base64"))).toThrow(/32 bytes/);
  });
});

describe("file type and name checks", () => {
  it("recognises PDF, JPEG and PNG by content only", () => {
    expect(sniffType(Buffer.from("%PDF-1.4 ..."))?.mime).toBe("application/pdf");
    expect(sniffType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0]))?.mime).toBe("image/jpeg");
    expect(sniffType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.mime).toBe("image/png");
    expect(sniffType(Buffer.from("<html><script>"))).toBeNull();
    expect(sniffType(Buffer.from("MZ\x90\x00"))).toBeNull();
  });
  it("strips paths and odd characters and forces the detected extension", () => {
    expect(safeFilename("../../etc/passwd.pdf", "pdf")).toBe("passwd.pdf");
    expect(safeFilename("C:\\Users\\me\\scan.exe", "png")).toBe("scan.png");
    expect(safeFilename('a"<b>|c\n.pdf', "pdf")).toBe("abc.pdf");
    expect(safeFilename("", "jpg")).toBe("document.jpg");
    expect(safeFilename("پاسپورت من.pdf", "pdf")).toBe("پاسپورت من.pdf");
  });
});

describe("clamd scanning", () => {
  let server: net.Server | null = null;
  afterEach(() => server?.close());
  function fakeClamd(reply: string | null): Promise<number> {
    return new Promise((resolve) => {
      server = net.createServer((s) => {
        let got = Buffer.alloc(0);
        s.on("data", (c) => {
          got = Buffer.concat([got, c]);
          // Reply once the zero-length terminating chunk arrives.
          if (reply !== null && got.length >= 4 && got.subarray(-4).readUInt32BE() === 0) s.end(reply);
        });
      });
      server.listen(0, "127.0.0.1", () => resolve((server!.address() as net.AddressInfo).port));
    });
  }
  it("reports clean files", async () => {
    const port = await fakeClamd("stream: OK\0");
    expect(await clamScan(Buffer.from("hello"), { host: "127.0.0.1", port })).toEqual({ status: "clean" });
  });
  it("reports infected files with the signature", async () => {
    const port = await fakeClamd("stream: Eicar-Test-Signature FOUND\0");
    expect(await clamScan(Buffer.from("x"), { host: "127.0.0.1", port })).toEqual({ status: "infected", signature: "Eicar-Test-Signature" });
  });
  it("never reports clean on errors, timeouts or an unreachable scanner", async () => {
    const port = await fakeClamd("INSTREAM size limit exceeded. ERROR\0");
    expect((await clamScan(Buffer.from("x"), { host: "127.0.0.1", port })).status).toBe("error");
    server!.close();
    const silent = await fakeClamd(null);
    expect(await clamScan(Buffer.from("x"), { host: "127.0.0.1", port: silent, timeoutMs: 200 })).toMatchObject({ status: "error", message: "timeout" });
    expect((await clamScan(Buffer.from("x"), { host: "127.0.0.1", port: 1 })).status).toBe("error");
  });
});

describe("case rules", () => {
  it("makes readable references without look-alike characters", () => {
    const r = newReference(new Date("2027-01-02"));
    expect(r).toMatch(/^GI-2027-[A-HJ-NP-Z2-9]{6}$/);
  });
  it("closed cases cannot move; decided cases can only close", () => {
    expect(TRANSITIONS.closed).toEqual([]);
    expect(TRANSITIONS.decided).toEqual(["closed"]);
    expect(TRANSITIONS.enquiry).not.toContain("submitted");
  });
});
