import type { RoleKey } from "./roles";

/**
 * Canonical permission list. Format: `<resource>:<action>[:<scope>]`.
 * Scope `own` = records the user owns; `assigned` = records the user is assigned to; `org` = own organisation;
 * no scope = platform-wide. Row-level security in Postgres enforces the same scoping independently, so a bug in
 * application checks cannot by itself expose another tenant's data.
 */
export const PERMISSIONS = [
  // immigration intelligence
  "country:read", "country:manage", "country:enable_advice",
  "route:read", "route:draft", "route:verify", "route:publish",
  "source:manage", "source:verify",
  // content
  "content:draft", "content:publish", "translation:manage",
  // clients & cases
  "client:read:own", "client:update:own", "client:read:assigned", "client:read:any",
  "case:create:own", "case:read:own", "case:read:assigned", "case:read:org", "case:read:any",
  "case:update:assigned", "case:assign", "case:note:internal",
  "document:upload:own", "document:read:own", "document:read:assigned", "document:review:assigned", "document:read:any",
  "assessment:create", "assessment:read:own", "assessment:read:org",
  // professionals
  "professional:profile:own", "professional:verify", "professional:publish",
  // organisations
  "org:register", "org:verify", "org:members:manage:org", "org:employees:read:org",
  // finance
  "invoice:read:own", "invoice:read:org", "invoice:manage", "payment:refund:request", "payment:refund:approve",
  "commission:manage", "subscription:manage",
  // ai
  "ai:use:public", "ai:use:case:assigned", "ai:configure", "ai:review",
  // platform & compliance
  "user:manage", "role:manage", "staff:manage", "settings:manage",
  "audit:read", "security:monitor", "compliance:manage", "data_request:handle", "legal_hold:manage",
  "report:read", "notification:manage", "appointment:manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const CLIENT: Permission[] = [
  "client:read:own", "client:update:own", "case:create:own", "case:read:own", "document:upload:own", "document:read:own",
  "assessment:create", "assessment:read:own", "invoice:read:own", "ai:use:public", "country:read", "route:read",
];

const PROFESSIONAL: Permission[] = [
  "country:read", "route:read", "professional:profile:own", "client:read:assigned", "case:read:assigned",
  "case:update:assigned", "case:note:internal", "document:read:assigned", "document:review:assigned",
  "ai:use:public", "ai:use:case:assigned", "invoice:read:own", "assessment:create",
];

export const ROLE_PERMISSIONS: Record<RoleKey, readonly Permission[]> = {
  // Super admin is intentionally enumerated (not a wildcard) so new permissions are granted deliberately.
  super_admin: PERMISSIONS.filter((p) => p !== "payment:refund:request"),
  platform_admin: [
    "country:read", "country:manage", "route:read", "route:draft", "source:manage", "content:draft", "content:publish",
    "translation:manage", "client:read:any", "case:read:any", "case:assign", "document:read:any", "user:manage",
    "staff:manage", "org:verify", "professional:verify", "subscription:manage", "settings:manage", "report:read",
    "notification:manage", "appointment:manage", "ai:configure", "security:monitor",
  ],
  compliance_admin: [
    "country:read", "country:enable_advice", "route:read", "route:verify", "route:publish", "source:verify",
    "content:publish", "professional:verify", "professional:publish", "org:verify", "client:read:any", "case:read:any",
    "document:read:any", "audit:read", "security:monitor", "compliance:manage", "data_request:handle",
    "legal_hold:manage", "ai:review", "report:read",
  ],
  content_editor: ["country:read", "route:read", "route:draft", "source:manage", "content:draft", "translation:manage"],
  immigration_professional: PROFESSIONAL,
  caseworker: [...PROFESSIONAL.filter((p) => p !== "professional:profile:own"), "appointment:manage"],
  finance_manager: [
    "invoice:manage", "payment:refund:request", "payment:refund:approve", "commission:manage", "subscription:manage",
    "report:read",
  ],
  employer_admin: [
    "org:members:manage:org", "org:employees:read:org", "case:read:org", "assessment:read:org", "assessment:create",
    "invoice:read:org", "ai:use:public", "country:read", "route:read",
  ],
  client: CLIENT,
};

export function permissionsFor(roles: readonly RoleKey[]): Set<Permission> {
  const out = new Set<Permission>();
  for (const r of roles) for (const p of ROLE_PERMISSIONS[r] ?? []) out.add(p);
  return out;
}

export function can(roles: readonly RoleKey[], permission: Permission): boolean {
  return permissionsFor(roles).has(permission);
}

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(public readonly permission: Permission) {
    super(`Missing permission: ${permission}`);
  }
}

export function assertCan(roles: readonly RoleKey[], permission: Permission): void {
  if (!can(roles, permission)) throw new ForbiddenError(permission);
}
