import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Search, Sparkles } from "lucide-react";
import { useAssistantPanel } from "@/components/ai/AssistantProvider";
import DemoTools from "@/components/demo/DemoTools";
import { DEMO_MODE, readDemoRegion } from "@/demo/demoMode.js";
import { pageTitleFor } from "@/config/menus";
import { useDebounce } from "@/hooks/useDebounce";
import useIsPhone from "@/hooks/useIsPhone";
import { useAuth } from "@/hooks/useAuth";
import { tr } from "@/i18n/translate";
import LanguageSwitcher from "./LanguageSwitcher";
import NotificationBell from "./NotificationBell";

const DETAIL_ROUTES = [
  { prefix: "/employees/", back: "/employees" },
  { prefix: "/meetings/", back: "/meetings" },
  { prefix: "/payroll/", back: "/payroll" },
];

const detailOf = (pathname) =>
  DETAIL_ROUTES.find(
    (entry) => pathname.startsWith(entry.prefix) && pathname !== entry.back
  );

export default function Topbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { openAssistant } = useAssistantPanel();
  const { user } = useAuth();
  const isPhone = useIsPhone();
  const canSearch = user?.role === "admin" || user?.role === "hr";
  // The West demo keeps the language switcher available but small; the Gulf
  // one shows it with its labels.
  const compactLanguage = DEMO_MODE && readDemoRegion() === "west";
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 400);

  const detail = detailOf(pathname);

  useEffect(() => {
    if (isPhone || !canSearch) return;
    const search = debouncedQuery.trim();
    if (!search) return;

    navigate(`/employees?search=${encodeURIComponent(search)}`, {
      replace: pathname === "/employees",
    });
  }, [canSearch, debouncedQuery, isPhone, navigate, pathname]);

  const goBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(detail?.back || "/dashboard");
  };

  return (
    <header
      data-top-bar=""
      className="sticky top-0 z-[4] border-b border-line bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-[16px] backdrop-saturate-[1.6]"
    >
      {isPhone ? (
        <div className="flex h-14 items-center justify-between gap-2 px-4 [@media(max-height:500px)]:h-12">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            {detail ? (
              <button
                type="button"
                onClick={goBack}
                aria-label={tr("Back")}
                className="-ms-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-text-2 active:bg-hover"
              >
                <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" strokeWidth={1.7} aria-hidden="true" />
              </button>
            ) : null}

            <p className="truncate font-display text-[17px] font-semibold tracking-[-0.02em] text-text">
              {tr(pageTitleFor(pathname))}
            </p>
          </div>

          <button
            type="button"
            onClick={openAssistant}
            aria-label={tr("Ask assistant")}
            className="flex h-11 w-11 items-center justify-center rounded-control border border-line-strong bg-surface text-text-2 active:bg-hover"
          >
            <Sparkles className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
          </button>

          <LanguageSwitcher compact />
          <NotificationBell />
          <DemoTools />
        </div>
      ) : (
        <div className="flex min-h-[66px] items-center gap-3 px-6 py-3.5 lg:px-8">
          {canSearch ? (
            <label className="flex h-10 w-full max-w-[400px] items-center gap-2.5 rounded-pill border border-line-strong bg-surface px-4 text-muted transition-[border-color,box-shadow] duration-150 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <Search className="h-[18px] w-[18px] shrink-0" strokeWidth={1.7} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={tr("Search employees, payslips, meetings")}
                aria-label={tr("Search employees, payslips and meetings")}
                className="h-full w-full border-0 bg-transparent text-[14px] text-text placeholder:text-muted focus:outline-none focus-visible:outline-none"
              />
            </label>
          ) : (
            <span className="flex-1" />
          )}

          <div className="ms-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openAssistant}
              className="inline-flex h-10 items-center gap-2 rounded-pill border border-line-strong bg-surface px-4 text-[14px] font-semibold text-text transition-colors hover:bg-hover"
            >
              <Sparkles className="h-[18px] w-[18px] text-primary" strokeWidth={1.7} aria-hidden="true" />
              {tr("Ask assistant")}
            </button>

            <LanguageSwitcher compact={compactLanguage} />
            <NotificationBell />
            <DemoTools />
          </div>
        </div>
      )}
    </header>
  );
}
