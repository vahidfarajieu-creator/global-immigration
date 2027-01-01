/** Removes what could identify a person or open a door from an error text before it is stored. */
export function scrubError(s: string): string {
  return s
    .replace(/params:[\s\S]*$/i, "params: [removed]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]")
    .replace(/(token|password|secret|key|authority|code)=[^\s&]+/gi, "$1=[removed]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[id]")
    .replace(/\s+/g, " ").trim().slice(0, 500);
}
export const scrubPath = (p: string) => scrubError(p.split("?")[0]!).slice(0, 300) || "/";
