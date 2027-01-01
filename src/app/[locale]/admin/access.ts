import { redirect } from "next/navigation";
import { can, type Permission } from "@/lib/rbac/permissions";
import type { RoleKey } from "@/lib/rbac/roles";
import { requireStaff } from "@/lib/server/session";

/** The same people `requireFinance` in the employer module lets through. */
export const isFinanceDesk = (roles: readonly RoleKey[]) => can(roles, "invoice:manage") || roles.includes("platform_admin");

/** Staff pages check access themselves: signed-in staff with two-step sign-in and at least one of these permissions. */
export async function staffPage(locale: string, ...perms: Permission[]) {
  const p = await requireStaff(locale);
  if (perms.length && !perms.some((x) => can(p.roles, x))) redirect(`/${locale}/forbidden`);
  return p;
}
export async function financePage(locale: string) {
  const p = await requireStaff(locale);
  if (!isFinanceDesk(p.roles)) redirect(`/${locale}/forbidden`);
  return p;
}
