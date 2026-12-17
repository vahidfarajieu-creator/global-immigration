import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/** Key id stored with each file version, so the key can be rotated later. */
export const FILE_KEY_ID = "hkdf-v1";

function fileKey(raw = process.env.FIELD_ENCRYPTION_KEY): Buffer {
  if (!raw) throw new Error("FIELD_ENCRYPTION_KEY is not set");
  const ikm = Buffer.from(raw, "base64");
  if (ikm.length !== 32) throw new Error("FIELD_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  return Buffer.from(hkdfSync("sha256", ikm, Buffer.alloc(0), "global-immigration/documents/v1", 32));
}

/** AES-256-GCM. Layout: 12-byte IV | 16-byte tag | ciphertext. The object id is bound as associated data. */
export function encryptFile(plain: Buffer, aad: string, rawKey?: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", fileKey(rawKey), iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]);
}

export function decryptFile(blob: Buffer, aad: string, rawKey?: string): Buffer {
  const d = createDecipheriv("aes-256-gcm", fileKey(rawKey), blob.subarray(0, 12));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(blob.subarray(12, 28));
  return Buffer.concat([d.update(blob.subarray(28)), d.final()]);
}

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** Accepted file types, recognised by their first bytes (the browser's claimed type is not trusted). */
export function sniffType(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: "image/png", ext: "png" };
  return null;
}

/** A display-safe file name: no paths, no control characters, limited length. */
export function safeFilename(name: string, ext: string): string {
  const base = name.split(/[\\/]/).pop()!.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "").replace(/\.[^.]*$/, "").trim().slice(0, 100) || "document";
  return `${base}.${ext}`;
}
