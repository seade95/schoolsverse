import type { Permission, Portal } from "@/lib/rbac";

export interface PortalNavItem {
  href: string;
  label: string;
  icon: string;
  permission?: Permission;
  exact?: boolean;
}

export interface PortalNavGroup {
  label: string;
  items: PortalNavItem[];
}

export function navForPortal(portal: Portal, slug: string): PortalNavGroup[] {
  const b = `/s/${slug}`;
  if (portal === "admin") {
    return [
      {
        label: "Overview",
        items: [
          { href: `${b}/admin`, label: "Dashboard", icon: "LayoutDashboard", exact: true },
          { href: `${b}/admin/reports`, label: "Reports & analytics", icon: "BarChart3", permission: "reports:read" },
        ],
      },
      {
        label: "People",
        items: [
          { href: `${b}/admin/students`, label: "Students", icon: "GraduationCap", permission: "students:read" },
          { href: `${b}/admin/staff`, label: "Staff", icon: "Users", permission: "staff:read" },
          { href: `${b}/admin/admissions`, label: "Admissions", icon: "ClipboardList", permission: "admissions:read" },
        ],
      },
      {
        label: "Academics",
        items: [
          { href: `${b}/admin/academics`, label: "Classes & subjects", icon: "BookOpen", permission: "academics:read" },
          { href: `${b}/admin/timetable`, label: "Timetable", icon: "CalendarClock", permission: "academics:read" },
          { href: `${b}/admin/attendance`, label: "Attendance", icon: "CalendarCheck", permission: "attendance:read" },
          { href: `${b}/admin/results`, label: "Results & report cards", icon: "Award", permission: "results:read" },
        ],
      },
      {
        label: "Finance",
        items: [
          { href: `${b}/admin/fees`, label: "Fees & invoices", icon: "Receipt", permission: "fees:read" },
          { href: `${b}/admin/payments`, label: "Payments", icon: "Wallet", permission: "fees:read" },
          { href: `${b}/admin/expenses`, label: "Expenses", icon: "TrendingDown", permission: "fees:read" },
        ],
      },
      {
        label: "School life",
        items: [
          { href: `${b}/admin/communication`, label: "Communication", icon: "Megaphone", permission: "communication:read" },
          { href: `${b}/admin/library`, label: "Library", icon: "Library", permission: "library:read" },
          { href: `${b}/admin/operations`, label: "Operations", icon: "Building2", permission: "operations:manage" },
          { href: `${b}/admin/health`, label: "Health & discipline", icon: "HeartPulse", permission: "health:read" },
        ],
      },
      {
        label: "Website & settings",
        items: [
          { href: `${b}/admin/cms`, label: "Website CMS", icon: "Globe2", permission: "cms:manage" },
          { href: `${b}/admin/settings`, label: "School settings", icon: "Settings", permission: "school:update" },
          { href: `${b}/admin/roles`, label: "Users & roles", icon: "ShieldCheck", permission: "staff:manage" },
          { href: `${b}/admin/audit`, label: "Audit log", icon: "ScrollText", permission: "audit:read" },
          { href: `${b}/admin/billing`, label: "Subscription & billing", icon: "CreditCard", permission: "billing:manage" },
        ],
      },
    ];
  }
  if (portal === "teacher") {
    return [
      {
        label: "Teaching",
        items: [
          { href: `${b}/teacher`, label: "Overview", icon: "LayoutDashboard", exact: true },
          { href: `${b}/teacher/attendance`, label: "Attendance", icon: "CalendarCheck" },
          { href: `${b}/teacher/results`, label: "Results entry", icon: "Award" },
          { href: `${b}/teacher/assignments`, label: "Assignments", icon: "ClipboardList" },
          { href: `${b}/teacher/lesson-notes`, label: "Lesson notes", icon: "NotebookPen" },
          { href: `${b}/teacher/cbt`, label: "CBT exams", icon: "MonitorCheck" },
          { href: `${b}/teacher/timetable`, label: "My timetable", icon: "CalendarClock" },
          { href: `${b}/teacher/messages`, label: "Messages", icon: "MessagesSquare" },
        ],
      },
    ];
  }
  if (portal === "librarian") {
    return [
      {
        label: "Library",
        items: [
          { href: `${b}/librarian`, label: "Dashboard", icon: "LayoutDashboard", exact: true },
          { href: `${b}/librarian/catalogue`, label: "Catalogue", icon: "BookOpen" },
          { href: `${b}/librarian/issue-return`, label: "Issue & Return", icon: "FileText" },
          { href: `${b}/librarian/requests`, label: "Book requests", icon: "MessageSquare" },
          { href: `${b}/librarian/borrowers`, label: "Borrowers / Members", icon: "Users" },
          { href: `${b}/librarian/overdue`, label: "Overdue & fines", icon: "Clock" },
          { href: `${b}/librarian/reservations`, label: "Reservations", icon: "Link" },
          { href: `${b}/librarian/categories`, label: "Categories & shelves", icon: "Folder" },
          { href: `${b}/librarian/stock-take`, label: "Stock take", icon: "Package" },
          { href: `${b}/librarian/reports`, label: "Reports", icon: "BarChart3" },
          { href: `${b}/librarian/settings`, label: "Library settings", icon: "Settings" },
        ],
      },
    ];
  }
  if (portal === "registrar") {
    return [
      {
        label: "Admissions",
        items: [
          { href: `${b}/registrar`, label: "Dashboard", icon: "LayoutDashboard", exact: true },
          { href: `${b}/registrar/applications`, label: "Applications", icon: "ClipboardList" },
          { href: `${b}/registrar/enquiries`, label: "Enquiries", icon: "MessageSquare" },
          { href: `${b}/registrar/reports`, label: "Reports", icon: "BarChart3" },
        ],
      },
    ];
  }
  if (portal === "student") {
    return [
      {
        label: "My learning",
        items: [
          { href: `${b}/student`, label: "Overview", icon: "LayoutDashboard", exact: true },
          { href: `${b}/student/results`, label: "My results", icon: "Award" },
          { href: `${b}/student/assignments`, label: "Assignments", icon: "ClipboardList" },
          { href: `${b}/student/cbt`, label: "CBT exams", icon: "MonitorCheck" },
          { href: `${b}/student/timetable`, label: "Timetable", icon: "CalendarClock" },
          { href: `${b}/student/library`, label: "Library", icon: "Library" },
        ],
      },
    ];
  }
  return [
    {
      label: "My family",
      items: [
        { href: `${b}/parent`, label: "Overview", icon: "LayoutDashboard", exact: true },
        { href: `${b}/parent/children`, label: "My children", icon: "GraduationCap" },
        { href: `${b}/parent/results`, label: "Results & report cards", icon: "Award" },
        { href: `${b}/parent/fees`, label: "Fees & payments", icon: "Receipt" },
        { href: `${b}/parent/messages`, label: "Messages", icon: "MessagesSquare" },
        { href: `${b}/parent/events`, label: "Events & notices", icon: "CalendarDays" },
      ],
    },
  ];
}
