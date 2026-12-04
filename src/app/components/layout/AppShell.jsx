import { useCallback, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { AssistantProvider } from "@/components/ai/AssistantProvider";
import IdleTimeout from "@/components/auth/IdleTimeout";
import { CompanyTimeProvider } from "@/context/CompanyTimeContext";
import DemoBanner from "@/demo/components/DemoBanner.jsx";
import DemoHint from "@/demo/components/DemoHint.jsx";
import useIsPhone from "@/hooks/useIsPhone";
import useMediaQuery from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";
import BottomNav from "./BottomNav";
import MoreSheet from "./MoreSheet";
import Sidebar, { readCollapsed } from "./Sidebar";
import Topbar from "./Topbar";

const STORAGE_KEY = "app.sidebar.collapsed";

export default function AppShell({ children, notFound = false }) {
  const isPhone = useIsPhone();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);

  // With the keyboard open, the field being edited is scrolled to the middle of
  // what is left of the screen.
  useEffect(() => {
    if (!isPhone) return undefined;

    const handleFocus = (event) => {
      const field = event.target;
      if (!(field instanceof HTMLElement)) return;
      if (!field.matches("input, select, textarea")) return;

      window.setTimeout(() => {
        field.scrollIntoView({ block: "center", behavior: "smooth" });
      }, 300);
    };

    document.addEventListener("focusin", handleFocus);
    return () => document.removeEventListener("focusin", handleFocus);
  }, [isPhone]);

  const toggleCollapse = useCallback(() => {
    setCollapsed((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // A blocked storage write only costs the preference.
      }
      return next;
    });
  }, []);

  return (
    <CompanyTimeProvider>
      <AssistantProvider>
        <IdleTimeout />
        <div className="min-h-dvh bg-mist">
          <DemoBanner />
          {/* one faint blue glow, top left */}
          <div
            aria-hidden="true"
            data-resp-ignore="decorative glow"
            className="pointer-events-none fixed start-0 top-0 h-[600px] w-[600px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-primary/[0.07] blur-[100px]"
          />

          <div className="relative flex min-h-dvh">
            {/* Nothing on a phone: the tab bar carries the navigation there.
                Tablets get the 84px icon rail. */}
            <Sidebar
              className={cn(
                "sticky top-0 h-dvh shrink-0",
                isPhone ? "hidden" : "hidden md:flex"
              )}
              collapsed={collapsed || !isDesktop}
              onToggleCollapse={isDesktop ? toggleCollapse : undefined}
            />

            <div className="flex min-w-0 flex-1 flex-col">
              <Topbar />

              <main className="flex-1">
                <div
                  className={cn(
                    "mx-auto w-full max-w-[1280px] px-4 pt-5 sm:px-6 lg:px-8 lg:pt-7",
                    isPhone
                      ? // The tab bar plus the floating assistant button, which
                        // sits 4.75rem up and is 3.5rem tall: content stops
                        // above the launcher instead of under it.
                        "pb-[calc(9rem+env(safe-area-inset-bottom))]"
                      : "pb-8 lg:pb-20"
                  )}
                >
                  <DemoHint />
                  {children ?? <Outlet />}
                </div>
              </main>
            </div>
          </div>

          {isPhone ? (
            <>
              <BottomNav
                onOpenMore={() => setMoreOpen(true)}
                moreOpen={moreOpen}
                notFound={notFound}
              />
              <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
            </>
          ) : null}
        </div>
      </AssistantProvider>
    </CompanyTimeProvider>
  );
}
