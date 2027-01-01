import { describe, expect, it } from "vitest";
import { evaluate, evaluateRule, type Rule } from "@/modules/eligibility/engine";
import { parseAnswer, questionByKey } from "@/modules/eligibility/questions";

const r = (id: string, answerKey: string, operator: Rule["operator"], value: unknown, groupKey = "a", isBlocking = true): Rule => ({ id, answerKey, operator, value, groupKey, isBlocking });

describe("eligibility engine", () => {
  it("compares numbers, booleans, lists and ordinal levels", () => {
    expect(evaluateRule(r("1", "age", "lte", 45), { age: 40 })).toBe("passed");
    expect(evaluateRule(r("1", "age", "between", [18, 35]), { age: 40 })).toBe("failed");
    expect(evaluateRule(r("1", "has_job_offer", "eq", true), { has_job_offer: false })).toBe("failed");
    expect(evaluateRule(r("1", "english_level", "gte", "b2"), { english_level: "c1" })).toBe("passed");
    expect(evaluateRule(r("1", "english_level", "gte", "b2"), { english_level: "b1" })).toBe("failed");
    expect(evaluateRule(r("1", "education_level", "in", ["master", "doctorate"]), { education_level: "bachelor" })).toBe("failed");
    expect(evaluateRule(r("1", "funds_eur", "exists", null), {})).toBe("missing");
    expect(evaluateRule(r("1", "age", "gt", 18), {})).toBe("missing");
  });

  it("ANDs rules within a group and ORs groups", () => {
    const rules = [r("1", "has_job_offer", "eq", true, "work"), r("2", "english_level", "gte", "b1", "work"), r("3", "funds_eur", "gte", 50000, "self")];
    expect(evaluate(rules, { has_job_offer: true, english_level: "b2" }).outcome).toBe("potentially_meets");
    expect(evaluate(rules, { has_job_offer: false, funds_eur: 10000 }).outcome).toBe("does_not_appear_to_meet");
    const partial = evaluate(rules, { has_job_offer: true });
    expect(partial.outcome).toBe("more_information_required");
    expect(partial.missing.sort()).toEqual(["english_level", "funds_eur"]);
  });

  it("a failed non-blocking rule is reported but does not fail the group", () => {
    const res = evaluate([r("1", "age", "lte", 30, "a", false), r("2", "has_job_offer", "eq", true)], { age: 40, has_job_offer: true });
    expect(res.outcome).toBe("potentially_meets");
    expect(res.trace.find((t) => t.ruleId === "1")?.status).toBe("failed");
  });

  it("no rules never claims eligibility", () => {
    expect(evaluate([], { age: 30 }).outcome).toBe("more_information_required");
  });

  it("parses Persian digits and rejects out-of-range or unknown answers", () => {
    expect(parseAnswer(questionByKey("age")!, "۳۴")).toBe(34);
    expect(parseAnswer(questionByKey("funds_eur")!, "۵۰٬۰۰۰")).toBe(50000);
    expect(parseAnswer(questionByKey("age")!, "200")).toBeUndefined();
    expect(parseAnswer(questionByKey("english_level")!, "z9")).toBeUndefined();
    expect(parseAnswer(questionByKey("has_job_offer")!, "yes")).toBe(true);
  });
});
