import { describe, expect, it } from "vitest";
import { integrationStatus, serverEnv } from "@/lib/env/server";

const base = {
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgres://gi_app:x@localhost/gi",
  SESSION_SECRET: "x".repeat(32),
  FIELD_ENCRYPTION_KEY: "k".repeat(44),
};

describe("server env", () => {
  it("rejects a short session secret without echoing its value", () => {
    expect(() => serverEnv({ ...base, SESSION_SECRET: "short-secret" })).toThrow(/SESSION_SECRET/);
    try { serverEnv({ ...base, SESSION_SECRET: "short-secret" }); } catch (e) { expect(String(e)).not.toContain("short-secret"); }
  });

  it("reports integrations as pending when not configured", () => {
    const s = integrationStatus(serverEnv(base));
    expect(Object.values(s).every((v) => v === false)).toBe(true);
  });

  it("reports payments configured only with provider and merchant id", () => {
    expect(integrationStatus(serverEnv({ ...base, PAYMENT_PROVIDER: "zarinpal" })).payments).toBe(false);
    expect(integrationStatus(serverEnv({ ...base, PAYMENT_PROVIDER: "zarinpal", ZARINPAL_MERCHANT_ID: "m" })).payments).toBe(true);
  });
});
