export const ROLES = [
  "super_admin",
  "school_admin",
  "principal",
  "vice_principal",
  "bursar",
  "registrar",
  "librarian",
  "teacher",
  "student",
  "parent",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Platform Super Admin",
  school_admin: "School Owner / Admin",
  principal: "Principal / Head",
  vice_principal: "Vice Principal",
  bursar: "Bursar / Accountant",
  registrar: "Registrar / Admissions",
  librarian: "Librarian",
  teacher: "Teacher",
  student: "Student",
  parent: "Parent / Guardian",
};

export const PORTALS = ["bursar", "admin", "teacher", "student", "parent", "librarian", "registrar"] as const;
export type Portal = (typeof PORTALS)[number];

export const PORTAL_ROLES: Record<Portal, Role[]> = {
  bursar: ["bursar"],
  admin: ["super_admin", "school_admin", "principal", "vice_principal", "bursar"],
  teacher: ["teacher"],
  student: ["student"],
  parent: ["parent"],
  librarian: ["librarian"],
  registrar: ["registrar"],
};

export const PERMISSIONS = [
  "school:read",
  "school:update",
  "students:read",
  "students:manage",
  "staff:read",
  "staff:manage",
  "academics:read",
  "academics:manage",
  "admissions:read",
  "admissions:manage",
  "attendance:read",
  "attendance:mark",
  "results:read",
  "results:enter",
  "results:approve",
  "results:publish",
  "fees:read",
  "fees:manage",
  "payments:record",
  "payments:approve",
  "communication:read",
  "communication:send",
  "communication:manage",
  "cms:manage",
  "library:read",
  "library:manage",
  "library:issue",
  "library:requests",
  "library:reservations",
  "library:reports",
  "library:settings",
  "operations:manage",
  "health:read",
  "health:manage",
  "discipline:read",
  "discipline:manage",
  "timetable:manage",
  "exams:manage",
  "assignments:manage",
  "lesson_notes:manage",
  "reports:read",
  "settings:manage",
  "audit:read",
  "billing:manage",
  "platform:manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];

const TEACHER_PERMS: Permission[] = [
  "school:read",
  "students:read",
  "academics:read",
  "attendance:read",
  "attendance:mark",
  "results:read",
  "results:enter",
  "communication:read",
  "communication:send",
  "library:read",
  "health:read",
  "discipline:read",
  "discipline:manage",
  "timetable:manage",
  "exams:manage",
  "assignments:manage",
  "lesson_notes:manage",
  "reports:read",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  super_admin: ALL,
  school_admin: ALL.filter((p) => p !== "platform:manage"),
  principal: [
    "school:read",
    "school:update",
    "students:read",
    "students:manage",
    "staff:read",
    "staff:manage",
    "academics:read",
    "academics:manage",
    "admissions:read",
    "admissions:manage",
    "attendance:read",
    "attendance:mark",
    "results:read",
    "results:enter",
    "results:approve",
    "results:publish",
    "fees:read",
    "communication:read",
    "communication:send",
    "communication:manage",
    "cms:manage",
    "library:read",
    "health:read",
    "health:manage",
    "discipline:read",
    "discipline:manage",
    "timetable:manage",
    "exams:manage",
    "assignments:manage",
    "lesson_notes:manage",
    "reports:read",
    "audit:read",
  ],
  vice_principal: [
    "school:read",
    "school:update",
    "students:read",
    "students:manage",
    "staff:read",
    "academics:read",
    "academics:manage",
    "admissions:read",
    "admissions:manage",
    "attendance:read",
    "attendance:mark",
    "results:read",
    "results:enter",
    "results:approve",
    "fees:read",
    "communication:read",
    "communication:send",
    "communication:manage",
    "library:read",
    "health:read",
    "health:manage",
    "discipline:read",
    "discipline:manage",
    "timetable:manage",
    "exams:manage",
    "assignments:manage",
    "lesson_notes:manage",
    "reports:read",
  ],
  bursar: [
    "fees:read",
    "fees:manage",
    "payments:record",
    "payments:approve",
    "billing:manage",
    "communication:read",
    "communication:send",
    "reports:read",
  ],
  registrar: [
    "admissions:read",
    "admissions:manage",
    "communication:read",
    "communication:send",
    "reports:read",
  ],
  librarian: ["library:read", "library:manage", "library:issue", "library:requests", "library:reservations", "library:reports", "library:settings"],
  teacher: [
    "school:read",
    "students:read",
    "academics:read",
    "attendance:read",
    "attendance:mark",
    "results:read",
    "results:enter",
    "communication:read",
    "communication:send",
    "library:read",
    "health:read",
    "discipline:manage",
    "timetable:manage",
    "exams:manage",
    "assignments:manage",
    "lesson_notes:manage",
    "reports:read",
  ],
  student: ["academics:read", "attendance:read", "results:read", "fees:read", "library:read", "communication:read"],
  parent: ["academics:read", "attendance:read", "results:read", "fees:read", "communication:read", "communication:send", "health:read"],
};

const ROLE_SET = new Set<string>(ROLES);

export function isRole(value: string): value is Role {
  return ROLE_SET.has(value);
}

export function sanitizeRoles(input: unknown): Role[] {
  if (!Array.isArray(input)) return [];
  return Array.from(new Set(input.filter((r): r is Role => typeof r === "string" && isRole(r))));
}

/** Union of permissions across all of a user's roles in a school. */
export function permissionsForRoles(roles: string[]): Permission[] {
  const set = new Set<Permission>();
  for (const r of roles) {
    if (isRole(r)) ROLE_PERMISSIONS[r].forEach((p) => set.add(p));
  }
  return [...set];
}

export function hasPermission(roles: string[], permission: Permission): boolean {
  for (const r of roles) {
    if (isRole(r) && ROLE_PERMISSIONS[r].includes(permission)) return true;
  }
  return false;
}

export function canAccessPortal(roles: string[], portal: Portal): boolean {
  const allowed = PORTAL_ROLES[portal];
  return roles.some((r) => isRole(r) && allowed.includes(r as Role));
}

/** First portal a user can access, preferring the active role if provided. */
export function resolvePortal(roles: string[], activeRole?: string | null): Portal | null {
  if (activeRole && isRole(activeRole)) {
    for (const p of PORTALS) if (PORTAL_ROLES[p].includes(activeRole)) return p;
  }
  for (const p of PORTALS) if (canAccessPortal(roles, p)) return p;
  return null;
}

export function portalHome(slug: string, portal: Portal): string {
  return `/s/${slug}/${portal}`;
}

/** Roles that can be chosen in the role switcher for a multi-role member. */
export function switchableRoles(roles: Role[]): Role[] {
  return roles;
}
