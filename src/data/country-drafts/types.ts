import type { RouteSection } from "@/modules/intelligence/route-content";

/** Persian and English text. */
export type L = readonly [fa: string, en: string];
/** Persian text, English text, then the keys of the sources that support it. */
export type Cited = readonly [fa: string, en: string, ...sources: string[]];

export interface DraftSource {
  type: "legislation" | "government_guidance" | "government_fee_table" | "official_form" | "other_official";
  title: string;
  url: string;
  publisher: string;
  /** Date of the copy of the page that was read (YYYY-MM-DD). */
  checked: string;
  /** The copy that was read carried no date, or other evidence suggests it is old: the reviewer must open the page again. */
  recheck?: string;
}

export interface DraftRequirement {
  type: "eligibility" | "document" | "financial" | "language" | "health" | "character" | "other";
  code: string;
  text: L;
  source: string;
  optional?: boolean;
}

export interface DraftFee {
  label: L;
  amount: string;
  currency: string;
  source: string;
  appliesTo?: string;
  /** Start date printed on the official page. Left out when the page gives none: the check date is then used and the label says so. */
  from?: string;
}

export interface DraftRoute {
  slug: string;
  category: "work" | "study" | "family" | "business_investment" | "visitor" | "permanent_residence" | "other";
  officialName: string;
  /** Index into the country's authorities. */
  authority?: number;
  sections: Partial<Record<RouteSection, Cited>>;
  requirements: readonly DraftRequirement[];
  fees: readonly DraftFee[];
  /** What the reviewer must settle before this version can be approved. */
  reviewerNotes?: readonly string[];
}

export interface CountryDraft {
  iso: string;
  intro: Cited;
  /** Rules, suspensions and application points that apply to Iranian citizens. */
  iranians: readonly Cited[];
  authorities: readonly { name: L; url: string }[];
  sources: Readonly<Record<string, DraftSource>>;
  routes: readonly DraftRoute[];
  /** Facts that could not be confirmed on an official page. */
  openQuestions?: readonly string[];
}
