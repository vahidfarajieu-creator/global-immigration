import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import type { RoleKey } from "@/lib/rbac/roles";
import * as el from "@/modules/eligibility/service";
import * as em from "@/modules/employer/service";
import type { DbLike } from "@/modules/identity/types";
import * as intel from "@/modules/intelligence/service";
import * as msg from "@/modules/messaging/service";
import * as jobs from "@/modules/platform/jobs";
import { appDb, createUser, hasDb, resetDatabase, seedRoles } from "./helpers";

const U = { client: randomUUID(), pro: randomUUID(), hr: randomUUID(), employee: randomUUID(), admin: randomUUID(), editor: randomUUID(), comp: randomUUID() };
const ID = { client: randomUUID(), empClient: randomUUID(), pro: randomUUID(), org: randomUUID(), org2: randomUUID(), country: randomUUID(), reg: randomUUID() };
const NOW = new Date("2027-01-10T06:00:00Z");

describe.skipIf(!hasDb)("scheduled jobs and employer checks", () => {
  let owner: postgres.Sql;
  let app: ReturnType<typeof appDb>;
  const as = <T,>(userId: string | null, roles: RoleKey[], fn: (tx: DbLike) => Promise<T>) => withRequestContext(app.db, { userId, roles }, (tx) => fn(tx as unknown as DbLike));
  const system = <T,>(fn: (tx: DbLike) => Promise<T>) => as(null, ["platform_admin", "compliance_admin"], fn);
  const box = () => { const out: jobs.JobMail[] = []; return { out, send: async (m: jobs.JobMail) => void out.push(m) }; };

  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    for (const [k, role] of [["client", "client"], ["pro", undefined], ["hr", undefined], ["employee", "client"], ["admin", "platform_admin"], ["editor", "content_editor"], ["comp", "compliance_admin"]] as const) {
      await createUser(owner, U[k], `${k}@example.test`, role);
      await owner`insert into profiles (user_id, display_name) values (${U[k]}, ${k}) on conflict do nothing`;
    }
    await owner`update users set status = 'active'`;
    await owner`insert into currencies (code, name, minor_units) values ('CAD', '{"en":"CAD"}', 2)`;
    await owner`insert into countries (id, iso_code, region, default_currency) values (${ID.country}, 'CA', 'north_america', 'CAD')`;
    await owner`insert into clients (id, user_id) values (${ID.client}, ${U.client}), (${ID.empClient}, ${U.employee})`;
    await owner`insert into professionals (id, user_id, slug, status, is_published, verified_at, verified_by) values (${ID.pro}, ${U.pro}, 'pro-x', 'verified', true, now(), ${U.comp})`;
    await owner`insert into organisations (id, type, legal_name, status, country_code) values (${ID.org}, 'employer', 'Acme', 'verified', 'IR'), (${ID.org2}, 'employer', 'Other', 'verified', 'IR')`;
    await owner`insert into organisation_members (organisation_id, user_id, member_role, employee_sharing_consent_at) values (${ID.org}, ${U.hr}, 'owner', null), (${ID.org}, ${U.employee}, 'employee', now())`;
    app = appDb();
    // Two published routes of different kinds, each with one rule.
    for (const [slug, category, key] of [["work-x", "work", "has_job_offer"], ["study-x", "study", "has_university_admission"]] as const) {
      const E = { userId: U.editor, roles: ["content_editor"] as const }, C = { userId: U.comp, roles: ["compliance_admin"] as const };
      const r = await as(U.editor, ["content_editor"], (tx) => intel.createRoute(tx, E, { iso: "CA", slug, category, officialName: `Synthetic ${slug}` }));
      await as(U.editor, ["content_editor"], (tx) => el.addRule(tx, E, { versionId: r.version.id, answerKey: key, operator: "eq", value: "yes", groupKey: "g", explanation: { en: "x", fa: "x" } }));
      const s = await as(U.editor, ["content_editor"], (tx) => intel.addSource(tx, E, { versionId: r.version.id, type: "government_guidance", title: "Synthetic", url: `https://www.canada.ca/${slug}`, publisher: "Synthetic" }));
      await as(U.editor, ["content_editor"], (tx) => intel.submitVersion(tx, E, r.version.id));
      await as(U.comp, ["compliance_admin"], (tx) => intel.verifySource(tx, C, s.id, "verified"));
      await as(U.comp, ["compliance_admin"], (tx) => intel.verifyAndPublish(tx, C, r.version.id, "ok"));
    }
  }, 60_000);
  afterAll(async () => { await app?.client.end(); await owner?.end(); });

  it("asks for the goal when a country has several kinds of route, and checks only that kind", async () => {
    expect(await as(null, [], (tx) => el.questionsForCountry(tx, "CA"))).toContain("objective");
    const run = (answers: Record<string, unknown>) => as(U.client, ["client"], async (tx) => el.getAssessment(tx, await el.runAssessment(tx, { userId: U.client, anonTokenHash: null }, { iso: "CA", locale: "en", answers })));
    expect((await run({ objective: "study" }))!.results).toHaveLength(1);
    expect((await run({ objective: "family" }))!.results).toHaveLength(2); // nothing of that kind: show what there is
    expect((await run({}))!.results).toHaveLength(2);
  });

  it("lets HR check an employee without putting it on anyone's own account", async () => {
    const who = { userId: U.hr, anonTokenHash: null };
    const id = await as(U.hr, [], (tx) => el.runAssessment(tx, who, { iso: "CA", locale: "fa", answers: { objective: "work", has_job_offer: "yes" }, organisation: { id: ID.org, subjectLabel: "علی" } }));
    expect(await as(U.hr, [], (tx) => el.getAssessment(tx, id))).toMatchObject({ subjectLabel: "علی", orgName: "Acme", organisationId: ID.org });
    expect((await as(U.hr, [], (tx) => el.orgAssessments(tx, ID.org))).map((a) => a.id)).toEqual([id]);
    expect(await as(U.employee, ["client"], (tx) => el.getAssessment(tx, id))).toBeNull();
    expect(await as(U.employee, ["client"], (tx) => el.orgAssessments(tx, ID.org))).toEqual([]);
    // Not for another organisation, and not for an ordinary employee.
    await expect(as(U.hr, [], (tx) => el.runAssessment(tx, who, { iso: "CA", locale: "fa", answers: {}, organisation: { id: ID.org2, subjectLabel: "" } }))).rejects.toThrow("not_found");
    await expect(as(U.employee, ["client"], (tx) => el.runAssessment(tx, { userId: U.employee, anonTokenHash: null }, { iso: "CA", locale: "fa", answers: {}, organisation: { id: ID.org, subjectLabel: "" } }))).rejects.toThrow("not_found");
  });

  it("shows HR the missing documents of shared cases only", async () => {
    const shared = randomUUID(), priv = randomUUID();
    await owner`insert into cases (id, reference, client_id, destination_country_id, status, organisation_id) values (${shared}, 'GI-S', ${ID.empClient}, ${ID.country}, 'document_collection', ${ID.org}), (${priv}, 'GI-P', ${ID.client}, ${ID.country}, 'document_collection', null)`;
    await owner`insert into document_requests (case_id, requested_from_client_id, document_type, requested_by, status) values (${shared}, ${ID.empClient}, 'passport', ${U.admin}, 'requested'), (${priv}, ${ID.client}, 'passport', ${U.admin}, 'requested')`;
    expect((await as(U.hr, [], (tx) => em.openDocumentRequests(tx, U.hr, ID.org))).map((r) => r.reference)).toEqual(["GI-S"]);
    await expect(as(U.employee, ["client"], (tx) => em.openDocumentRequests(tx, U.employee, ID.org))).rejects.toThrow();
  });

  it("reminds an adviser about an ending licence once per step", async () => {
    await owner`insert into registrations (id, professional_id, country_code, regulator_name, registration_number) values (${ID.reg}, ${ID.pro}, 'CA', 'CICC', 'R1')`;
    await owner`insert into professional_jurisdictions (professional_id, country_id, registration_id, verified_at, verified_by, valid_to) values (${ID.pro}, ${ID.country}, ${ID.reg}, now(), ${U.comp}, '2027-02-20')`;
    const b = box();
    expect(await system((tx) => jobs.licenceReminders(tx, b.send, NOW))).toEqual({ checked: 1, sent: 1 });
    expect((await system((tx) => jobs.licenceReminders(tx, b.send, NOW))).sent).toBe(0);
    expect((await system((tx) => jobs.licenceReminders(tx, b.send, new Date("2027-02-14T06:00:00Z")))).sent).toBe(1);
    expect(b.out.map((m) => m.to)).toEqual(["pro@example.test", "pro@example.test"]);
    expect((await as(U.pro, ["immigration_professional"], (tx) => em.myNotifications(tx, U.pro))).map((n) => n.templateKey)).toEqual(["licence_expiry", "licence_expiry"]);
  });

  it("reminds both sides of a confirmed consultation, once", async () => {
    await owner`insert into appointments (professional_id, client_id, starts_at, ends_at, status) values (${ID.pro}, ${ID.client}, '2027-01-10T12:00:00Z', '2027-01-10T12:30:00Z', 'confirmed'), (${ID.pro}, ${ID.client}, '2027-01-10T14:00:00Z', '2027-01-10T14:30:00Z', 'requested')`;
    const b = box();
    expect(await system((tx) => jobs.appointmentReminders(tx, b.send, NOW))).toEqual({ checked: 1, sent: 2 });
    expect((await system((tx) => jobs.appointmentReminders(tx, b.send, NOW))).sent).toBe(0);
    expect(b.out.map((m) => m.to).sort()).toEqual(["client@example.test", "pro@example.test"]);
  });

  it("emails about unread messages after an hour, without the text, and only once", async () => {
    await as(U.client, ["client"], (tx) => msg.startConversation(tx, U.client, { kind: "enquiry", professionalId: ID.pro, subject: "محرمانه", body: "راز من" }));
    const b = box(), later = new Date(Date.now() + 2 * 3_600_000);
    expect((await system((tx) => jobs.unreadMessageEmails(tx, b.send, new Date()))).people).toBe(0);
    expect((await system((tx) => jobs.unreadMessageEmails(tx, b.send, later))).people).toBe(1);
    expect((await system((tx) => jobs.unreadMessageEmails(tx, b.send, later))).people).toBe(0);
    expect(b.out).toHaveLength(1);
    expect(b.out[0]).toMatchObject({ to: "pro@example.test" });
    expect(`${b.out[0]!.subject} ${b.out[0]!.text}`).not.toMatch(/راز|محرمانه(?!\S*گی)\s*:/);
  });
});
