import { sql } from "drizzle-orm";
import { assertCan, can } from "@/lib/rbac/permissions";
import type { DbLike } from "@/modules/identity/types";
import type { Actor } from "./settings";

/** Report figures are counted live from the database for the chosen dates (Tehran days). Nothing is estimated. */
export interface Period { from: string; to: string }
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function period(from?: string, to?: string, now = new Date()): Period {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tehran" }).format(now);
  const ago = new Date(`${today}T00:00:00Z`);
  ago.setUTCDate(ago.getUTCDate() - 29);
  const t = to && DAY.test(to) && !Number.isNaN(Date.parse(to)) ? to : today;
  const f = from && DAY.test(from) && !Number.isNaN(Date.parse(from)) ? from : ago.toISOString().slice(0, 10);
  return f <= t ? { from: f, to: t } : { from: t, to: f };
}
export type Row = { label: string; value: number; extra?: string };
const rows = async (db: DbLike, q: ReturnType<typeof sql>) =>
  ((await db.execute(q)) as unknown as { label: string | null; value: string | number; extra?: string | null }[]).map((r) => ({ label: r.label ?? "", value: Number(r.value), ...(r.extra ? { extra: r.extra } : {}) }));

export const REPORTS = ["accounts", "cases", "case_countries", "appointments", "enquiries", "checks", "documents", "ai", "pages", "revenue", "invoices", "refunds", "commissions", "tax"] as const;
export type ReportKey = (typeof REPORTS)[number];
const FINANCE: readonly ReportKey[] = ["revenue", "invoices", "refunds", "commissions", "tax"];

/** Finance staff see money reports only; platform staff see all of them. */
export function reportsFor(actor: Actor): readonly ReportKey[] {
  const platform = actor.roles.some((r) => r === "super_admin" || r === "platform_admin" || r === "compliance_admin");
  return platform ? REPORTS : can(actor.roles, "report:read") ? FINANCE : [];
}

export async function report(db: DbLike, actor: Actor, key: ReportKey, p: Period): Promise<Row[]> {
  assertCan(actor.roles, "report:read");
  if (!reportsFor(actor).includes(key)) return [];
  const within = (col: string) => sql`(${sql.raw(col)} at time zone 'Asia/Tehran')::date between ${p.from}::date and ${p.to}::date`;
  switch (key) {
    case "accounts": return rows(db, sql`select r.key::text as label, count(*) as value from users u join user_roles ur on ur.user_id = u.id join roles r on r.id = ur.role_id where ${within("u.created_at")} group by 1 order by 2 desc`);
    case "cases": return rows(db, sql`select status::text as label, count(*) as value from cases where deleted_at is null and ${within("created_at")} group by 1 order by 2 desc`);
    case "case_countries": return rows(db, sql`select co.iso_code as label, count(*) as value from cases c join countries co on co.id = c.destination_country_id where c.deleted_at is null and ${within("c.created_at")} group by 1 order by 2 desc`);
    case "appointments": return rows(db, sql`select status::text as label, count(*) as value from appointments where ${within("starts_at")} group by 1 order by 2 desc`);
    case "enquiries": return rows(db, sql`select topic as label, count(*) as value from contact_enquiries where ${within("created_at")} group by 1 order by 2 desc`);
    case "checks": return rows(db, sql`select co.iso_code as label, count(*) as value from assessments a join countries co on co.id = a.destination_country_id where ${within("a.created_at")} group by 1 order by 2 desc`);
    case "documents": return rows(db, sql`select status::text as label, count(*) as value from documents where deleted_at is null and ${within("created_at")} group by 1 order by 2 desc`);
    case "ai": return rows(db, sql`select c.assistant::text as label, count(*) as value from ai_messages m join ai_conversations c on c.id = m.conversation_id where m.role = 'assistant' and ${within("m.created_at")} group by 1 order by 2 desc`);
    case "pages": return rows(db, sql`select path as label, sum(views) as value from page_views where day between ${p.from}::date and ${p.to}::date group by 1 order by 2 desc limit 30`);
    case "revenue": return rows(db, sql`select currency as label, sum(amount) as value, currency as extra from payments where status in ('succeeded','partially_refunded','refunded') and ${within("verified_at")} group by currency order by 2 desc`);
    case "invoices": return rows(db, sql`select status::text || ' · ' || currency as label, sum(total) as value, currency as extra from invoices where status <> 'draft' and ${within("issued_at")} group by status, currency order by 1`);
    case "refunds": return rows(db, sql`select r.status::text || ' · ' || p.currency as label, sum(r.amount) as value, p.currency as extra from refunds r join payments p on p.id = r.payment_id where ${within("r.created_at")} group by r.status, p.currency order by 1`);
    case "commissions": return rows(db, sql`select status || ' · ' || currency as label, sum(amount) as value, currency as extra from commissions where ${within("created_at")} group by status, currency order by 1`);
    case "tax": return rows(db, sql`select tax_type || ' · ' || i.currency as label, sum(t.tax_amount) as value, i.currency as extra from tax_records t join invoices i on i.id = t.invoice_id where t.period_date between ${p.from}::date and ${p.to}::date group by tax_type, i.currency order by 1`);
  }
}

/** CSV that Excel opens correctly with Persian text. Cells that look like formulas are defused. */
export function toCsv(header: readonly string[], body: readonly (readonly (string | number | null | undefined)[])[]) {
  const cell = (v: string | number | null | undefined) => {
    let s = v == null ? "" : String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + [header, ...body].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Live work queue for the staff home page. Each figure links to the page where it is handled. */
export async function workQueue(db: DbLike, actor: Actor) {
  const platform = reportsFor(actor).length === REPORTS.length;
  const finance = can(actor.roles, "invoice:manage") || actor.roles.includes("platform_admin") || actor.roles.includes("super_admin");
  const office = platform || actor.roles.includes("caseworker");
  const one = async (q: ReturnType<typeof sql>) => Number(((await db.execute(q)) as unknown as { n: string | number }[])[0]?.n ?? 0);
  const out: { key: string; n: number; href: string }[] = [];
  const add = async (on: boolean, key: string, href: string, q: ReturnType<typeof sql>) => { if (on) out.push({ key, href, n: await one(q) }); };
  await add(can(actor.roles, "user:manage"), "enquiries", "/enquiries", sql`select count(*) as n from contact_enquiries where status = 'new'`);
  await add(office, "support", "/messages", sql`select count(*) as n from conversations c where c.kind in ('support','employer') and c.closed_at is null and c.last_message_at is not null
    and not app_user_is_staff((select m.sender_id from messages m where m.conversation_id = c.id order by m.created_at desc limit 1))`);
  await add(office, "openCases", "/cases", sql`select count(*) as n from cases where deleted_at is null and status <> 'closed'`);
  await add(office, "overdueDeadlines", "/cases", sql`select count(*) as n from case_deadlines where met_at is null and due_at < now()`);
  await add(can(actor.roles, "appointment:manage"), "appointments", "/appointments", sql`select count(*) as n from appointments where status in ('requested','confirmed') and starts_at between now() and now() + interval '7 days'`);
  await add(platform, "documents", "/documents", sql`select count(*) as n from documents where deleted_at is null and status in ('available','under_review') and case_id is not null`);
  await add(can(actor.roles, "professional:verify"), "professionals", "/professionals", sql`select count(*) as n from professionals where deleted_at is null and status = 'under_verification'`);
  await add(can(actor.roles, "org:verify"), "organisations", "/organisations", sql`select count(*) as n from organisations where deleted_at is null and status = 'pending_verification'`);
  await add(actor.roles.some((r) => ["super_admin", "platform_admin", "compliance_admin", "content_editor"].includes(r)), "contentReview", "/content", sql`select count(*) as n from article_versions where status = 'in_review'`);
  await add(actor.roles.some((r) => ["super_admin", "platform_admin", "compliance_admin", "content_editor"].includes(r)), "routeReview", "/countries", sql`select count(*) as n from route_versions where status = 'in_review'`);
  await add(can(actor.roles, "ai:review"), "aiReview", "/ai-review", sql`select count(*) as n from ai_review_queue where status = 'pending'`);
  await add(can(actor.roles, "data_request:handle"), "dataRequests", "/data-requests", sql`select count(*) as n from data_requests where status in ('received','identity_check','in_progress')`);
  await add(finance, "unpaid", "/invoices", sql`select count(*) as n from invoices where status in ('issued','partially_paid')`);
  await add(finance, "refunds", "/refunds", sql`select count(*) as n from refunds where status in ('requested','approved')`);
  await add(can(actor.roles, "compliance:manage"), "incidents", "/compliance", sql`select count(*) as n from incident_records where status in ('open','contained')`);
  return out;
}
