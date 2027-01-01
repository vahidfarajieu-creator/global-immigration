import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { platformSettings } from "@/db/schema";
import { assertCan } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { writeAudit } from "@/modules/compliance/audit";
import type { DbLike } from "@/modules/identity/types";

export interface Actor { userId: string; roles: readonly RoleKey[] }

/**
 * Settings staff can change without a new release. Only keys listed here exist; `public.` keys are readable by
 * visitors (database rule), the others by staff. Nothing secret belongs here: secrets live in the server's env file.
 */
const text = (max: number) => z.string().trim().max(max);
const rate = z.coerce.number().min(0).max(1);
const bool = z.boolean();
export const SETTINGS = {
  "public.contact_phone": { schema: text(60), kind: "text", fallback: "" },
  "public.contact_email": { schema: z.union([z.literal(""), z.email().max(200)]), kind: "text", fallback: "" },
  "public.address_fa": { schema: text(300), kind: "text", fallback: "" },
  "public.address_en": { schema: text(300), kind: "text", fallback: "" },
  "public.hours_fa": { schema: text(200), kind: "text", fallback: "" },
  "public.hours_en": { schema: text(200), kind: "text", fallback: "" },
  "public.licence_fa": { schema: text(200), kind: "text", fallback: "" },
  "public.licence_en": { schema: text(200), kind: "text", fallback: "" },
  "public.notice_fa": { schema: text(300), kind: "text", fallback: "" },
  "public.notice_en": { schema: text(300), kind: "text", fallback: "" },
  "public.booking_enabled": { schema: bool, kind: "bool", fallback: true },
  "public.registration_enabled": { schema: bool, kind: "bool", fallback: true },
  "finance.commission_rate": { schema: rate, kind: "percent", fallback: 0 },
  "finance.tax_rate": { schema: rate, kind: "percent", fallback: 0 },
  "public.ai_disabled": { schema: z.array(z.string().max(40)).max(20), kind: "list", fallback: [] as string[] },
} as const;
export type SettingKey = keyof typeof SETTINGS;
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTINGS)[K]["schema"]>;
export const isSettingKey = (k: string): k is SettingKey => Object.hasOwn(SETTINGS, k);

export async function getSetting<K extends SettingKey>(db: DbLike, key: K): Promise<SettingValue<K>> {
  const [r] = await db.select({ value: platformSettings.value }).from(platformSettings).where(eq(platformSettings.key, key));
  const parsed = r ? SETTINGS[key].schema.safeParse(r.value) : null;
  return (parsed?.success ? parsed.data : SETTINGS[key].fallback) as SettingValue<K>;
}

export async function getSettings(db: DbLike, keys: readonly SettingKey[] = Object.keys(SETTINGS) as SettingKey[]) {
  const rows = await db.select({ key: platformSettings.key, value: platformSettings.value }).from(platformSettings).where(inArray(platformSettings.key, [...keys]));
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    const r = rows.find((x) => x.key === k);
    const parsed = r ? SETTINGS[k].schema.safeParse(r.value) : null;
    out[k] = parsed?.success ? parsed.data : SETTINGS[k].fallback;
  }
  return out as { [K in SettingKey]: SettingValue<K> };
}

export async function setSetting(db: DbLike, actor: Actor, key: string, raw: unknown) {
  assertCan(actor.roles, key === "public.ai_disabled" ? "ai:configure" : "settings:manage");
  if (!isSettingKey(key)) throw new z.ZodError([]);
  const value = SETTINGS[key].schema.parse(raw);
  const before = await getSetting(db, key);
  if (JSON.stringify(before) === JSON.stringify(value)) return;
  await db.insert(platformSettings).values({ key, value: sql`${JSON.stringify(value)}::jsonb`, updatedBy: actor.userId })
    .onConflictDoUpdate({ target: platformSettings.key, set: { value: sql`${JSON.stringify(value)}::jsonb`, updatedBy: actor.userId, updatedAt: new Date() } });
  await writeAudit(db, { actorId: actor.userId, action: "settings.change", entityType: "setting", before: { key, value: before }, after: { key, value } });
}
