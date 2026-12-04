import { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Logo from "@/components/brand/Logo";
import UserMenu from "@/components/layout/UserMenu";
import { menuGroupsFor } from "@/config/menus";
import { useAuth } from "@/hooks/useAuth";
import useBrand from "@/hooks/useBrand";
import { useI18n } from "@/i18n/I18nProvider";
import { listLeaveRequests } from "@/api/leave.api";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";
import { PRODUCT_NAME, isolateProductName } from "@/config/product";

const STORAGE_KEY = "app.sidebar.collapsed";

const NAV_KEYS = {
  "/dashboard": "nav.dashboard",
  "/admin/organization": "nav.organization",
  "/admin/users": "nav.users",
  "/employees": "nav.employees",
  "/expiring": "nav.expiringSoon",
  "/roster": "nav.roster",
  "/attendance": "nav.attendance",
  "/leave/requests": "nav.leaveRequests",
  "/payroll": "nav.payroll",
  "/monthly-reports": "Monthly reports",
  "/admin/payroll-rules": "nav.payrollRules",
  "/announcements": "nav.announcements",
  "/meetings": "nav.meetings",
  "/support": "nav.support",
  "/admin/audit": "nav.auditLog",
  "/me/attendance": "nav.myAttendance",
  "/me/leave": "nav.myLeave",
  "/me/payslips": "nav.myPayslips",
  "/me/profile": "nav.myProfile",
  "/me/security": "Account security",
  "/platform": "nav.overview",
  "/platform/reports": "nav.reports",
  "/platform/ai-settings": "nav.aiSettings",
  "/platform/ai-usage": "nav.aiUsage",
  "/platform/support": "nav.supportSettings",
  "/platform/security": "Account security",
};

export const readCollapsed = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
};

export default function Sidebar({
  onNavigate,
  className,
  collapsed = false,
  onToggleCollapse,
}) {
  const { user } = useAuth();
  const brand = useBrand();
  const { t } = useI18n();
  const { pathname } = useLocation();
  const groups = menuGroupsFor(user?.role);
  const [pendingLeave, setPendingLeave] = useState(0);
  const [leaveVersion, setLeaveVersion] = useState(0);

  useEffect(() => {
    const refresh = () => setLeaveVersion((current) => current + 1);
    window.addEventListener("leave:changed", refresh);
    return () => window.removeEventListener("leave:changed", refresh);
  }, []);

  useEffect(() => {
    if (!user || user.role === "employee") {
      setPendingLeave(0);
      return undefined;
    }

    let active = true;
    listLeaveRequests({ status: "pending", page: 1, limit: 1 })
      .then((data) => {
        if (active) setPendingLeave(data?.pagination?.total || 0);
      })
      .catch(() => {
        if (active) setPendingLeave(0);
      });

    return () => {
      active = false;
    };
  }, [pathname, user, leaveVersion]);

  return (
    <aside
      className={cn(
        "relative z-30 flex h-full flex-col bg-side text-side-ink",
        collapsed ? "w-[84px] px-2" : "w-[248px] px-3.5",
        "pb-3.5 pt-5",
        "transition-[width] duration-200 ease-brand",
        className
      )}
    >
      <div
        className={cn(
          "flex shrink-0 items-center pb-[22px] pt-0.5",
          collapsed ? "justify-center gap-1" : "gap-2 px-2.5"
        )}
      >
        <NavLink
          to="/dashboard"
          onClick={onNavigate}
          aria-label={`${brand.name} — ${isolateProductName()}`}
          className={cn(
            "flex min-h-11 min-w-0 items-center gap-2 rounded-small text-on-ink",
            collapsed && "h-11 w-11 justify-center"
          )}
        >
          <Logo
            variant="mark"
            size={collapsed ? 32 : 30}
            decorative={!collapsed}
          />
          {collapsed ? null : (
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[14.5px] font-semibold leading-tight">
                {brand.name}
              </span>
              <span className="truncate text-[12px] leading-tight text-side-ink" dir="ltr">
                {PRODUCT_NAME}
              </span>
            </span>
          )}
        </NavLink>

        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={tr(collapsed ? "Expand navigation" : "Collapse navigation")}
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-small text-side-ink hover:bg-on-ink/10 hover:text-on-ink",
              collapsed ? "" : "ms-auto"
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      <nav
        aria-label={tr("Main")}
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
      >
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.id}>
              {group.label && !collapsed ? (
                <p className="px-3 pb-2 text-[12.5px] font-semibold text-side-ink">
                  {t(`nav.groups.${group.id}`, group.label)}
                </p>
              ) : null}

              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const pending =
                    item.to === "/leave/requests" ? pendingLeave : 0;

                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        onClick={onNavigate}
                        title={
                          collapsed
                            ? t(NAV_KEYS[item.to] || "", item.label)
                            : undefined
                        }
                        className={({ isActive }) =>
                          cn(
                            "relative flex min-h-10 items-center rounded-[10px] font-medium transition-colors duration-150",
                            collapsed
                              ? "justify-center px-0 py-2.5"
                              : "gap-3 px-3 py-2.5",
                            isActive
                              ? "bg-on-ink/[0.12] text-on-ink outline outline-1 -outline-offset-1 outline-on-ink/[0.08]"
                              : "text-side-ink hover:bg-on-ink/[0.06] hover:text-on-ink"
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className="h-[18px] w-[18px] shrink-0"
                              strokeWidth={1.7}
                              aria-hidden="true"
                            />
                            {collapsed ? null : (
                              <span className="truncate text-[14px]">
                                {t(NAV_KEYS[item.to] || "", item.label)}
                              </span>
                            )}
                            {pending > 0 ? (
                              collapsed ? (
                                <span
                                  className="absolute end-2 top-2 h-2 w-2 rounded-full bg-primary"
                                  aria-label={tr("{count} pending leave requests", { count: pending })}
                                />
                              ) : (
                                <span className="ms-auto rounded-pill bg-primary px-2 py-px text-[12px] font-semibold text-on-primary">
                                  {pending}
                                </span>
                              )
                            ) : null}
                          </>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <div className="shrink-0 pt-3">
        <UserMenu compact={collapsed} />
      </div>
    </aside>
  );
}
