export const ROLE_KEYS = [
  "super_admin",
  "platform_admin",
  "compliance_admin",
  "content_editor",
  "immigration_professional",
  "caseworker",
  "finance_manager",
  "employer_admin",
  "client",
] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export const STAFF_ROLES: readonly RoleKey[] = [
  "super_admin",
  "platform_admin",
  "compliance_admin",
  "content_editor",
  "caseworker",
  "finance_manager",
];

export function isRoleKey(v: string): v is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(v);
}
