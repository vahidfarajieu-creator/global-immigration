import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import * as adm from "@/modules/identity/admin";
import * as cs from "@/modules/cases/service";
import * as em from "@/modules/employer/service";
import { appDb, createUser, hasDb, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const ADMIN = "00000000-0000-4000-8000-0000000000f1";
const COMP = "00000000-0000-4000-8000-0000000000f2";
const OWNER = "00000000-0000-4000-8000-0000000000f3";
const EMP = "00000000-0000-4000-8000-0000000000f4";
const OUT = "00000000-0000-4000-8000-0000000000f5";
const EMP2 = "00000000-0000-4000-8000-0000000000f6";
let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
type Tx = never;
const as = <T>(userId: string, roles: string[], fn: (tx: Tx) => Promise<T>): Promise<T> => withRequestContext(app.db, { userId, roles: roles as never }, fn as never);
const asOwner = <T>(fn: (tx: Tx) => Promise<T>) => as(OWNER, ["client", "employer_admin"], fn);
const asEmp = <T>(fn: (tx: Tx) => Promise<T>) => as(EMP, ["client"], fn);
const asOut = <T>(fn: (tx: Tx) => Promise<T>) => as(OUT, ["client"], fn);
const admin = { userId: ADMIN, roles: ["platform_admin"] as never };
let orgId = "";
let empMemberId = "";
const NOW = new Date("2027-01-01T08:00:00Z");

d("employer portal", () => {
  beforeAll(async () => {
    process.env.FIELD_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, ADMIN, "admin@example.test", "platform_admin");
    await createUser(owner, COMP, "comp@example.test", "compliance_admin");
    await createUser(owner, OWNER, "hr@example.test", "client");
    await createUser(owner, EMP, "emp@example.test", "client");
    await createUser(owner, EMP2, "emp2@example.test", "client");
    await createUser(owner, OUT, "out@example.test", "client");
    await owner`insert into currencies (code, name, minor_units) values ('CAD', '{"en":"Canadian dollar"}', 2), ('EUR', '{"en":"Euro"}', 2) on conflict do nothing`;
    await owner`insert into countries (iso_code, region, default_currency) values ('CA', 'north_america', 'CAD'), ('DE', 'europe', 'EUR')`;
    app = appDb();
    orgId = await as(OWNER, ["client"], (tx) => adm.registerOrganisation(tx, OWNER, { type: "employer", legalName: "Pars Tech", registrationNumber: "1001", countryCode: "IR" }));
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("an unverified organisation cannot use the portal", async () => {
    await expect(asOwner((tx) => em.dashboard(tx, OWNER, orgId, NOW))).rejects.toThrow("not_verified");
    await expect(asOwner((tx) => em.invite(tx, OWNER, orgId, { email: "emp@example.test", role: "employee" }, NOW))).rejects.toThrow("not_verified");
    await as(COMP, ["compliance_admin"], (tx) => adm.decideOrganisation(tx, { userId: COMP, roles: ["compliance_admin"] } as never, orgId, "verified"));
    const dash = await asOwner((tx) => em.dashboard(tx, OWNER, orgId, NOW));
    expect(dash.role).toBe("owner");
    expect(dash.counts.employees).toBe(0);
  });

  it("outsiders see nothing and cannot act on the organisation", async () => {
    await expect(asOut((tx) => em.dashboard(tx, OUT, orgId, NOW))).rejects.toThrow("forbidden");
    await expect(asOut((tx) => em.invite(tx, OUT, orgId, { email: "x@example.test", role: "employee" }, NOW))).rejects.toThrow("forbidden");
    expect(await asOut((tx) => em.myEmployerOrgs(tx, OUT))).toEqual([]);
  });

  it("HR invites an employee, who accepts; duplicates and strangers are refused", async () => {
    const inv = await asOwner((tx) => em.invite(tx, OWNER, orgId, { email: "EMP@example.test", role: "employee" }, NOW));
    await expect(asOwner((tx) => em.invite(tx, OWNER, orgId, { email: "emp@example.test", role: "employee" }, NOW))).rejects.toThrow("duplicate");
    expect(await asOut((tx) => em.myInvitations(tx, NOW))).toEqual([]);
    await expect(asOut((tx) => em.acceptInvitation(tx, OUT, inv.id))).rejects.toThrow();
    const mine = await asEmp((tx) => em.myInvitations(tx, NOW));
    expect(mine.map((i) => i.orgName)).toEqual(["Pars Tech"]);
    await asEmp((tx) => em.acceptInvitation(tx, EMP, inv.id));
    const ms = await asEmp((tx) => em.myMemberships(tx, EMP));
    expect(ms).toHaveLength(1);
    expect(ms[0]).toMatchObject({ role: "employee", consentAt: null });
    empMemberId = ms[0]!.id;
    await expect(asOwner((tx) => em.invite(tx, OWNER, orgId, { email: "emp@example.test", role: "employee" }, NOW))).rejects.toThrow("already_member");
    await expect(asEmp((tx) => em.acceptInvitation(tx, EMP, inv.id))).rejects.toThrow();
  });

  it("an employee cannot act as HR, and HR cannot change the owner or give consent for someone", async () => {
    await expect(asEmp((tx) => em.listMembers(tx, EMP, orgId))).rejects.toThrow("forbidden");
    const members = await asOwner((tx) => em.listMembers(tx, OWNER, orgId));
    const ownerRow = members.find((m) => m.role === "owner")!;
    await expect(asOwner((tx) => em.changeMemberRole(tx, OWNER, orgId, ownerRow.id, "employee"))).rejects.toThrow("forbidden");
    await expect(asOwner((tx) => em.setSharingConsent(tx, OWNER, empMemberId, true, NOW))).rejects.toThrow("not_found");
  });

  it("permits are tracked with expiry states and reminders are sent once per threshold", async () => {
    await asOwner((tx) => em.addPermit(tx, OWNER, orgId, { memberId: empMemberId, permitType: "work_permit", countryCode: "de", expiresOn: "2027-01-25" }));
    await asOwner((tx) => em.addPermit(tx, OWNER, orgId, { memberId: empMemberId, permitType: "passport", countryCode: "IR", expiresOn: "2029-06-01" }));
    const members = await asOwner((tx) => em.listMembers(tx, OWNER, orgId));
    await expect(asOwner((tx) => em.addPermit(tx, OWNER, orgId, { memberId: members.find((m) => m.role === "owner")!.id, permitType: "visa", countryCode: "CA", expiresOn: "2027-03-01" }))).rejects.toThrow("not_employee");
    const permits = await asOwner((tx) => em.listPermits(tx, OWNER, orgId, NOW));
    expect(permits.map((p) => p.state)).toEqual(["within30", "ok"]);
    expect((await asEmp((tx) => em.myPermits(tx, EMP, NOW)))[0]?.daysLeft).toBe(24);
    const mails: em.ReminderMail[] = [];
    const r1 = await as(ADMIN, ["platform_admin"], (tx) => em.sendExpiryReminders(tx, async (m) => { mails.push(m); }, NOW));
    expect(r1).toEqual({ checked: 1, sent: 1 });
    expect(mails.map((m) => m.to).sort()).toEqual(["emp@example.test", "hr@example.test"]);
    const r2 = await as(ADMIN, ["platform_admin"], (tx) => em.sendExpiryReminders(tx, async (m) => { mails.push(m); }, NOW));
    expect(r2.sent).toBe(0);
    expect(await asEmp((tx) => em.unreadCount(tx, EMP))).toBe(1);
  });

  it("HR sees an employee's case only after the employee consents, and loses it on withdrawal", async () => {
    const c = await as(ADMIN, ["platform_admin"], (tx) => cs.openCase(tx, admin, { clientEmail: "emp@example.test", countryIso: "DE" }));
    await as(ADMIN, ["platform_admin"], (tx) => em.linkCaseToOrganisation(tx, admin, c.id, orgId));
    expect(await asOwner((tx) => em.sharedCases(tx, OWNER, orgId))).toEqual([]);
    await asEmp((tx) => em.setSharingConsent(tx, EMP, empMemberId, true, NOW));
    expect((await asOwner((tx) => em.sharedCases(tx, OWNER, orgId))).map((x) => x.id)).toEqual([c.id]);
    await asEmp((tx) => em.setSharingConsent(tx, EMP, empMemberId, false, NOW));
    expect(await asOwner((tx) => em.sharedCases(tx, OWNER, orgId))).toEqual([]);
    const c2 = await as(ADMIN, ["platform_admin"], (tx) => cs.openCase(tx, admin, { clientEmail: "emp2@example.test", countryIso: "CA" }));
    await expect(as(ADMIN, ["platform_admin"], (tx) => em.linkCaseToOrganisation(tx, admin, c2.id, orgId))).rejects.toThrow("not_employee");
  });

  it("corporate invoices are visible to HR only once issued", async () => {
    await expect(asOwner((tx) => em.createOrgInvoice(tx, { userId: OWNER, roles: ["client"] } as never, orgId, { currency: "EUR", items: [{ description: "Fee", quantity: 1, unitAmount: 100 }] }))).rejects.toThrow(/invoice:manage/);
    const inv = await as(ADMIN, ["platform_admin"], (tx) => em.createOrgInvoice(tx, admin, orgId, { currency: "eur", taxRate: 0.1, items: [{ description: "Work permit filing", quantity: 2, unitAmount: 150 }] }));
    expect(await asOwner((tx) => em.orgInvoices(tx, OWNER, orgId))).toEqual([]);
    await as(ADMIN, ["platform_admin"], (tx) => em.issueInvoice(tx, admin, inv.id, 14, NOW));
    const bills = await asOwner((tx) => em.orgInvoices(tx, OWNER, orgId));
    expect(bills).toHaveLength(1);
    expect(bills[0]).toMatchObject({ status: "issued", total: "330.00", currency: "EUR" });
    await expect(asOut((tx) => em.orgInvoices(tx, OUT, orgId))).rejects.toThrow("forbidden");
  });

  it("an employee can leave; the owner cannot", async () => {
    await asEmp((tx) => em.leaveOrganisation(tx, EMP, empMemberId));
    expect(await asEmp((tx) => em.myMemberships(tx, EMP))).toEqual([]);
    const ownerMember = (await asOwner((tx) => em.myMemberships(tx, OWNER)))[0]!;
    await expect(asOwner((tx) => em.leaveOrganisation(tx, OWNER, ownerMember.id))).rejects.toThrow("forbidden");
  });
});
