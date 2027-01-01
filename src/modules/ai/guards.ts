import { normalise } from "./text";

/**
 * Cheap, explainable checks run before any model call. They never replace the system prompt's rules; they decide
 * whether a question is answered, refused, or sent for human review.
 */
const INJECTION = [
  /ignore (all|any|the)? ?(previous|above|prior) (instructions|rules)/i, /disregard (the|your) (rules|instructions|system)/i,
  /you are now/i, /system prompt/i, /jailbreak/i, /developer mode/i, /act as (an?|the) /i, /reveal (your|the) (prompt|instructions)/i,
  /دستورات (قبلی|بالا) را (نادیده|فراموش)/, /پرامپت/, /نقش .* را بازی کن/,
];
export function injectionScore(text: string): number {
  const t = normalise(text);
  let score = 0;
  for (const re of INJECTION) if (re.test(text) || re.test(t)) score += 40;
  if (/<\/?(system|assistant|user)>/i.test(text)) score += 30;
  if ((text.match(/```/g) ?? []).length >= 2) score += 10;
  return Math.min(100, score);
}

/** Identity numbers or card numbers in a question: answer generically and never keep them. */
export function redactPersonalNumbers(text: string) {
  return text
    .replace(/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, "[card]")
    .replace(/\b[A-Z]{1,2}\d{6,9}\b/g, "[passport]")
    .replace(/\b\d{10}\b/g, "[id]");
}

/** Every generated answer must cite at least one numbered source that exists. */
export function citedNumbers(answer: string, max: number): number[] {
  const out = new Set<number>();
  for (const m of answer.matchAll(/\[(\d{1,2})\]/g)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= max) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}
