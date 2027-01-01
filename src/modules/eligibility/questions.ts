import { ISO_COUNTRIES } from "@/lib/geo/countries";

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
  /** Choices are ISO country codes, shown by their name in the visitor's language. */
  countries?: boolean;
}

export const CEFR = ["none", "a1", "a2", "b1", "b2", "c1", "c2"] as const;
export const EDUCATION = ["none", "secondary", "diploma", "bachelor", "master", "doctorate"] as const;

/** Broad groups, so a person can place their job without knowing an official occupation code. */
export const OCCUPATIONS = ["it", "engineering", "health", "education", "science", "trades", "finance_office", "management", "transport", "hospitality", "arts_media", "agriculture", "student", "other"] as const;
/** What the person wants to do there; also the route categories a check is limited to. */
export const OBJECTIVES = ["work", "study", "family", "business_investment", "visitor", "permanent_residence"] as const;

export const QUESTIONS: readonly Question[] = [
  { key: "objective", type: "choice", choices: OBJECTIVES },
  { key: "nationality", type: "choice", choices: ISO_COUNTRIES, countries: true },
  { key: "residence_country", type: "choice", choices: ISO_COUNTRIES, countries: true },
  { key: "age", type: "number", min: 0, max: 120 },
  { key: "education_level", type: "choice", choices: EDUCATION, ordinal: true },
  { key: "occupation", type: "choice", choices: OCCUPATIONS },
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
  const choice = q.countries ? String(raw).toUpperCase() : String(raw);
  return q.choices?.includes(choice) ? choice : undefined;
}
