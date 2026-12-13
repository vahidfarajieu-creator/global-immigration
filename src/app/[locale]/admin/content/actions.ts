"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as cms from "@/modules/content/service";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal } from "@/lib/server/session";

async function actor(): Promise<cms.Actor> {
  const p = await currentPrincipal();
  if (!p) throw new Error("unauthenticated");
  return { userId: p.userId, roles: p.roles };
}

function str(form: FormData, k: string) {
  const v = form.get(k);
  return typeof v === "string" ? v : "";
}

export async function createArticleAction(form: FormData) {
  const a = await actor();
  const locale = str(form, "uiLocale");
  const row = await asCurrentUser((tx) => cms.createArticle(tx, a, { type: str(form, "type") as cms.ArticleType, slug: str(form, "slug") }));
  redirect(`/${locale}/admin/content/${row.id}`);
}

export async function saveDraftAction(form: FormData) {
  const a = await actor();
  const articleId = str(form, "articleId");
  await asCurrentUser((tx) =>
    cms.saveDraft(tx, a, {
      articleId,
      locale: str(form, "locale"),
      title: str(form, "title"),
      summary: str(form, "summary"),
      body: str(form, "body"),
      seoTitle: str(form, "seoTitle"),
      seoDescription: str(form, "seoDescription"),
    }),
  );
  revalidatePath(`/[locale]/admin/content/${articleId}`, "page");
}

export async function transitionAction(form: FormData) {
  const a = await actor();
  const versionId = str(form, "versionId");
  const op = str(form, "op");
  await asCurrentUser(async (tx) => {
    if (op === "submit") await cms.submitForReview(tx, a, versionId);
    else if (op === "return") await cms.returnToDraft(tx, a, versionId);
    else if (op === "publish") await cms.publish(tx, a, versionId);
    else throw new Error("unknown_op");
  });
  revalidatePath("/", "layout"); // published content appears on public pages immediately
}
