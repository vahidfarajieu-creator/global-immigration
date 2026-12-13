import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { base32Decode, base32Encode, decryptField, encryptField, totpAt, verifyTotp } from "@/lib/crypto";

const KEY = randomBytes(32).toString("base64");

describe("field encryption", () => {
  it("round-trips and detects tampering", () => {
    const c = encryptField("secret value", KEY);
    expect(c).not.toContain("secret");
    expect(decryptField(c, KEY)).toBe("secret value");
    const parts = c.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decryptField(parts.join("."), KEY)).toThrow();
    expect(() => decryptField(c, randomBytes(32).toString("base64"))).toThrow();
  });
});

describe("TOTP (RFC 6238 test vectors, SHA-1)", () => {
  // RFC secret "12345678901234567890"; the RFC lists 8-digit codes, whose last 6 digits are the 6-digit code.
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("matches RFC 6238 vectors", () => {
    expect(totpAt(secret, Math.floor(59 / 30))).toBe("287082");
    expect(totpAt(secret, Math.floor(1111111109 / 30))).toBe("081804");
    expect(totpAt(secret, Math.floor(1234567890 / 30))).toBe("005924");
    expect(totpAt(secret, Math.floor(2000000000 / 30))).toBe("279037");
  });
  it("accepts ±1 step and rejects others", () => {
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30_000);
    expect(verifyTotp(secret, totpAt(secret, step), now)).toBe(step);
    expect(verifyTotp(secret, totpAt(secret, step - 1), now)).toBe(step - 1);
    expect(verifyTotp(secret, totpAt(secret, step + 3), now)).toBeNull();
    expect(verifyTotp(secret, "12345", now)).toBeNull();
  });
  it("base32 round-trips", () => {
    const b = randomBytes(20);
    expect(base32Decode(base32Encode(b)).equals(b)).toBe(true);
  });
});
