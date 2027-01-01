"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { staffActionPrincipal } from "@/lib/server/session";
import * as ai from "@/modules/ai/service";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

export async function reviewAction(f: FormData) {
  const p = await staffActionPrincipal();
  const locale = /^[a-z]{2}$/.test(s(f, "locale")) ? s(f, "locale") : "fa";
  if (!can(p.roles, "ai:review")) redirect(`/${locale}/forbidden`);
  const decision = s(f, "decision") as "approved" | "corrected" | "rejected" | "escalated";
  let error = "";
  if (!["approved", "corrected", "rejected", "escalated"].includes(decision)) error = "invalid_input";
  else {
    try {
      await asCurrentUser((tx) => ai.decideReview(tx, p.userId, s(f, "id"), decision, s(f, "corrected")));
    } catch (e) {
      if (!(e instanceof ai.AiError)) throw e;
      error = e.code;
    }
  }
  revalidatePath("/", "layout");
  redirect(`/${locale}/admin/ai-review?${error ? `error=${error}` : "ok=1"}`);
}
