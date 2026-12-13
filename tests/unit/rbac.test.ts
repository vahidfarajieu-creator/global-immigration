import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLE_PERMISSIONS, assertCan, can, ForbiddenError } from "@/lib/rbac/permissions";
import { ROLE_KEYS } from "@/lib/rbac/roles";

describe("RBAC matrix", () => {
  it("defines permissions for every role, using only known permission keys", () => {
    for (const role of ROLE_KEYS) {
      expect(ROLE_PERMISSIONS[role].length).toBeGreaterThan(0);
      for (const p of ROLE_PERMISSIONS[role]) expect(PERMISSIONS).toContain(p);
    }
  });

  it("clients can only use own-scoped data permissions", () => {
    const scoped = ROLE_PERMISSIONS.client.filter((p) => /:(read|update|upload)/.test(p) && !p.startsWith("country") && !p.startsWith("route"));
    for (const p of scoped) expect(p.endsWith(":own")).toBe(true);
    expect(can(["client"], "case:read:any")).toBe(false);
    expect(can(["client"], "document:read:assigned")).toBe(false);
  });

  it("professionals cannot verify themselves or publish profiles", () => {
    expect(can(["immigration_professional"], "professional:verify")).toBe(false);
    expect(can(["immigration_professional"], "professional:publish")).toBe(false);
    expect(can(["immigration_professional"], "case:read:any")).toBe(false);
  });

  it("content editors can draft routes but cannot verify or publish legal content", () => {
    expect(can(["content_editor"], "route:draft")).toBe(true);
    expect(can(["content_editor"], "route:verify")).toBe(false);
    expect(can(["content_editor"], "route:publish")).toBe(false);
  });

  it("only compliance (and super admin) can enable regulated advice for a country", () => {
    const allowed = ROLE_KEYS.filter((r) => can([r], "country:enable_advice"));
    expect(allowed.sort()).toEqual(["compliance_admin", "super_admin"]);
  });

  it("employer admins cannot read individual employee documents", () => {
    expect(can(["employer_admin"], "document:read:any")).toBe(false);
    expect(can(["employer_admin"], "document:read:own")).toBe(false);
    expect(can(["employer_admin"], "document:read:assigned")).toBe(false);
  });

  it("super admin does not request refunds (separation of duties with approval)", () => {
    expect(can(["super_admin"], "payment:refund:request")).toBe(false);
    expect(can(["super_admin"], "payment:refund:approve")).toBe(true);
  });

  it("assertCan throws a 403 ForbiddenError", () => {
    expect(() => assertCan(["client"], "audit:read")).toThrow(ForbiddenError);
  });
});
