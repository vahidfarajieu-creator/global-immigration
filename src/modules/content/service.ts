import { and, desc, eq, inArray, max, sql } from "drizzle-orm";
import { z } from "zod";
import { articles, articleVersions } from "@/db/schema";
import { assertCan, can, ForbiddenError } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { LOCALE_CODES } from "@/i18n/locales";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

export interface Actor {
  userId: string;
  roles: readonly RoleKey[];
}

export const ARTICLE_TYPES = ["page", "knowledge", "news", "faq", "legal_policy", "service"] as const;
export type ArticleType = (typeof ARTICLE_TYPES)[number];

/** Fixed slugs that public routes depend on. Editors create these through the CMS. */
export const SYSTEM_PAGES = {
  page: ["home-intro", "about", "employer-solutions", "pricing-intro", "contact-intro"],
  legal_policy: ["privacy", "terms", "cookies", "complaints", "refunds"],
} as const;

const slugSchema = z.string().min(2).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug_format");

export const createArticleInput = z.object({ type: z.enum(ARTICLE_TYPES), slug: slugSchema });

export const draftInput = z.object({
  articleId: z.uuid(),
  locale: z.enum(LOCALE_CODES as [string, ...string[]]),
  title: z.string().trim().min(2).max(300),
  summary: z.string().trim().max(1000).optional().default(""),
  body: z.string().max(100_000),
  seoTitle: z.string().trim().max(70).optional().default(""),
  seoDescription: z.string().trim().max(170).optional().default(""),
});
export type DraftInput = z.input<typeof draftInput>;

export class ContentError extends Error {
  constructor(public readonly code: "not_found" | "invalid_state" | "duplicate_slug" | "self_review") {
    super(code);
  }
}

export async function createArticle(db: DbLike, actor: Actor, input: z.input<typeof createArticleInput>) {
  assertCan(actor.roles, "content:draft");
  const data = createArticleInput.parse(input);
  const existing = await db.select({ id: articles.id }).from(articles).where(and(eq(articles.type, data.type), eq(articles.slug, data.slug))).limit(1);
  if (existing.length) throw new ContentError("duplicate_slug");
  const [row] = await db.insert(articles).values({ type: data.type, slug: data.slug, authorId: actor.userId }).returning();
  await writeAudit(db, { actorId: actor.userId, action: "content.article.create", entityType: "article", entityId: row!.id, after: data });
  return row!;
}

/**
 * Saves a draft for one locale. If the newest version for that locale is still a draft it is updated in place,
 * otherwise (in review / published / archived) a new version is created, so published text is never altered.
 */
export async function saveDraft(db: DbLike, actor: Actor, input: DraftInput) {
  assertCan(actor.roles, "content:draft");
  const d = draftInput.parse(input);
  const [article] = await db.select().from(articles).where(eq(articles.id, d.articleId)).limit(1);
  if (!article) throw new ContentError("not_found");
  const [latest] = await db
    .select()
    .from(articleVersions)
    .where(and(eq(articleVersions.articleId, d.articleId), eq(articleVersions.locale, d.locale)))
    .orderBy(desc(articleVersions.versionNumber))
    .limit(1);
  const values = {
    title: d.title,
    summary: d.summary || null,
    body: { format: "markdown", text: d.body },
    seo: { title: d.seoTitle || null, description: d.seoDescription || null },
  };
  if (latest && latest.status === "draft") {
    const [row] = await db.update(articleVersions).set({ ...values, createdBy: actor.userId }).where(eq(articleVersions.id, latest.id)).returning();
    await writeAudit(db, { actorId: actor.userId, action: "content.version.update_draft", entityType: "article_version", entityId: row!.id });
    return row!;
  }
  const [row] = await db
    .insert(articleVersions)
    .values({ articleId: d.articleId, locale: d.locale, versionNumber: (latest?.versionNumber ?? 0) + 1, status: "draft", createdBy: actor.userId, ...values })
    .returning();
  await writeAudit(db, { actorId: actor.userId, action: "content.version.create_draft", entityType: "article_version", entityId: row!.id });
  return row!;
}

async function loadVersion(db: DbLike, versionId: string) {
  const [row] = await db
    .select({ v: articleVersions, a: articles })
    .from(articleVersions)
    .innerJoin(articles, eq(articles.id, articleVersions.articleId))
    .where(eq(articleVersions.id, versionId))
    .limit(1);
  if (!row) throw new ContentError("not_found");
  return row;
}

export async function submitForReview(db: DbLike, actor: Actor, versionId: string) {
  assertCan(actor.roles, "content:draft");
  const { v } = await loadVersion(db, versionId);
  if (v.status !== "draft") throw new ContentError("invalid_state");
  await db.update(articleVersions).set({ status: "in_review" }).where(eq(articleVersions.id, versionId));
  await writeAudit(db, { actorId: actor.userId, action: "content.version.submit", entityType: "article_version", entityId: versionId });
}

export async function returnToDraft(db: DbLike, actor: Actor, versionId: string) {
  assertCan(actor.roles, "content:publish");
  const { v } = await loadVersion(db, versionId);
  if (v.status !== "in_review") throw new ContentError("invalid_state");
  await db.update(articleVersions).set({ status: "draft" }).where(eq(articleVersions.id, versionId));
  await writeAudit(db, { actorId: actor.userId, action: "content.version.return", entityType: "article_version", entityId: versionId });
}

/**
 * Publishes a reviewed version. Legal policies additionally require a reviewer who is not the author
 * (enforced here and by a database trigger). The previously published version for that locale is archived.
 */
export async function publish(db: DbLike, actor: Actor, versionId: string, now = new Date()) {
  assertCan(actor.roles, "content:publish");
  const { v, a } = await loadVersion(db, versionId);
  if (v.status !== "in_review") throw new ContentError("invalid_state");
  if (a.type === "legal_policy" && v.createdBy === actor.userId) throw new ContentError("self_review");
  await db
    .update(articleVersions)
    .set({ status: "archived" })
    .where(and(eq(articleVersions.articleId, a.id), eq(articleVersions.locale, v.locale), eq(articleVersions.status, "published")));
  await db.update(articleVersions).set({ status: "published", reviewedBy: actor.userId, publishedAt: now }).where(eq(articleVersions.id, versionId));
  await writeAudit(db, {
    actorId: actor.userId,
    action: "content.version.publish",
    entityType: "article_version",
    entityId: versionId,
    after: { articleId: a.id, type: a.type, slug: a.slug, locale: v.locale, version: v.versionNumber },
  });
}

export interface PublishedArticle {
  articleId: string;
  type: ArticleType;
  slug: string;
  locale: string;
  versionNumber: number;
  title: string;
  summary: string | null;
  markdown: string;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: Date;
  updatedAt: Date;
}

function toPublished(a: typeof articles.$inferSelect, v: typeof articleVersions.$inferSelect): PublishedArticle {
  const body = v.body as { text?: string };
  const seo = v.seo as { title?: string | null; description?: string | null };
  return {
    articleId: a.id,
    type: a.type,
    slug: a.slug,
    locale: v.locale,
    versionNumber: v.versionNumber,
    title: v.title,
    summary: v.summary,
    markdown: body.text ?? "",
    seoTitle: seo.title ?? null,
    seoDescription: seo.description ?? null,
    publishedAt: v.publishedAt!,
    updatedAt: v.updatedAt,
  };
}

export async function getPublished(db: DbLike, type: ArticleType, slug: string, locale: string): Promise<PublishedArticle | null> {
  const [row] = await db
    .select({ a: articles, v: articleVersions })
    .from(articles)
    .innerJoin(articleVersions, eq(articleVersions.articleId, articles.id))
    .where(and(eq(articles.type, type), eq(articles.slug, slug), eq(articleVersions.locale, locale), eq(articleVersions.status, "published")))
    .orderBy(desc(articleVersions.versionNumber))
    .limit(1);
  return row ? toPublished(row.a, row.v) : null;
}

/** Locales in which an article is published, for language switchers and hreflang. */
export async function publishedLocales(db: DbLike, type: ArticleType, slug: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ locale: articleVersions.locale })
    .from(articles)
    .innerJoin(articleVersions, eq(articleVersions.articleId, articles.id))
    .where(and(eq(articles.type, type), eq(articles.slug, slug), eq(articleVersions.status, "published")));
  return rows.map((r) => r.locale);
}

export async function listPublished(db: DbLike, type: ArticleType, locale: string, limit = 50): Promise<PublishedArticle[]> {
  const rows = await db
    .select({ a: articles, v: articleVersions })
    .from(articles)
    .innerJoin(articleVersions, eq(articleVersions.articleId, articles.id))
    .where(and(eq(articles.type, type), eq(articleVersions.locale, locale), eq(articleVersions.status, "published")))
    .orderBy(desc(articleVersions.publishedAt))
    .limit(limit);
  return rows.map((r) => toPublished(r.a, r.v));
}

export async function listAllPublishedForSitemap(db: DbLike) {
  return db
    .select({ type: articles.type, slug: articles.slug, locale: articleVersions.locale, updatedAt: articleVersions.updatedAt })
    .from(articles)
    .innerJoin(articleVersions, eq(articleVersions.articleId, articles.id))
    .where(eq(articleVersions.status, "published"));
}

/** Admin overview: every article with the status of its newest version per locale. */
export async function listForAdmin(db: DbLike, actor: Actor) {
  if (!actor.roles.some((r) => ["super_admin", "platform_admin", "compliance_admin", "content_editor"].includes(r))) {
    throw new ForbiddenError("content:draft");
  }
  const all = await db.select().from(articles).orderBy(articles.type, articles.slug);
  if (!all.length) return [];
  const latest = await db
    .select({ articleId: articleVersions.articleId, locale: articleVersions.locale, n: max(articleVersions.versionNumber) })
    .from(articleVersions)
    .where(inArray(articleVersions.articleId, all.map((a) => a.id)))
    .groupBy(articleVersions.articleId, articleVersions.locale);
  const versions = latest.length
    ? await db
        .select()
        .from(articleVersions)
        .where(sql`(${articleVersions.articleId}, ${articleVersions.locale}, ${articleVersions.versionNumber}) in (${sql.join(
          latest.map((l) => sql`(${l.articleId}::uuid, ${l.locale}, ${l.n})`),
          sql`, `,
        )})`)
    : [];
  return all.map((a) => ({ ...a, versions: versions.filter((v) => v.articleId === a.id) }));
}

export async function getArticleForEditor(db: DbLike, actor: Actor, articleId: string) {
  if (!can(actor.roles, "content:draft")) assertCan(actor.roles, "content:publish");
  const [a] = await db.select().from(articles).where(eq(articles.id, articleId)).limit(1);
  if (!a) throw new ContentError("not_found");
  const versions = await db.select().from(articleVersions).where(eq(articleVersions.articleId, articleId)).orderBy(articleVersions.locale, desc(articleVersions.versionNumber));
  return { article: a, versions };
}
