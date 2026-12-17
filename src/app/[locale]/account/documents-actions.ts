"use server";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import type { FormState } from "@/components/forms/action-form";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { fileDeps } from "@/lib/server/files/deps";
import { rateLimit } from "@/lib/rate-limit";
import { currentPrincipal } from "@/lib/server/session";
import * as ds from "@/modules/documents/service";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

/** Upload from the client's documents page or from a document request on a case. */
export async function uploadAction(_: FormState, f: FormData): Promise<FormState> {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  if (!rateLimit(`upload:${p.userId}`, 20, 60 * 60_000).allowed) return { error: "rate_limited" };
  const file = f.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "empty" };
  if (file.size > 20 * 1024 * 1024) return { error: "too_large" };
  const data = Buffer.from(await file.arrayBuffer());
  try {
    await asCurrentUser((tx) =>
      ds.uploadMyDocument(tx, { userId: p.userId, roles: p.roles }, fileDeps(), {
        title: s(f, "title"), documentType: s(f, "documentType") as "other", caseId: s(f, "caseId"), requestId: s(f, "requestId"), documentId: s(f, "documentId"),
      }, { name: file.name, data }),
    );
  } catch (e) {
    if (e instanceof ds.DocumentError) return { error: e.code };
    if (e instanceof ZodError) return { error: "invalid_input" };
    if (e instanceof ForbiddenError) return { error: "forbidden" };
    throw e;
  }
  revalidatePath("/", "layout");
  return { done: true };
}

export async function deleteDocumentAction(f: FormData) {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  const back = s(f, "back").startsWith("/") ? s(f, "back").split("?")[0]! : "/";
  let code = "ok=1";
  try {
    await asCurrentUser((tx) => ds.deleteMyDocument(tx, { userId: p.userId, roles: p.roles }, s(f, "id")));
  } catch (e) {
    if (e instanceof ds.DocumentError) code = `error=${e.code}`;
    else throw e;
  }
  revalidatePath("/", "layout");
  const { redirect } = await import("next/navigation");
  redirect(`${back}?${code}`);
}
