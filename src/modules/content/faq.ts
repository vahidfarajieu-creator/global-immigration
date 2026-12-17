export interface FaqItem {
  question: string;
  answer: string;
}

/** Splits markdown into Q&A pairs on level-2 headings. Text before the first heading is ignored. */
export function splitFaq(markdown: string): FaqItem[] {
  const out: FaqItem[] = [];
  let current: FaqItem | null = null;
  for (const line of markdown.split(/\r?\n/)) {
    const m = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      if (current) out.push({ ...current, answer: current.answer.trim() });
      current = { question: m[1]!, answer: "" };
    } else if (current) {
      current.answer += `${line}\n`;
    }
  }
  if (current) out.push({ ...current, answer: current.answer.trim() });
  return out.filter((q) => q.answer.length > 0);
}
