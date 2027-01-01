import { and, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { translationRecords } from "@/db/schema";
import { assertCan } from "@/lib/rbac/permissions";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";
import type { Actor } from "./settings";

export type Tree = { [k: string]: string | Tree };
export function flatten(t: Tree, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(t)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[key] = v;
    else Object.assign(out, flatten(v, key));
  }
  return out;
}
/** Writes approved texts over the built-in ones. Unknown keys are ignored, so a text can never add a new path. */
export function applyOverrides(base: Tree, rows: { key: string; value: string }[]): Tree {
  const out = structuredClone(base);
  for (const r of rows) {
    const parts = r.key.split(".");
    const last = parts.pop()!;
    let at: Tree | string | undefined = out;
    for (const p of parts) at = typeof at === "object" && Object.hasOwn(at, p) ? at[p] : undefined;
    if (typeof at === "object" && Object.hasOwn(at, last) && typeof at[last] === "string") at[last] = r.value;
  }
  return out;
}
/** The {placeholders} of a text, which a translation must keep exactly. */
export const placeholders = (s: string) => [...s.matchAll(/\{\s*(\w+)/g)].map((m) => m[1]!).sort().join(",");

export class TranslationError extends Error {
  constructor(public code: "not_found" | "placeholders") { super(code); }
}

export async function saveTranslation(db: DbLike, actor: Actor, base: Tree, input: { key: string; locale: string; value: string; machine?: boolean }) {
  assertCan(actor.roles, "translation:manage");
  const d = z.object({ key: z.string().regex(/^[\w.-]{3,280}$/), locale: z.enum(["fa", "en"]), value: z.string().trim().min(1).max(5000), machine: z.boolean().default(false) }).parse(input);
  const original = flatten(base)[d.key];
  if (original === undefined) throw new TranslationError("not_found");
  if (placeholders(original) !== placeholders(d.value)) throw new TranslationError("placeholders");
  const [namespace, ...rest] = d.key.split(".");
  const row = { value: d.value, isMachineTranslated: d.machine, reviewedBy: d.machine ? null : actor.userId, reviewedAt: d.machine ? null : new Date() };
  await db.insert(translationRecords).values({ namespace: namespace!, key: rest.join("."), locale: d.locale, ...row })
    .onConflictDoUpdate({ target: [translationRecords.namespace, translationRecords.key, translationRecords.locale], set: row });
  await writeAudit(db, { actorId: actor.userId, action: "translation.save", entityType: "translation", before: { value: original }, after: d });
}
export async function removeTranslation(db: DbLike, actor: Actor, id: string) {
  assertCan(actor.roles, "translation:manage");
  const r = await db.delete(translationRecords).where(eq(translationRecords.id, id)).returning({ key: translationRecords.key });
  if (!r.length) throw new TranslationError("not_found");
  await writeAudit(db, { actorId: actor.userId, action: "translation.remove", entityType: "translation", entityId: id });
}
export async function listTranslations(db: DbLike) {
  return db.select().from(translationRecords).orderBy(translationRecords.namespace, translationRecords.key).limit(500);
}
/** Approved texts only: a machine translation is never shown before a person accepted it. */
export async function approvedTranslations(db: DbLike, locale: string) {
  return db.select({ key: sql<string>`${translationRecords.namespace} || '.' || ${translationRecords.key}`, value: translationRecords.value }).from(translationRecords).where(and(eq(translationRecords.locale, locale), isNotNull(translationRecords.reviewedAt)));
}
