/** Text helpers for Persian and English retrieval: normalise letters and digits, split into search terms. */
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const STOP = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "for", "is", "are", "i", "my", "me", "can", "how", "what", "do", "does", "with", "on", "at", "be", "it", "this", "that", "from", "as", "by", "about",
  "و", "در", "به", "از", "که", "را", "با", "این", "آن", "برای", "است", "هست", "می", "چه", "چی", "چطور", "چگونه", "آیا", "من", "یک", "تا", "هم", "یا", "شود", "کنم", "باید", "دارم", "دارد",
]);

export function normalise(s: string) {
  return s
    .replace(/[ي]/g, "ی").replace(/[ك]/g, "ک").replace(/[ۀة]/g, "ه").replace(/[أإآ]/g, "ا")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d))).replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/\u200c/g, " ")
    .toLowerCase();
}

export function terms(s: string): string[] {
  return normalise(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w));
}
