import { hash, verify } from "@node-rs/argon2";

// OWASP 2024 argon2id baseline: m=19 MiB, t=2, p=1.
const OPTIONS = { algorithm: 2 /* Argon2id */, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const PASSWORD_MIN_LENGTH = 12;

export function validatePasswordStrength(pw: string): string | null {
  if (pw.length < PASSWORD_MIN_LENGTH) return "too_short";
  if (pw.length > 256) return "too_long";
  if (new Set(pw).size < 5 || guessable(pw)) return "too_simple";
  return null;
}

/** Long enough but still among the first guesses: a common word with digits, a keyboard or number run, a repeated block. */
function guessable(pw: string): boolean {
  const s = pw.toLowerCase().replace(/[^\p{L}\d]/gu, "");
  if (/^(.{1,6})\1+$/u.test(s)) return true;
  if (/^(?:password|passw0rd|p4ssword|welcome|letmein|iloveyou|admin|administrator|qwerty|qwertyuiop|asdfghjkl|zxcvbnm|abc|global|immigration|globalimmigration|amitis|amitisazar|tehran|iran)+\d*$/.test(s)) return true;
  return ["01234567890123456789", "98765432109876543210", "abcdefghijklmnopqrstuvwxyz", "1q2w3e4r5t6y7u8i9o0p", "qwertyuiopasdfghjklzxcvbnm"].some((run) => s.length >= 8 && run.includes(s.slice(0, 12)));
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
