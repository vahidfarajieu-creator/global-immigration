"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { staffActionPrincipal } from "@/lib/server/session";
import { requireFinance } from "@/modules/employer/service";
import { getSetting } from "@/modules/platform/settings";
import * as pay from "@/modules/payments/service";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const loc = (f: FormData) => (/^[a-z]{2}$/.test(s(f, "locale")) ? s(f, "locale") : "fa");

async function run(f: FormData, op: (tx: Parameters<Parameters<typeof asCurrentUser>[0]>[0], a: { userId: string; roles: readonly never[] }) => Promise<unknown>) {
  const p = await staffActionPrincipal();
  let error: string | null = null;
  try {
    await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles as never }));
  } catch (e) {
    if (e instanceof pay.PaymentError) error = e.code;
    else if (e instanceof ForbiddenError) error = "forbidden";
    else if (e instanceof ZodError) error = "invalid_input";
    else throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/${loc(f)}/admin/invoices?${error ? `error=${error}` : "ok=1"}`);
}

export async function createInvoiceAction(f: FormData) {
  await run(f, async (tx, a) => pay.createClientInvoice(tx, a, {
    taxRate: await getSetting(tx, "finance.tax_rate"),
    email: s(f, "email"), currency: s(f, "currency"), description: s(f, "description"), amount: s(f, "amount").replace(/[,٬]/g, ""), issue: s(f, "issue") === "on",
  }));
}

export async function offlinePaymentAction(f: FormData) {
  await run(f, (tx, a) => {
    requireFinance(a);
    return pay.recordOfflinePayment(tx, a.userId, { invoiceId: s(f, "invoiceId"), amount: Number(s(f, "amount").replace(/[,٬]/g, "")), reference: s(f, "reference") });
  });
}
