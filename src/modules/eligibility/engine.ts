import { questionByKey } from "./questions";

/**
 * Pure rule evaluation. Rules in the same group are AND-ed; groups are OR-ed. A blocking rule that fails fails its
 * group; a non-blocking rule that fails is reported but does not fail the group. Outcomes are exactly the three
 * wordings the product promises: potentially meets / more information required / does not appear to meet.
 */
export type Operator = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "not_in" | "exists" | "between";
export type Answer = number | boolean | string;
export interface Rule {
  id: string;
  answerKey: string;
  operator: Operator;
  value: unknown;
  groupKey: string;
  isBlocking: boolean;
}
export type RuleStatus = "passed" | "failed" | "missing";
export interface TraceItem { ruleId: string; answerKey: string; operator: Operator; expected: unknown; actual: Answer | null; status: RuleStatus; blocking: boolean; groupKey: string }
export type Outcome = "potentially_meets" | "more_information_required" | "does_not_appear_to_meet";
export const ENGINE_VERSION = "1.0.0";

/** Maps ordinal choices (education, CEFR) to their position so they can be compared. */
function comparable(key: string, v: unknown): number | string | boolean | null {
  const q = questionByKey(key);
  if (q?.ordinal && typeof v === "string" && q.choices) {
    const i = q.choices.indexOf(v);
    return i >= 0 ? i : null;
  }
  return typeof v === "number" || typeof v === "string" || typeof v === "boolean" ? v : null;
}

export function evaluateRule(rule: Rule, answers: Record<string, Answer | undefined>): RuleStatus {
  const raw = answers[rule.answerKey];
  if (rule.operator === "exists") return raw === undefined ? "missing" : "passed";
  if (raw === undefined) return "missing";
  const a = comparable(rule.answerKey, raw);
  const list = Array.isArray(rule.value) ? rule.value.map((x) => comparable(rule.answerKey, x)) : [];
  const e = Array.isArray(rule.value) ? null : comparable(rule.answerKey, rule.value);
  if (a === null) return "missing";
  let ok: boolean;
  switch (rule.operator) {
    case "eq": ok = a === e; break;
    case "neq": ok = a !== e; break;
    case "gt": ok = e !== null && a > e; break;
    case "gte": ok = e !== null && a >= e; break;
    case "lt": ok = e !== null && a < e; break;
    case "lte": ok = e !== null && a <= e; break;
    case "in": ok = list.includes(a); break;
    case "not_in": ok = !list.includes(a); break;
    case "between": ok = list.length === 2 && list[0] !== null && list[1] !== null && a >= list[0]! && a <= list[1]!; break;
    default: ok = false;
  }
  return ok ? "passed" : "failed";
}

export function evaluate(rules: readonly Rule[], answers: Record<string, Answer | undefined>) {
  const trace: TraceItem[] = rules.map((r) => ({
    ruleId: r.id, answerKey: r.answerKey, operator: r.operator, expected: r.value, actual: answers[r.answerKey] ?? null,
    status: evaluateRule(r, answers), blocking: r.isBlocking, groupKey: r.groupKey,
  }));
  const groups = new Map<string, TraceItem[]>();
  for (const t of trace) groups.set(t.groupKey, [...(groups.get(t.groupKey) ?? []), t]);
  const states = [...groups.values()].map((items) => {
    const blocking = items.filter((i) => i.blocking);
    if (blocking.some((i) => i.status === "failed")) return "failed";
    if (items.some((i) => i.status === "missing")) return "missing";
    return "passed";
  });
  const outcome: Outcome = states.includes("passed") ? "potentially_meets" : states.includes("missing") || states.length === 0 ? "more_information_required" : "does_not_appear_to_meet";
  const missing = [...new Set(trace.filter((t) => t.status === "missing").map((t) => t.answerKey))];
  return { outcome, trace, missing };
}
