import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import { authenticate, createSession, resolveSession, revokeSession, MAX_FAILED_LOGINS } from "@/modules/identity/auth";
import { hashPassword } from "@/modules/identity/password";
import { submitEnquiry } from "@/modules/contact/service";
import { appDb, createUser, hasDb, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const U = "00000000-0000-4000-8000-0000000000b1";
const PW = "correct horse battery staple";
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;

d("authentication and sessions", () => {
  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, U, "Staff@Example.test", "content_editor", { passwordHash: await hashPassword(PW) });
    await createUser(owner, "00000000-0000-4000-8000-0000000000b2", "suspended@example.test", "client", {
      passwordHash: await hashPassword(PW),
      status: "suspended",
    });
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("logs in with case-insensitive email and correct password", async () => {
    expect(await authenticate(app.db, "staff@example.TEST ", PW)).toEqual({ ok: true, userId: U });
  });

  it("gives the same answer for unknown email and wrong password", async () => {
    expect(await authenticate(app.db, "nobody@example.test", PW)).toEqual({ ok: false, reason: "invalid_credentials" });
    expect(await authenticate(app.db, "staff@example.test", "wrong password!!")).toEqual({ ok: false, reason: "invalid_credentials" });
  });

  it("refuses suspended accounts", async () => {
    expect(await authenticate(app.db, "suspended@example.test", PW)).toEqual({ ok: false, reason: "inactive" });
  });

  it("locks the account after repeated failures, even for the right password", async () => {
    await owner`update users set failed_login_count = 0, locked_until = null where id = ${U}`;
    let last;
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) last = await authenticate(app.db, "staff@example.test", "wrong password!!");
    expect(last).toEqual({ ok: false, reason: "locked" });
    expect(await authenticate(app.db, "staff@example.test", PW)).toEqual({ ok: false, reason: "locked" });
    await owner`update users set locked_until = null where id = ${U}`;
  });

  it("sessions store only a hash, resolve roles server-side, expire and can be revoked", async () => {
    const { token } = await createSession(app.db, U);
    const [row] = await owner`select token_hash from sessions where user_id = ${U}`;
    expect(row!.token_hash).not.toBe(token);
    const p = await resolveSession(app.db, token);
    expect(p?.roles).toEqual(["content_editor"]);
    expect(await resolveSession(app.db, token, new Date(Date.now() + 13 * 3_600_000))).toBeNull();
    await revokeSession(app.db, token);
    expect(await resolveSession(app.db, token)).toBeNull();
    expect(await resolveSession(app.db, "forged-token")).toBeNull();
  });
});

d("contact enquiries", () => {
  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, U, "admin@example.test", "platform_admin");
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  const valid = {
    name: "Synthetic Person",
    email: "Person@Example.test",
    topic: "individual" as const,
    message: "I would like to ask about study routes.",
    consentPrivacy: true as const,
    locale: "fa",
  };

  it("anonymous visitors can submit but cannot read enquiries", async () => {
    await withRequestContext(app.db, { userId: null, roles: [] }, (tx) => submitEnquiry(tx as never, valid, { ip: "203.0.113.5" }));
    const visible = await withRequestContext(app.db, { userId: null, roles: [] }, (tx) => tx.query.contactEnquiries.findMany());
    expect(visible).toHaveLength(0);
    const staff = await withRequestContext(app.db, { userId: U, roles: ["platform_admin"] }, (tx) => tx.query.contactEnquiries.findMany());
    expect(staff).toHaveLength(1);
    expect(staff[0]!.email).toBe("person@example.test");
    expect(staff[0]!.ipHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("requires privacy consent and rejects the honeypot and bad input", async () => {
    const ctx = { userId: null, roles: [] as const };
    await expect(withRequestContext(app.db, ctx, (tx) => submitEnquiry(tx as never, { ...valid, consentPrivacy: false as never }, {}))).rejects.toThrow();
    await expect(withRequestContext(app.db, ctx, (tx) => submitEnquiry(tx as never, { ...valid, website: "http://spam" }, {}))).rejects.toThrow();
    await expect(withRequestContext(app.db, ctx, (tx) => submitEnquiry(tx as never, { ...valid, email: "not-an-email" }, {}))).rejects.toThrow();
  });
});
