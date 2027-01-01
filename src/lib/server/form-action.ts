import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { ForbiddenError } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal, staffActionPrincipal } from "@/lib/server/session";
import type { RoleKey } from "@/lib/rbac/roles";
import type { DbLike } from "@/modules/identity/types";
import { ACTION_ERRORS } from "@/lib/action-errors";
import { forgetSiteConfig } from "@/lib/server/site-config";

export const field = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
/** Persian and Arabic digits, thousands separators and the Persian decimal sign become a plain number string. */
export const numeric = (s: string) => s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/٫/g, ".").replace(/[,٬،\s]/g, "");
export const formLocale = (f: FormData) => (/^(fa|en)$/.test(field(f, "locale")) ? field(f, "locale") : "fa");

export function errorCode(e: unknown): string | null {
  if (e instanceof ZodError) return "invalid_input";
  if (e instanceof ForbiddenError) return "forbidden";
  const code = (e as { code?: unknown })?.code;
  return typeof code === "string" && (ACTION_ERRORS as readonly string[]).includes(code) ? code : null;
}

/**
 * Runs one form submit as the signed-in user under row-level security, then goes back to the page it came from with
 * ?ok=1 or ?error=code. `op` may return another path (without the language) to continue on.
 */
export async function perform(f: FormData, op: (tx: DbLike, actor: { userId: string; roles: readonly RoleKey[] }) => Promise<unknown>) {
  const locale = formLocale(f);
  const raw = field(f, "back");
  const back = /^(account|admin|professionals|eligibility)(\/[A-Za-z0-9-]+)*$/.test(raw) ? raw : "account";
  if (!(await currentPrincipal())) redirect(`/${locale}/login`);
  const p = await staffActionPrincipal();
  let error: string | null = null;
  let next: unknown;
  try {
    next = await asCurrentUser((tx) => op(tx, { userId: p.userId, roles: p.roles }));
  } catch (e) {
    error = errorCode(e);
    if (!error) throw e;
  }
  forgetSiteConfig();
  revalidatePath("/", "layout");
  if (error) redirect(`/${locale}/${back}?error=${error}`);
  if (typeof next === "string" && next.startsWith("/")) redirect(`/${locale}${next}`);
  redirect(`/${locale}/${back}?ok=1`);
}
