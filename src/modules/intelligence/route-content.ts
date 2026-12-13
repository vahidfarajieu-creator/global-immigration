/** Structured sections every route version can hold, per language. Text is markdown written from official sources. */
export const ROUTE_SECTIONS = [
  "overview",
  "eligibility",
  "documents",
  "processing",
  "family",
  "work_rights",
  "renewal",
  "permanent_residence",
  "citizenship",
  "appeals",
] as const;
export type RouteSection = (typeof ROUTE_SECTIONS)[number];
export type RouteContent = Partial<Record<string, Partial<Record<RouteSection, string>>>>;

export function sectionText(content: unknown, locale: string, section: RouteSection): string {
  const c = (content ?? {}) as RouteContent;
  return c[locale]?.[section]?.trim() ?? "";
}
