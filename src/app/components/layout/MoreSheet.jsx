import { NavLink, useNavigate } from "react-router-dom";
import { ArrowLeftRight, FileText, Flag, KeyRound, LogOut } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Sheet from "@/components/ui/Sheet";
import { ThemeAppearance } from "@/components/ui/ThemeToggle";
import { ROLE_LABELS, overflowItemsFor } from "@/config/menus";
import { DEMO_MODE } from "@/demo/demoMode.js";
import { useAuth } from "@/hooks/useAuth";
import { useMyReportUnreadCount } from "@/hooks/useReportUnread";
import { useReportProblem } from "@/context/ReportProblemContext";
import { CHANGE_PASSWORD_PATH } from "@/lib/navigation";
import { tr } from "@/i18n/translate";

/** Everything that does not fit in the five phone tabs. */
export default function MoreSheet({ open, onClose }) {
  const { user, logout } = useAuth();
  const reports = useReportProblem();
  const unreadReports = useMyReportUnreadCount();
  const navigate = useNavigate();
  const items = overflowItemsFor(user?.role);

  const signOut = async () => {
    onClose();
    await logout();
    navigate("/login", { replace: true });
  };

  // A demo prospect can pick another role without signing out by hand.
  const switchRole = async () => {
    onClose();
    try {
      const { clearDemoSession } = await import("@/demo/store.js");
      clearDemoSession();
    } catch {
      // The sign-out below still ends the session for this page.
    }
    await logout().catch(() => {});
    navigate("/login", { replace: true });
  };

  return (
    <Sheet open={open} onClose={onClose} title={tr("More")}>
      <div className="flex items-center gap-3 rounded-card bg-mist p-3">
        <Avatar user={user} size="md" />
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-text">
            {user?.name}
          </p>
          <p className="truncate text-xs text-muted">
            {tr(ROLE_LABELS[user?.role] || "Signed in")}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-card border border-line-soft bg-surface p-3">
        <ThemeAppearance />
      </div>

      <ul className="mt-3 divide-y divide-line-soft">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                onClick={onClose}
                className="flex h-14 items-center gap-3 text-[15px] text-text"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-link">
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                {tr(item.label)}
              </NavLink>
            </li>
          );
        })}

        <li>
          <button
            type="button"
            onClick={() => {
              onClose();
              reports?.openReport?.();
            }}
            className="flex h-14 w-full items-center gap-3 text-start text-[15px] text-text"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-link">
              <Flag className="h-[18px] w-[18px]" aria-hidden="true" />
            </span> {tr("Report a problem")} </button>
        </li>

        <li>
          <NavLink
            to="/reports"
            onClick={onClose}
            className="flex h-14 items-center gap-3 text-[15px] text-text"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-link">
              <FileText className="h-[18px] w-[18px]" aria-hidden="true" />
            </span> {tr("My reports")} {unreadReports > 0 ? (
              <span
                className="ms-auto h-2.5 w-2.5 rounded-full bg-primary"
                aria-label={tr("New reply")}
              />
            ) : null}
          </NavLink>
        </li>

        <li>
          <NavLink
            to={CHANGE_PASSWORD_PATH}
            onClick={onClose}
            className="flex h-14 items-center gap-3 text-[15px] text-text"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-link">
              <KeyRound className="h-[18px] w-[18px]" aria-hidden="true" />
            </span> {tr("Change password")} </NavLink>
        </li>

        {DEMO_MODE ? (
          <li>
            <button
              type="button"
              onClick={switchRole}
              className="flex h-14 w-full items-center gap-3 text-start text-[15px] text-text"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-link">
                <ArrowLeftRight className="h-[18px] w-[18px]" aria-hidden="true" />
              </span> {tr("Switch role")} </button>
          </li>
        ) : null}

        <li>
          <button
            type="button"
            onClick={signOut}
            className="flex h-14 w-full items-center gap-3 text-start text-[15px] text-danger"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-danger-soft text-danger">
              <LogOut className="h-[18px] w-[18px] rtl:-scale-x-100" aria-hidden="true" />
            </span> {tr("Sign out")} </button>
        </li>
      </ul>
    </Sheet>
  );
}
