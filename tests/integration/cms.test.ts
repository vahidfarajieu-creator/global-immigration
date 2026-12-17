import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type postgres from "postgres";
import { withRequestContext } from "@/db/context";
import * as cms from "@/modules/content/service";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { appDb, createUser, hasDb, pgError, resetDatabase, seedRoles } from "./helpers";

const d = hasDb ? describe : describe.skip;
const EDITOR = { userId: "00000000-0000-4000-8000-0000000000e1", roles: ["content_editor"] as const };
const EDITOR2 = { userId: "00000000-0000-4000-8000-0000000000e2", roles: ["content_editor"] as const };
const COMPLIANCE = { userId: "00000000-0000-4000-8000-0000000000c1", roles: ["compliance_admin"] as const };
const CLIENT = { userId: "00000000-0000-4000-8000-0000000000a1", roles: ["client"] as const };

let owner: postgres.Sql;
let app: ReturnType<typeof appDb>;
const run = <T,>(actor: { userId: string; roles: readonly string[] }, fn: Parameters<typeof withRequestContext>[2]) =>
  withRequestContext(app.db, actor as never, fn) as Promise<T>;

d("CMS workflow", () => {
  beforeAll(async () => {
    owner = await resetDatabase();
    await seedRoles(owner);
    await createUser(owner, EDITOR.userId, "ed@example.test", "content_editor");
    await createUser(owner, EDITOR2.userId, "ed2@example.test", "content_editor");
    await createUser(owner, COMPLIANCE.userId, "co@example.test", "compliance_admin");
    await createUser(owner, CLIENT.userId, "cl@example.test", "client");
    app = appDb();
  });
  afterAll(async () => {
    await app.client.end();
    await owner.end();
  });

  it("clients cannot create content", async () => {
    await expect(run(CLIENT, (tx) => cms.createArticle(tx as never, CLIENT, { type: "news", slug: "x-news" }))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects invalid slugs and duplicate slugs", async () => {
    await expect(run(EDITOR, (tx) => cms.createArticle(tx as never, EDITOR, { type: "page", slug: "Bad Slug" }))).rejects.toThrow();
    await run(EDITOR, (tx) => cms.createArticle(tx as never, EDITOR, { type: "page", slug: "about" }));
    await expect(run(EDITOR, (tx) => cms.createArticle(tx as never, EDITOR, { type: "page", slug: "about" }))).rejects.toThrow("duplicate_slug");
  });

  it("drafts are not public; publish requires review and publish permission", async () => {
    const article = await run<{ id: string }>(EDITOR, (tx) => cms.createArticle(tx as never, EDITOR, { type: "news", slug: "first-news" }));
    const v = await run<{ id: string }>(EDITOR, (tx) =>
      cms.saveDraft(tx as never, EDITOR, { articleId: article.id, locale: "fa", title: "خبر نخست", body: "متن **خبر**" }),
    );
    expect(await run(CLIENT, (tx) => cms.getPublished(tx as never, "news", "first-news", "fa"))).toBeNull();
    await expect(run(EDITOR, (tx) => cms.publish(tx as never, EDITOR, v.id))).rejects.toBeInstanceOf(ForbiddenError);
    await expect(run(COMPLIANCE, (tx) => cms.publish(tx as never, COMPLIANCE, v.id))).rejects.toThrow("invalid_state");
    await run(EDITOR, (tx) => cms.submitForReview(tx as never, EDITOR, v.id));
    await run(COMPLIANCE, (tx) => cms.publish(tx as never, COMPLIANCE, v.id));
    const pub = await run<cms.PublishedArticle | null>(CLIENT, (tx) => cms.getPublished(tx as never, "news", "first-news", "fa"));
    expect(pub?.title).toBe("خبر نخست");
    expect(await run(CLIENT, (tx) => cms.getPublished(tx as never, "news", "first-news", "en"))).toBeNull();
  });

  it("editing published content creates a new version and keeps the old one live until republished", async () => {
    const list = await run<cms.PublishedArticle[]>(CLIENT, (tx) => cms.listPublished(tx as never, "news", "fa"));
    const articleId = list[0]!.articleId;
    const v2 = await run<{ id: string; versionNumber: number }>(EDITOR, (tx) =>
      cms.saveDraft(tx as never, EDITOR, { articleId, locale: "fa", title: "خبر ویرایش‌شده", body: "متن جدید" }),
    );
    expect(v2.versionNumber).toBe(2);
    expect((await run<cms.PublishedArticle>(CLIENT, (tx) => cms.getPublished(tx as never, "news", "first-news", "fa"))).title).toBe("خبر نخست");
    await run(EDITOR, (tx) => cms.submitForReview(tx as never, EDITOR, v2.id));
    await run(COMPLIANCE, (tx) => cms.publish(tx as never, COMPLIANCE, v2.id));
    expect((await run<cms.PublishedArticle>(CLIENT, (tx) => cms.getPublished(tx as never, "news", "first-news", "fa"))).versionNumber).toBe(2);
    const statuses = await owner`select version_number, status from article_versions where article_id = ${articleId} order by version_number`;
    expect(statuses.map((r) => r.status)).toEqual(["archived", "published"]);
  });

  it("published versions cannot be altered in the database", async () => {
    await expect(owner`update article_versions set title = 'hacked' where status = 'published'`).rejects.toThrow(/immutable/);
  });

  it("legal policies need approval by someone other than the author", async () => {
    const superAdmin = { userId: EDITOR2.userId, roles: ["super_admin"] as const };
    const a = await run<{ id: string }>(superAdmin, (tx) => cms.createArticle(tx as never, superAdmin, { type: "legal_policy", slug: "privacy" }));
    const v = await run<{ id: string }>(superAdmin, (tx) =>
      cms.saveDraft(tx as never, superAdmin, { articleId: a.id, locale: "fa", title: "حریم خصوصی", body: "..." }),
    );
    await run(superAdmin, (tx) => cms.submitForReview(tx as never, superAdmin, v.id));
    await expect(run(superAdmin, (tx) => cms.publish(tx as never, superAdmin, v.id))).rejects.toThrow("self_review");
    // Even bypassing the service, the database refuses.
    await expect(owner`update article_versions set status = 'published', reviewed_by = created_by where id = ${v.id}`).rejects.toSatisfy(
      pgError(/legal_policy_four_eyes/),
    );
    await run(COMPLIANCE, (tx) => cms.publish(tx as never, COMPLIANCE, v.id));
    expect(await run(CLIENT, (tx) => cms.getPublished(tx as never, "legal_policy", "privacy", "fa"))).not.toBeNull();
  });

  it("every CMS action is in the audit log", async () => {
    const rows = await owner`select action from audit_logs where action like 'content.%'`;
    const actions = new Set(rows.map((r) => r.action));
    for (const a of ["content.article.create", "content.version.create_draft", "content.version.submit", "content.version.publish"]) expect(actions.has(a)).toBe(true);
  });

  it("admin listing shows the newest version per locale", async () => {
    const list = await run<Awaited<ReturnType<typeof cms.listForAdmin>>>(EDITOR, (tx) => cms.listForAdmin(tx as never, EDITOR));
    const news = list.find((a) => a.slug === "first-news")!;
    expect(news.versions).toHaveLength(1);
    expect(news.versions[0]!.versionNumber).toBe(2);
  });
});
