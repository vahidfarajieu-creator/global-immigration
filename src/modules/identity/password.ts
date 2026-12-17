import { hash, verify } from "@node-rs/argon2";

// OWASP 2024 argon2id baseline: m=19 MiB, t=2, p=1.
const OPTIONS = { algorithm: 2 /* Argon2id */, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const PASSWORD_MIN_LENGTH = 12;

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < PASSWORD_MIN_LENGTH) return "too_short";
  if (pw.length > 256) return "too_long";
  if (new Set(pw).size < 5) return "too_simple";
  return null;
}

export function hashPassword(pw: string): Promise<string> {
  return hash(pw, OPTIONS);
}

export async function verifyPassword(stored: string, pw: string): Promise<boolean> {
  try {
    return await verify(stored, pw);
  } catch {
    return false;
  }
}

/** Used when the email is unknown so response time does not reveal whether an account exists. */
let dummy: Promise<string> | undefined;
export function dummyVerify(pw: string): Promise<boolean> {
  dummy ??= hashPassword("dummy-password-for-timing");
  return dummy.then((h) => verifyPassword(h, pw)).then(() => false);
}
