import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import { eq } from "drizzle-orm";
import { withRequestContext } from "@/db/context";
import { users } from "@/db/schema";
import { decryptField, totpAt, totpStep } from "@/lib/crypto";
import * as acc from "@/modules/identity/accounts";
import * as adm from "@/modules/identity/admin";
import { authenticate, createSession, resolveSession } from "@/modules/identity/auth";
import { hashPassword } from "@/modules/identity/password";
import { appDb, createUser, hasDb, pgError, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const SUPER = "00000000-0000-4000-8000-0000000000c1";
const PLATFORM = "00000000-0000-4000-8000-0000000000c2";
const COMPLIANCE = "00000000-0000-4000-8000-0000000000c3";
const EDITOR = "00000000-0000-4000-8000-0000000000c4";
const PW = "a long enough passphrase 42";
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
const as = <T>(userId: string | null, roles: string[], fn: (tx: never) => Promise<T>) => withRequestContext(app.db, { userId, roles: roles as never }, fn as never);

d("accounts, MFA, organisations and role administration", () => {
  beforeAll(async () => {
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    owner = await resetDatabase();
    await seedRoles(owner);
    const h = await hashPassword(PW);
    await createUser(owner, SUPER, "super@example.test", "super_admin", { passwordHash: h });
    await createUser(owner, PLATFORM, "platform@example.test", "platform_admin", { passwordHash: h });
    await createUser(owner, COMPLIANCE, "compliance@example.test", "compliance_admin", { passwordHash: h });
    await createUser(owner, EDITOR, "editor@example.test", "content_editor", { passwordHash: h });
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  const reg = (email: string, password = PW) =>
    as(null, [], (tx) => acc.registerUser(tx, { email, password, givenName: "Sara", familyName: "Ahmadi", locale: "fa", privacyConsent: true }));

  let clientId = "";
  it("registers a client as pending, with the client role and a privacy consent record", async () => {
    const r = (await reg("New.Client@Example.test")) as Awaited<ReturnType<typeof acc.registerUser>>;
    expect(r.created).toBe(true);
    clientId = r.userId;
    const [row] = await owner`select status, email from users where id = ${clientId}`;
    expect(row).toMatchObject({ status: "pending_verification", email: "new.client@example.test" });
    expect((await owner`select r.key from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = ${clientId}`).map((x) => x.key)).toEqual(["client"]);
    expect((await owner`select consent_type from user_consents where user_id = ${clientId}`)[0]?.consent_type).toBe("privacy");
    expect(await authenticate(app.db, "new.client@example.test", PW)).toEqual({ ok: false, reason: "unverified" });
  });

  it("does not reveal or change an existing account on duplicate registration", async () => {
    const r = (await reg("new.client@EXAMPLE.test", "another passphrase entirely 9")) as Awaited<ReturnType<typeof acc.registerUser>>;
    expect(r.created).toBe(false);
    expect(r.userId).toBe(clientId);
  });

  it("rejects weak passwords and passwords containing the email name", async () => {
    await expect(reg("weak@example.test", "short")).rejects.toThrow("weak_password");
    await expect(reg("mohammad.r@example.test", "mohammad.r-is-my-password")).rejects.toThrow("weak_password");
  });

  it("anonymous sessions cannot grant themselves staff roles", async () => {
    await expect(
      as(null, [], (tx: never) => (tx as typeof app.db).execute(`insert into user_roles (user_id, role_id) select '${clientId}', id from roles where key = 'super_admin'` as never)),
    ).rejects.toSatisfy(pgError(/role_change_requires_actor/));
  });

  it("verifies email with a single-use token; old tokens stop working when a new one is issued", async () => {
    const t1 = await acc.issueToken(app.db, clientId, "email_verify");
    const t2 = await acc.issueToken(app.db, clientId, "email_verify");
    await expect(acc.verifyEmail(app.db, t1)).rejects.toThrow("invalid_token");
    await acc.verifyEmail(app.db, t2);
    await expect(acc.verifyEmail(app.db, t2)).rejects.toThrow("invalid_token");
    expect(await authenticate(app.db, "new.client@example.test", PW)).toEqual({ ok: true, userId: clientId });
    expect((await owner`select token_hash from auth_tokens limit 1`)[0]?.token_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("expired tokens are refused", async () => {
    const t = await acc.issueToken(app.db, clientId, "password_reset", new Date(Date.now() - 2 * 3_600_000));
    await expect(acc.resetPassword(app.db, t, "brand new passphrase 77")).rejects.toThrow("invalid_token");
  });

  it("password reset sets the new password, clears lockout and signs out every session", async () => {
    const s = await createSession(app.db, clientId);
    await owner`update users set failed_login_count = 3, locked_until = now() + interval '10 minutes' where id = ${clientId}`;
    const t = await acc.issueToken(app.db, clientId, "password_reset");
    await acc.resetPassword(app.db, t, "brand new passphrase 77");
    expect(await resolveSession(app.db, s.token)).toBeNull();
    expect(await authenticate(app.db, "new.client@example.test", "brand new passphrase 77")).toEqual({ ok: true, userId: clientId });
  });

  it("changing the password needs the current one and signs out other sessions only", async () => {
    const keep = await createSession(app.db, clientId);
    const other = await createSession(app.db, clientId);
    const keepId = (await resolveSession(app.db, keep.token))!.sessionId;
    await expect(acc.changePassword(app.db, clientId, keepId, "wrong", "another passphrase 88")).rejects.toThrow("wrong_password");
    await acc.changePassword(app.db, clientId, keepId, "brand new passphrase 77", "another passphrase 88");
    expect(await resolveSession(app.db, keep.token)).not.toBeNull();
    expect(await resolveSession(app.db, other.token)).toBeNull();
  });

  it("users can only revoke their own sessions", async () => {
    const theirs = await createSession(app.db, EDITOR);
    const theirId = (await resolveSession(app.db, theirs.token))!.sessionId;
    await acc.revokeOwnSession(app.db, clientId, theirId);
    expect(await resolveSession(app.db, theirs.token)).not.toBeNull();
  });

  it("two-step sign-in: encrypted secret, setup, one use per code, recovery codes single-use", async () => {
    const { secret } = await acc.beginMfaSetup(app.db, EDITOR);
    const [row] = await app.db.select().from(users).where(eq(users.id, EDITOR));
    expect(row!.mfaSecretEncrypted).not.toContain(secret);
    expect(decryptField(row!.mfaSecretEncrypted!)).toBe(secret);
    const s = await createSession(app.db, EDITOR);
    const sid = (await resolveSession(app.db, s.token))!.sessionId;
    const now = Date.now();
    await expect(acc.confirmMfaSetup(app.db, EDITOR, sid, "000000", now)).rejects.toThrow("invalid_code");
    const codes = await acc.confirmMfaSetup(app.db, EDITOR, sid, totpAt(secret, totpStep(now)), now);
    expect(codes).toHaveLength(10);

    // New session needs a code; the code used for setup cannot be replayed.
    const s2 = await createSession(app.db, EDITOR);
    const p2 = (await resolveSession(app.db, s2.token))!;
    expect(p2).toMatchObject({ mfaEnabled: true, mfaPassed: false });
    await expect(acc.passMfa(app.db, EDITOR, p2.sessionId, totpAt(secret, totpStep(now)), now)).rejects.toThrow("invalid_code");
    const later = now + 30_000;
    await acc.passMfa(app.db, EDITOR, p2.sessionId, totpAt(secret, totpStep(later)), later);
    expect((await resolveSession(app.db, s2.token))!.mfaPassed).toBe(true);

    const s3 = await createSession(app.db, EDITOR);
    const p3 = (await resolveSession(app.db, s3.token))!;
    await acc.passMfa(app.db, EDITOR, p3.sessionId, codes[0]!.toLowerCase());
    await expect(acc.passMfa(app.db, EDITOR, p3.sessionId, codes[0]!)).rejects.toThrow("invalid_code");
    expect((await owner`select count(*)::int n from mfa_recovery_codes where user_id = ${EDITOR} and used_at is null`)[0]?.n).toBe(9);
    expect((await owner`select code_hash from mfa_recovery_codes limit 1`)[0]?.code_hash).toMatch(/^[0-9a-f]{64}$/);

    await expect(acc.disableMfa(app.db, EDITOR, "wrong")).rejects.toThrow("wrong_password");
    await acc.disableMfa(app.db, EDITOR, PW);
    expect((await app.db.select().from(users).where(eq(users.id, EDITOR)))[0]!.mfaEnabled).toBe(false);
  });

  // ---------- role administration ----------
  const actor = (userId: string, roles: string[]) => ({ userId, roles: roles as never });

  it("platform admin can grant staff roles but not top-level ones; nobody changes their own roles", async () => {
    await as(PLATFORM, ["platform_admin"], (tx) => adm.grantRole(tx, actor(PLATFORM, ["platform_admin"]), clientId, "caseworker"));
    await expect(as(PLATFORM, ["platform_admin"], (tx) => adm.grantRole(tx, actor(PLATFORM, ["platform_admin"]), clientId, "super_admin"))).rejects.toThrow(/role:manage/);
    await expect(as(PLATFORM, ["platform_admin"], (tx) => adm.grantRole(tx, actor(PLATFORM, ["platform_admin"]), PLATFORM, "finance_manager"))).rejects.toThrow("self_change");
    await expect(as(EDITOR, ["content_editor"], (tx) => adm.grantRole(tx, actor(EDITOR, ["content_editor"]), clientId, "content_editor"))).rejects.toThrow(/staff:manage/);
    await expect(as(PLATFORM, ["platform_admin"], (tx) => adm.grantRole(tx, actor(PLATFORM, ["platform_admin"]), clientId, "employer_admin"))).rejects.toThrow("not_assignable");
  });

  it("the database refuses self-promotion and top-level grants even if the service is bypassed", async () => {
    const sqlFor = (u: string, role: string) => `insert into user_roles (user_id, role_id) select '${u}', id from roles where key = '${role}'`;
    await expect(as(PLATFORM, ["platform_admin"], (tx: never) => (tx as typeof app.db).execute(sqlFor(PLATFORM, "finance_manager") as never))).rejects.toSatisfy(pgError(/role_change_self/));
    await expect(as(PLATFORM, ["platform_admin"], (tx: never) => (tx as typeof app.db).execute(sqlFor(clientId, "super_admin") as never))).rejects.toSatisfy(pgError(/role_change_not_allowed/));
    await expect(as(EDITOR, ["content_editor"], (tx: never) => (tx as typeof app.db).execute(sqlFor(clientId, "content_editor") as never))).rejects.toSatisfy(pgError(/role_change_not_allowed/));
  });

  it("revoking a role signs the user out; the last super admin cannot be removed", async () => {
    const s = await createSession(app.db, clientId);
    await as(PLATFORM, ["platform_admin"], (tx) => adm.revokeRole(tx, actor(PLATFORM, ["platform_admin"]), clientId, "caseworker"));
    expect(await resolveSession(app.db, s.token)).toBeNull();
    await as(SUPER, ["super_admin"], (tx) => adm.grantRole(tx, actor(SUPER, ["super_admin"]), PLATFORM, "super_admin"));
    await as(PLATFORM, ["platform_admin", "super_admin"], (tx) => adm.revokeRole(tx, actor(PLATFORM, ["platform_admin", "super_admin"]), SUPER, "super_admin"));
    await expect(as(SUPER, ["super_admin"], (tx) => adm.revokeRole(tx, actor(SUPER, ["super_admin"]), PLATFORM, "super_admin"))).rejects.toThrow(/last_super_admin|role:manage/);
    expect((await owner`select count(*)::int n from audit_logs where action in ('role.grant','role.revoke')`)[0]?.n).toBeGreaterThanOrEqual(3);
  });

  it("suspending a user signs them out and blocks sign-in; platform admin cannot suspend a super admin", async () => {
    const s = await createSession(app.db, clientId);
    await as(PLATFORM, ["platform_admin"], (tx) => adm.setUserStatus(tx, actor(PLATFORM, ["platform_admin"]), clientId, "suspended"));
    expect(await resolveSession(app.db, s.token)).toBeNull();
    expect(await authenticate(app.db, "new.client@example.test", "another passphrase 88")).toEqual({ ok: false, reason: "inactive" });
    await as(PLATFORM, ["platform_admin"], (tx) => adm.setUserStatus(tx, actor(PLATFORM, ["platform_admin"]), clientId, "active"));
    await expect(as(COMPLIANCE, ["compliance_admin"], (tx) => adm.setUserStatus(tx, actor(COMPLIANCE, ["compliance_admin"]), PLATFORM, "suspended"))).rejects.toThrow(/user:manage/);
  });

  it("organisation: registered as pending, owner cannot verify it, verification grants a scoped employer role", async () => {
    const orgId = (await as(clientId, ["client"], (tx) => adm.registerOrganisation(tx, clientId, { type: "employer", legalName: "Pars Tech Co.", registrationNumber: "12345", countryCode: "ir" }))) as string;
    await expect(as(clientId, ["client"], (tx) => adm.registerOrganisation(tx, clientId, { type: "employer", legalName: "Second", registrationNumber: "999", countryCode: "IR" }))).rejects.toThrow("already_member");
    expect((await owner`select status from organisations where id = ${orgId}`)[0]?.status).toBe("pending_verification");
    // Org-scoped roles are refused until the organisation is verified (DB trigger).
    await expect(
      as(COMPLIANCE, ["compliance_admin"], (tx: never) => (tx as typeof app.db).execute(`insert into user_roles (user_id, role_id, organisation_id) select '${clientId}', id, '${orgId}' from roles where key = 'employer_admin'` as never)),
    ).rejects.toSatisfy(pgError(/organisation_not_verified/));
    await expect(as(clientId, ["client", "compliance_admin"], (tx) => adm.decideOrganisation(tx, actor(clientId, ["client", "compliance_admin"]), orgId, "verified"))).rejects.toThrow("self_change");
    await as(COMPLIANCE, ["compliance_admin"], (tx) => adm.decideOrganisation(tx, actor(COMPLIANCE, ["compliance_admin"]), orgId, "verified"));
    const rs = await owner`select r.key, ur.organisation_id from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = ${clientId} order by r.key`;
    expect(rs.map((r) => [r.key, r.organisation_id]).sort()).toEqual([["client", null], ["employer_admin", orgId]]);
    await expect(as(COMPLIANCE, ["compliance_admin"], (tx) => adm.decideOrganisation(tx, actor(COMPLIANCE, ["compliance_admin"]), orgId, "rejected"))).rejects.toThrow("invalid_state");
    await as(PLATFORM, ["platform_admin"], (tx) => adm.decideOrganisation(tx, actor(PLATFORM, ["platform_admin"]), orgId, "suspended"));
    expect((await owner`select count(*)::int n from user_roles where organisation_id = ${orgId}`)[0]?.n).toBe(0);
  });
});
