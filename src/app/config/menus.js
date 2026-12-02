import {
  BarChart3,
  Building2,
  CalendarDays,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  Clock,
  Flag,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Megaphone,
  MoreHorizontal,
  Receipt,
  ScrollText,
  Settings2,
  ShieldCheck,
  UserRound,
  Users,
  UserCog,
  Video,
  Wallet,
} from "lucide-react";
import { CHANGE_PASSWORD_PATH } from "../lib/navigation.js";

export const ROLE_LABELS = {
  admin: "Admin",
  hr: "HR",
  employee: "Employee",
  superadmin: "Superadmin",
};

const ADMIN_MENU = [
  {
    id: "main",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
      { label: "Organization", to: "/admin/organization", icon: Building2 },
      { label: "Users", to: "/admin/users", icon: UserCog },
      { label: "Employees", to: "/employees", icon: Users },
      { label: "Sites", to: "/sites", icon: MapPin },
      { label: "Expiring soon", to: "/expiring", icon: CalendarClock },
      { label: "Weekly roster", to: "/roster", icon: CalendarClock },
      { label: "Onboarding", to: "/onboarding", icon: ClipboardList },
      { label: "Monthly reports", to: "/monthly-reports", icon: BarChart3 },
      { label: "Attendance", to: "/attendance", icon: Clock },
      { label: "Leave", to: "/leave/requests", icon: CalendarDays },
      { label: "Payroll", to: "/payroll", icon: Wallet },
      { label: "Payroll rules", to: "/admin/payroll-rules", icon: ScrollText },
      { label: "Announcements", to: "/announcements", icon: Megaphone },
      { label: "Meetings", to: "/meetings", icon: Video },
      { label: "Help and support", to: "/support", icon: LifeBuoy },
      { label: "Audit log", to: "/admin/audit", icon: ScrollText },
      { label: "Account security", to: "/me/security", icon: ShieldCheck },
    ],
  },
];

const HR_MENU = [
  {
    id: "main",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
      { label: "Employees", to: "/employees", icon: Users },
      { label: "Sites", to: "/sites", icon: MapPin },
      { label: "Expiring soon", to: "/expiring", icon: CalendarClock },
      { label: "Weekly roster", to: "/roster", icon: CalendarClock },
      { label: "Onboarding", to: "/onboarding", icon: ClipboardList },
      { label: "Monthly reports", to: "/monthly-reports", icon: BarChart3 },
      { label: "Attendance", to: "/attendance", icon: Clock },
      { label: "Leave requests", to: "/leave/requests", icon: CalendarDays },
      { label: "Payroll", to: "/payroll", icon: Wallet },
      { label: "Announcements", to: "/announcements", icon: Megaphone },
      { label: "Meetings", to: "/meetings", icon: Video },
      { label: "Help and support", to: "/support", icon: LifeBuoy },
    ],
  },
  {
    id: "my-space",
    label: "My space",
    items: [
      { label: "My attendance", to: "/me/attendance", icon: CalendarCheck },
      { label: "My leave", to: "/me/leave", icon: CalendarDays },
      { label: "My payslips", to: "/me/payslips", icon: Receipt },
      { label: "My profile", to: "/me/profile", icon: UserRound },
      {
        label: "Account security",
        to: "/me/security",
        icon: ShieldCheck,
      },
    ],
  },
];

const EMPLOYEE_MENU = [
  {
    id: "main",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
      { label: "My attendance", to: "/me/attendance", icon: CalendarCheck },
      { label: "My leave", to: "/me/leave", icon: CalendarDays },
      { label: "My payslips", to: "/me/payslips", icon: Receipt },
      { label: "My profile", to: "/me/profile", icon: UserRound },
      {
        label: "Account security",
        to: "/me/security",
        icon: ShieldCheck,
      },
      { label: "Announcements", to: "/announcements", icon: Megaphone },
      { label: "Meetings", to: "/meetings", icon: Video },
      { label: "Help and support", to: "/support", icon: LifeBuoy },
    ],
  },
];

const PLATFORM_MENU = [
  {
    id: "platform",
    items: [
      { label: "Overview", to: "/platform", icon: LayoutDashboard },
      { label: "Reports", to: "/platform/reports", icon: Flag },
      { label: "AI settings", to: "/platform/ai-settings", icon: Settings2 },
      { label: "AI usage", to: "/platform/ai-usage", icon: BarChart3 },
      { label: "Support settings", to: "/platform/support", icon: LifeBuoy },
      { label: "Legal and hosting", to: "/platform/legal", icon: ScrollText },
      {
        label: "Account security",
        to: "/platform/security",
        icon: ShieldCheck,
      },
    ],
  },
];

export const PLATFORM_ITEMS = PLATFORM_MENU[0].items;

// Reports stay one tap away under More on a phone, beside the three core tabs.
export const PLATFORM_MOBILE_ITEMS = PLATFORM_ITEMS.filter(
  (item) =>
    item.to !== "/platform/reports" && item.to !== "/platform/support"
    && item.to !== "/platform/legal"
);

const MENUS = {
  admin: ADMIN_MENU,
  hr: HR_MENU,
  employee: EMPLOYEE_MENU,
  superadmin: PLATFORM_MENU,
};

export const menuGroupsFor = (role) => MENUS[role] || [];

// The five phone tabs. Everything else lives behind More.
const moreSlot = { id: "more", label: "More", icon: MoreHorizontal };

export const MOBILE_SLOTS = {
  admin: [
    { id: "home", label: "Home", to: "/dashboard", icon: LayoutDashboard },
    { id: "people", label: "People", to: "/employees", icon: Users },
    { id: "attendance", label: "Attendance", to: "/attendance", icon: Clock },
    { id: "payroll", label: "Payroll", to: "/payroll", icon: Wallet },
    moreSlot,
  ],
  hr: [
    { id: "home", label: "Home", to: "/dashboard", icon: LayoutDashboard },
    { id: "people", label: "People", to: "/employees", icon: Users },
    { id: "attendance", label: "Attendance", to: "/attendance", icon: Clock },
    { id: "leave", label: "Leave", to: "/leave/requests", icon: CalendarDays },
    moreSlot,
  ],
  employee: [
    { id: "home", label: "Home", to: "/dashboard", icon: LayoutDashboard },
    {
      id: "attendance",
      label: "Attendance",
      to: "/me/attendance",
      icon: CalendarCheck,
    },
    { id: "leave", label: "Leave", to: "/me/leave", icon: CalendarDays },
    { id: "payslips", label: "Payslips", to: "/me/payslips", icon: Receipt },
    moreSlot,
  ],
  superadmin: [
    { id: "home", label: "Overview", to: "/platform", icon: LayoutDashboard },
    {
      id: "settings",
      label: "AI settings",
      to: "/platform/ai-settings",
      icon: Settings2,
    },
    {
      id: "usage",
      label: "AI usage",
      to: "/platform/ai-usage",
      icon: BarChart3,
    },
    moreSlot,
  ],
};

/** Menu entries that do not already sit in the tab bar. */
export const overflowItemsFor = (role) => {
  const slots = MOBILE_SLOTS[role] || [];
  const inBar = new Set(slots.map((slot) => slot.to).filter(Boolean));
  return menuGroupsFor(role)
    .flatMap((group) => group.items)
    .filter((item) => !inBar.has(item.to));
};

const ALL_ITEMS = Object.values(MENUS).flatMap((groups) =>
  groups.flatMap((group) => group.items)
);

const PAGE_TITLES = {
  "/admin/payroll-rules": "Payroll rules",
  [CHANGE_PASSWORD_PATH]: "Change password",
  "/reports": "My reports",
  "/support": "Help and support",
  "/platform/support": "Support settings",
  "/platform/legal": "Legal and hosting",
  "/setup": "Company setup",
  "/login": "Sign in",
};

const PREFIX_TITLES = {
  "/employees/": "Employee",
  "/meetings/": "Meeting",
  "/payroll/": "Payroll run",
  "/platform/reports/": "Report",
};

export const pageTitleFor = (pathname) => {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];

  const prefix = Object.keys(PREFIX_TITLES).find((start) =>
    pathname.startsWith(start)
  );
  if (prefix) return PREFIX_TITLES[prefix];

  const match = ALL_ITEMS.find((item) => item.to === pathname);
  return match?.label || "Page not found";
};
