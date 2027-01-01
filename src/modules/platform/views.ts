/** First path parts that exist on the public site; anything else is not counted, so nobody can fill the table with made-up pages. */
const SECTIONS = new Set(["", "countries", "eligibility", "assistant", "professionals", "employers", "services", "pricing", "knowledge", "news", "faq", "about", "contact", "legal", "login", "register", "status"]);

export function viewPath(raw: string, locales: readonly string[]): { locale: string; path: string } | null {
  const m = /^\/([a-z]{2})((?:\/[A-Za-z0-9-]{1,120}){0,4})\/?$/.exec(raw.trim());
  if (!m || !locales.includes(m[1]!)) return null;
  const path = m[2] || "/";
  return SECTIONS.has(path.split("/")[1] ?? "") ? { locale: m[1]!, path: path.slice(0, 200) } : null;
}
