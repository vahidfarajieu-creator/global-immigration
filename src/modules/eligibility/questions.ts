/**
 * The fixed list of questions an eligibility rule may refer to. Rules are data entered by editors, but only
 * against these keys, so every rule can be answered by the public questionnaire. Adding a question = one entry.
 */
export type QuestionType = "number" | "boolean" | "choice";
export interface Question {
  key: string;
  type: QuestionType;
  choices?: readonly string[];
  min?: number;
  max?: number;
  /** Ordinal choices can be compared with gt/gte/lt/lte by their position. */
  ordinal?: boolean;
}

export const CEFR = ["none", "a1", "a2", "b1", "b2", "c1", "c2"] as const;
export const EDUCATION = ["none", "secondary", "diploma", "bachelor", "master", "doctorate"] as const;

export const QUESTIONS: readonly Question[] = [
  { key: "age", type: "number", min: 0, max: 120 },
  { key: "education_level", type: "choice", choices: EDUCATION, ordinal: true },
  { key: "years_experience", type: "number", min: 0, max: 60 },
  { key: "english_level", type: "choice", choices: CEFR, ordinal: true },
  { key: "destination_language_level", type: "choice", choices: CEFR, ordinal: true },
  { key: "has_job_offer", type: "boolean" },
  { key: "job_offer_salary_eur", type: "number", min: 0, max: 10_000_000 },
  { key: "funds_eur", type: "number", min: 0, max: 100_000_000 },
  { key: "has_university_admission", type: "boolean" },
  { key: "marital_status", type: "choice", choices: ["single", "married", "divorced", "widowed"] },
  { key: "dependants_count", type: "number", min: 0, max: 20 },
  { key: "has_family_in_destination", type: "boolean" },
  { key: "criminal_record", type: "boolean" },
  { key: "previous_refusal", type: "boolean" },
  { key: "business_investment_eur", type: "number", min: 0, max: 1_000_000_000 },
];
export const QUESTION_KEYS = QUESTIONS.map((q) => q.key);
export const questionByKey = (k: string) => QUESTIONS.find((q) => q.key === k);

/** Validates and normalises one raw form answer; returns undefined for blank or invalid input. */
export function parseAnswer(q: Question, raw: unknown): number | boolean | string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (q.type === "number") {
    const s = String(raw).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[,٬\s]/g, "");
    const n = Number(s);
    if (!Number.isFinite(n) || (q.min !== undefined && n < q.min) || (q.max !== undefined && n > q.max)) return undefined;
    return n;
  }
  if (q.type === "boolean") return raw === true || raw === "yes" || raw === "true" ? true : raw === false || raw === "no" || raw === "false" ? false : undefined;
  return q.choices?.includes(String(raw)) ? String(raw) : undefined;
}
