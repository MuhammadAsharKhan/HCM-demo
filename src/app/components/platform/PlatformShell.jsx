import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Flag, LifeBuoy, LogOut, MoreHorizontal } from "lucide-react";
import Logo from "@/components/brand/Logo";
import NotificationBell from "@/components/layout/NotificationBell";
import DemoBanner from "@/demo/components/DemoBanner.jsx";
import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { PLATFORM_ITEMS, PLATFORM_MOBILE_ITEMS } from "@/config/menus";
import { useI18n } from "@/i18n/I18nProvider";
import { useAuth } from "@/hooks/useAuth";
import IdleTimeout from "@/components/auth/IdleTimeout";
import { usePlatformReportUnreadCount } from "@/hooks/useReportUnread";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const linkClass = ({ isActive }) =>
  cn(
    "flex min-h-11 items-center gap-2.5 rounded-control px-3 text-sm font-medium transition-colors",
    isActive
      ? "bg-primary-soft text-text"
      : "text-text-2 hover:bg-hover hover:text-text"
  );

function NavItems({ onNavigate, reportCount }) {
  const { t } = useI18n();
  return (
    <nav className="space-y-1" aria-label={tr("Platform")}>
      {PLATFORM_ITEMS.map(({ label, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/platform"}
          className={linkClass}
          onClick={onNavigate}
        >
          <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {t(label)}
          {to === "/platform/reports" && reportCount > 0 ? (
            <span className="ms-auto rounded-pill bg-primary px-2 py-px text-[12px] font-semibold text-on-primary">
              {reportCount > 99 ? "99+" : reportCount}
            </span>
          ) : null}
        </NavLink>
      ))}
    </nav>
  );
}

export default function PlatformShell({ children }) {
  const { user, logout } = useAuth();
  const reportCount = usePlatformReportUnreadCount();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);
  const { t } = useI18n();

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-dvh bg-mist">
      <DemoBanner />
      <IdleTimeout />
      <div className="mx-auto flex min-h-dvh w-full max-w-[1440px]">
        <aside className="hidden w-60 shrink-0 border-e border-line bg-surface px-4 py-5 md:flex md:flex-col">
          <Logo variant="full" size={32} className="logo-theme" />
          <p className="mt-5 px-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
            {t("Platform console")}
          </p>
          <div className="mt-1">
            <NavItems reportCount={reportCount} />
          </div>
          <div className="mt-auto border-t border-line pt-4">
            <p className="truncate px-3 text-sm font-medium">{user?.name}</p>
            <p className="truncate px-3 text-xs text-muted" dir="auto">{user?.email}</p>
            <Button
              variant="ghost"
              className="mt-2 w-full justify-start"
              onClick={signOut}
            >
              <LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
              {t("Sign out")}
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-2 md:hidden">
              <Logo variant="full" size={28} className="logo-theme" />
              <span className="truncate text-sm font-semibold">
                {t("Platform console")}
              </span>
            </div>
            <p className="hidden text-sm font-medium text-muted md:block">
              {t("Company health and AI configuration")}
            </p>
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact />
              <NotificationBell platform />
              <span className="hidden text-xs text-muted sm:inline">
                {user?.name}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={signOut}
                aria-label={t("Sign out")}
              >
                <LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                <span className="hidden sm:inline">{t("Sign out")}</span>
              </Button>
            </div>
          </header>

          <main className="flex-1 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-10">
            <div className="mx-auto w-full max-w-[1160px] px-4 pt-5 sm:px-6 lg:pt-7">
              {children ?? <Outlet />}
            </div>
          </main>
        </div>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label={tr("Platform")}
      >
        {PLATFORM_MOBILE_ITEMS.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/platform"}
            className={({ isActive }) =>
              cn(
                "flex min-h-[3.5rem] flex-col items-center justify-center gap-0.5 text-[12px] font-medium",
                isActive ? "text-link" : "text-muted"
              )
            }
          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
            {t(label)}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-label={
            reportCount > 0
              ? tr("More, {count} new reports", { count: reportCount })
              : tr("More platform options")
          }
          className="relative flex min-h-[3.5rem] flex-col items-center justify-center gap-0.5 text-[12px] font-medium text-muted"
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" /> {tr("More")} {reportCount > 0 ? (
            <span
              className="absolute end-5 top-2.5 h-2 w-2 rounded-full bg-alert-dot"
              aria-hidden="true"
            />
          ) : null}
        </button>
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={tr("More")}>
        <div className="space-y-3">
          <div>
            <p className="text-sm font-medium">{user?.name}</p>
            <p className="text-xs text-muted">{user?.email}</p>
          </div>

          <NavLink
            to="/platform/reports"
            onClick={() => setMoreOpen(false)}
            className="flex min-h-14 items-center gap-3 rounded-card bg-primary-soft px-3 text-sm font-semibold text-link"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-surface text-link">
              <Flag className="h-[18px] w-[18px]" aria-hidden="true" />
            </span> {tr("Reports")} {reportCount > 0 ? (
              <span className="ms-auto rounded-pill bg-primary px-2 py-px text-[12px] font-semibold text-on-primary">
                {reportCount > 99 ? "99+" : reportCount}
              </span>
            ) : null}
          </NavLink>

          <NavLink
            to="/platform/support"
            onClick={() => setMoreOpen(false)}
            className="flex min-h-14 items-center gap-3 rounded-card bg-primary-soft px-3 text-sm font-semibold text-link"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-surface text-link">
              <LifeBuoy className="h-[18px] w-[18px]" aria-hidden="true" />
            </span> {tr("Support settings")} </NavLink>

          <Button variant="secondary" className="w-full" onClick={signOut}>
            <LogOut className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {tr("Sign out")} </Button>
        </div>
      </Sheet>
    </div>
  );
}
