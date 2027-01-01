"use server";
import { dbMessages } from "@/i18n/base-messages";
import { field, numeric, perform } from "@/lib/server/form-action";
import * as ap from "@/modules/appointments/service";
import * as registry from "@/modules/compliance/registry";
import * as fin from "@/modules/finance/service";
import { requireFinance } from "@/modules/employer/service";
import { gatewayFromEnv } from "@/modules/payments/gateway";
import { isSettingKey, setSetting, SETTINGS } from "@/modules/platform/settings";
import * as tr from "@/modules/platform/translations";
import { ASSISTANTS, routeResearch, translate } from "@/modules/ai/assistants";
import { llmFromEnv } from "@/modules/ai/llm";
import { assertCan } from "@/lib/rbac/permissions";

const pair = (f: FormData, k: string) => ({ fa: field(f, `${k}Fa`), en: field(f, `${k}En`) });

// ---------- Appointments ----------
export async function appointmentAction(f: FormData) {
  await perform(f, (tx, a) => {
    assertCan(a.roles, "appointment:manage");
    return ap.setStatus(tx, a.userId, field(f, "id"), field(f, "status") as ap.AppointmentStatus, field(f, "meetingUrl") || null);
  });
}

// ---------- Money ----------
export async function requestRefundAction(f: FormData) {
  await perform(f, async (tx, a) => void (await fin.requestRefund(tx, a, { paymentId: field(f, "paymentId"), amount: Number(numeric(field(f, "amount"))), reason: field(f, "reason") })));
}
export async function decideRefundAction(f: FormData) {
  await perform(f, (tx, a) => fin.decideRefund(tx, a, field(f, "id"), field(f, "decision") === "approve"));
}
export async function completeRefundAction(f: FormData) {
  await perform(f, (tx, a) => fin.completeRefund(tx, a, field(f, "id"), field(f, "reference")));
}
export async function commissionAction(f: FormData) {
  await perform(f, (tx, a) => fin.settleCommission(tx, a, field(f, "id"), field(f, "status") === "paid_out" ? "paid_out" : "void"));
}
export async function addServiceAction(f: FormData) {
  await perform(f, async (tx, a) => void (await fin.addCatalogueService(tx, a, { slug: field(f, "slug"), title: pair(f, "title"), description: pair(f, "description"), isRegulatedAdvice: field(f, "regulated") === "on" })));
}
export async function addPlanAction(f: FormData) {
  const lines = (k: string) => field(f, k).split("\n").map((s) => s.trim()).filter(Boolean);
  const fa = lines("featuresFa"), en = lines("featuresEn");
  await perform(f, async (tx, a) => void (await fin.addPlan(tx, a, {
    serviceId: field(f, "serviceId") || null, audience: field(f, "audience"), name: pair(f, "name"), amount: numeric(field(f, "amount")), currency: field(f, "currency"), interval: field(f, "interval"),
    features: Array.from({ length: Math.max(fa.length, en.length) }, (_, i) => ({ fa: fa[i] ?? en[i]!, en: en[i] ?? fa[i]! })),
  })));
}
export async function setActiveAction(f: FormData) {
  await perform(f, (tx, a) => fin.setActive(tx, a, field(f, "kind") === "service" ? "service" : "plan", field(f, "id"), field(f, "active") === "1"));
}
export async function addRateAction(f: FormData) {
  await perform(f, (tx, a) => fin.addExchangeRate(tx, a, { base: field(f, "base"), quote: field(f, "quote"), rate: numeric(field(f, "rate")), source: field(f, "source") }));
}
export async function startSubscriptionAction(f: FormData) {
  const [kind, id] = field(f, "subscriber").split(":");
  await perform(f, async (tx, a) => void (await fin.startSubscription(tx, a, { planId: field(f, "planId"), professionalId: kind === "pro" ? id : null, organisationId: kind === "org" ? id : null })));
}
export async function cancelSubscriptionAction(f: FormData) {
  await perform(f, (tx, a) => fin.cancelSubscription(tx, a, field(f, "id"), field(f, "when") !== "now"));
}
export async function reconcileAction(f: FormData) {
  await perform(f, async (tx, a) => {
    requireFinance(a);
    await fin.reconcile(tx, gatewayFromEnv());
  });
}
export async function markReconciledAction(f: FormData) {
  await perform(f, (tx, a) => fin.markReconciled(tx, a, field(f, "id")));
}
export async function billAppointmentAction(f: FormData) {
  await perform(f, async (tx, a) => void (await fin.billAppointment(tx, a, field(f, "id"))));
}

// ---------- Compliance ----------
export async function openIncidentAction(f: FormData) {
  await perform(f, async (tx, a) => void (await registry.openIncident(tx, a, {
    title: field(f, "title"), severity: field(f, "severity") as "low", description: field(f, "description"), personalDataAffected: field(f, "personalData") === "on",
    // The form's time is Tehran time (UTC+03:30, no daylight saving).
    detectedAt: field(f, "detectedAt") ? new Date(`${field(f, "detectedAt")}:00+03:30`) : new Date(),
  })));
}
export async function updateIncidentAction(f: FormData) {
  await perform(f, (tx, a) => registry.updateIncident(tx, a, field(f, "id"), { status: field(f, "status"), note: field(f, "note") }));
}
export async function placeHoldAction(f: FormData) {
  await perform(f, async (tx, a) => void (await registry.placeHold(tx, a, { email: field(f, "email"), reason: field(f, "reason") })));
}
export async function releaseHoldAction(f: FormData) {
  await perform(f, (tx, a) => registry.releaseHold(tx, a, field(f, "id")));
}
export async function retentionAction(f: FormData) {
  await perform(f, (tx, a) => registry.setRetention(tx, a, { entityType: field(f, "entityType"), retentionDays: Number(numeric(field(f, "days"))), legalBasis: field(f, "legalBasis") }));
}
export async function complianceReviewAction(f: FormData) {
  await perform(f, async (tx, a) => void (await registry.addReview(tx, a, { subjectType: field(f, "subjectType"), outcome: field(f, "outcome"), findings: field(f, "findings"), nextReviewDue: field(f, "nextReviewDue") })));
}

// ---------- Settings, texts, assistants ----------
export async function settingsAction(f: FormData) {
  await perform(f, async (tx, a) => {
    for (const key of field(f, "keys").split(",").filter(isSettingKey)) {
      const kind = SETTINGS[key].kind;
      const raw = field(f, key);
      await setSetting(tx, a, key, kind === "bool" ? raw === "on" : kind === "percent" ? Math.round(Number(numeric(raw) || "0") * 100) / 10000 : raw);
    }
  });
}
export async function assistantsOnOffAction(f: FormData) {
  await perform(f, (tx, a) => setSetting(tx, a, "public.ai_disabled", ASSISTANTS.filter((k) => field(f, k) !== "on")));
}
export async function saveTextAction(f: FormData) {
  const locale = field(f, "textLocale") === "en" ? "en" : "fa";
  await perform(f, async (tx, a) => tr.saveTranslation(tx, a, await dbMessages(locale), { key: field(f, "key"), locale, value: field(f, "value") }));
}
export async function removeTextAction(f: FormData) {
  await perform(f, (tx, a) => tr.removeTranslation(tx, a, field(f, "id")));
}
export async function researchAction(f: FormData) {
  await perform(f, async (tx, a) => `/admin/assistants?run=${await routeResearch(tx, a, { iso: field(f, "iso"), question: field(f, "question"), locale: field(f, "locale") }, llmFromEnv())}`);
}
export async function translateAction(f: FormData) {
  await perform(f, async (tx, a) => `/admin/assistants?run=${await translate(tx, a, { text: field(f, "text"), to: field(f, "to"), locale: field(f, "locale") }, llmFromEnv())}`);
}
