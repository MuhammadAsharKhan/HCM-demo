import { NavLink, useLocation } from "react-router-dom";
import { MOBILE_SLOTS } from "@/config/menus";
import { useAuth } from "@/hooks/useAuth";
import useKeyboardOpen from "@/hooks/useKeyboardOpen";
import useIsPhone from "@/hooks/useIsPhone";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

/**
 * The phone tab bar. Five slots per role, the active one filled with the brand
 * gradient and marked by a 3px bar above it. It steps out of the way while the
 * keyboard is open or a sheet covers the screen.
 */
export default function BottomNav({ onOpenMore, moreOpen = false, notFound = false }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isPhone = useIsPhone();
  const keyboardOpen = useKeyboardOpen();
  const slots = MOBILE_SLOTS[user?.role] || [];

  if (!isPhone || keyboardOpen || moreOpen || slots.length === 0) return null;

  const activeSlot = notFound
    ? null
    : slots.find((slot) => slot.to && pathname.startsWith(slot.to))?.id ||
      "home";

  return (
    <nav
      data-bottom-bar=""
      aria-label={tr("Main")}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-line-soft bg-surface/85 backdrop-blur-[14px] dark:bg-ink/[0.72]",
        "pb-[env(safe-area-inset-bottom)]"
      )}
    >
      <ul className="flex h-16 items-stretch [@media(max-height:500px)]:h-14">
        {slots.map((slot) => {
          const Icon = slot.icon;
          const active = slot.id === activeSlot;

          const body = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-0 top-0 mx-auto h-[3px] w-8 rounded-b-pill",
                  active ? "bg-primary" : "bg-transparent"
                )}
              />
              <span
                className={cn(
                  "flex h-8 w-10 items-center justify-center rounded-[10px]",
                  active ? "bg-brand-gradient text-on-primary" : "text-muted"
                )}
              >
                <Icon className="h-[22px] w-[22px]" aria-hidden="true" />
              </span>
              <span
                className={cn(
                  "mt-0.5 text-[12px] leading-none",
                  active ? "font-semibold text-link" : "text-text-2"
                )}
              >
                {tr(slot.label)}
              </span>
            </>
          );

          return (
            <li key={slot.id} className="flex-1">
              {slot.to ? (
                <NavLink
                  to={slot.to}
                  className="relative flex h-full flex-col items-center justify-center gap-0.5"
                  aria-current={active ? "page" : undefined}
                >
                  {body}
                </NavLink>
              ) : (
                <button
                  type="button"
                  onClick={onOpenMore}
                  aria-haspopup="dialog"
                  aria-expanded={moreOpen}
                  className="relative flex h-full w-full flex-col items-center justify-center gap-0.5"
                >
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
