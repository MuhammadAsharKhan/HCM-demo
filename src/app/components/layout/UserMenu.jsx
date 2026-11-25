import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  FileText,
  Flag,
  KeyRound,
  LogOut,
  UserRound,
} from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { ThemeSegmented } from "@/components/ui/ThemeToggle";
import { ROLE_LABELS } from "@/config/menus";
import { DEMO_MODE } from "@/demo/demoMode.js";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { useMyReportUnreadCount } from "@/hooks/useReportUnread";
import { useReportProblem } from "@/context/ReportProblemContext";
import { CHANGE_PASSWORD_PATH } from "@/lib/navigation";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

/** The glass profile card at the bottom of the sidebar. */
export default function UserMenu({ compact = false }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const reports = useReportProblem();
  const unreadReports = useMyReportUnreadCount();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const navigate = useNavigate();
  const canOpenProfile = user?.role === "hr" || user?.role === "employee";

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  // Back to the role picker without a manual sign-out. The demo session is
  // cleared so a reload cannot restore the role that was just left.
  const switchRole = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setOpen(false);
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
    <div
      ref={containerRef}
      className={cn("relative", compact && "mx-auto w-11")}
    >
      {compact ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((previous) => !previous)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={t("account.menu")}
          title={tr("Account, theme and sign out")}
          className="flex h-11 w-11 items-center justify-center rounded-[14px] border border-on-ink/10 bg-on-ink/[0.07] text-on-ink transition-colors hover:bg-on-ink/10"
        >
          <Avatar user={user} size="md" />
        </button>
      ) : (
        <div className="flex items-center gap-2.5 rounded-[14px] border border-on-ink/10 bg-on-ink/[0.07] p-2.5 backdrop-blur-[12px]">
          <Avatar user={user} size="md" />

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((previous) => !previous)}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={t("account.menu")}
            className="min-h-10 min-w-0 flex-1 rounded-small text-start"
          >
            <span className="block truncate text-[13.5px] font-semibold text-on-ink">
              <bdi>{user?.name || t("account.signedIn")}</bdi>
            </span>
            <span className="block truncate text-[12.5px] text-side-ink">
              {tr(ROLE_LABELS[user?.role] || "Member")}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label={t("account.signOut")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-small text-side-ink hover:bg-on-ink/10 hover:text-on-ink disabled:opacity-60"
          >
            <LogOut className="h-[18px] w-[18px] rtl:-scale-x-100" strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      )}

      {open ? (
        <div
          role="menu"
          className={cn(
            "animate-pop-in absolute bottom-full start-0 z-50 mb-2",
            "origin-bottom-left overflow-hidden rounded-[14px] border border-line bg-surface-raised p-1.5 rtl:origin-bottom-right",
            compact ? "w-[300px]" : "w-full min-w-[228px]"
          )}
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-[13.5px] font-semibold text-text" dir="auto">
              {user?.name}
            </p>
            <p className="truncate text-[12.5px] text-muted">
              {tr(ROLE_LABELS[user?.role] || "Signed in")}
            </p>
            {user?.email ? (
              <p className="mt-0.5 truncate text-[12.5px] text-muted">
                <bdi>{user.email}</bdi>
              </p>
            ) : null}
          </div>

          <div className="my-1 h-px bg-line" />

          <div className="px-2.5 pb-2 pt-1">
            <p className="mb-1.5 text-[12.5px] font-medium text-muted">
              {t("account.theme")}
            </p>
            <ThemeSegmented
              label={tr("Theme")}
              className={compact ? "w-full [&_button]:px-2.5" : "w-full"}
            />
          </div>

          <div className="my-1 h-px bg-line" />

          {canOpenProfile ? (
            <Link
              to="/me/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex h-10 items-center gap-2.5 rounded-small px-2.5 text-[13.5px] text-text-2 hover:bg-hover hover:text-text"
            >
              <UserRound className="h-[18px] w-[18px] text-muted" strokeWidth={1.7} aria-hidden="true" />
              {t("account.myProfile")}
            </Link>
          ) : null}

          {reports?.canReport ? (
            <>
              <Link
                to="/reports"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex h-10 items-center gap-2.5 rounded-small px-2.5 text-[13.5px] text-text-2 hover:bg-hover hover:text-text"
              >
                <FileText
                  className="h-[18px] w-[18px] text-muted"
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
                {t("account.myReports")}
                {unreadReports > 0 ? (
                  <span
                    className="ms-auto h-2 w-2 rounded-full bg-primary"
                    aria-label={t("account.newReply")}
                  />
                ) : null}
              </Link>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  reports.openReport();
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-small px-2.5 text-start text-[13.5px] text-text-2 hover:bg-hover hover:text-text"
              >
                <Flag
                  className="h-[18px] w-[18px] text-muted"
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
                {t("account.reportProblem")}
              </button>
            </>
          ) : null}

          {DEMO_MODE ? (
            <button
              type="button"
              role="menuitem"
              onClick={switchRole}
              disabled={signingOut}
              className="flex h-10 w-full items-center gap-2.5 rounded-small px-2.5 text-start text-[13.5px] text-text-2 hover:bg-hover hover:text-text disabled:opacity-60"
            >
              <ArrowLeftRight
                className="h-[18px] w-[18px] text-muted"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              {tr("Switch role")}
            </button>
          ) : null}

          <Link
            to={CHANGE_PASSWORD_PATH}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex h-10 items-center gap-2.5 rounded-small px-2.5 text-[13.5px] text-text-2 hover:bg-hover hover:text-text"
          >
            <KeyRound className="h-[18px] w-[18px] text-muted" strokeWidth={1.7} aria-hidden="true" />
            {t("account.changePassword")}
          </Link>

          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex h-10 w-full items-center gap-2.5 rounded-small px-2.5 text-start text-[13.5px] text-danger hover:bg-danger-soft disabled:opacity-60"
          >
            <LogOut className="h-[18px] w-[18px] rtl:-scale-x-100" strokeWidth={1.7} aria-hidden="true" />
            {t("account.signOut")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
