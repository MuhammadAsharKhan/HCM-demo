import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Check, Copy, RotateCcw, Settings } from "lucide-react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { cn } from "@/lib/cn";
import {
  DEMO_DEFAULT_CURRENCY,
  DEMO_MODE,
  DEMO_REGIONS,
  demoRegionUrl,
  dismissDemoNote,
  isDemoNoteDismissed,
  readDemoCurrency,
  readDemoRegion,
  rememberDemoRegion,
} from "@/demo/demoMode.js";
import { useAuth } from "@/hooks/useAuth";
import { tr } from "@/i18n/translate";

const PANEL_WIDTH = 272;
const EDGE = 8;
const GAP = 6;

// The presenter controls. They are deliberately quiet: a gear in the top bar
// once signed in and a small link in the sign-in footer. The menu is a real
// menu for the keyboard, and it is portalled so it can never be clipped or push
// the page wider on a phone.
export default function DemoTools({ variant = "icon", className }) {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [region, setRegion] = useState(readDemoRegion);
  const [noteDismissed, setNoteDismissed] = useState(isDemoNoteDismissed);
  const { user, company } = useAuth();
  const currency =
    company?.currency || readDemoCurrency() || DEMO_DEFAULT_CURRENCY;
  const [position, setPosition] = useState(null);
  const [resetting, setResetting] = useState(false);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const place = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(PANEL_WIDTH, window.innerWidth - EDGE * 2);
    const height = panelRef.current?.offsetHeight || 250;
    const rtl = document.documentElement.dir === "rtl";
    const preferredLeft = rtl ? rect.left : rect.right - width;
    const left = Math.max(
      EDGE,
      Math.min(preferredLeft, window.innerWidth - width - EDGE)
    );
    let top = rect.bottom + GAP;
    if (top + height > window.innerHeight - EDGE) {
      top = rect.top - height - GAP;
    }
    setPosition({
      left,
      top: Math.max(EDGE, Math.min(top, window.innerHeight - height - EDGE)),
      width,
    });
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (panelRef.current?.contains(event.target)) return;
      if (triggerRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    const handleResize = () => place();

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleResize, true);

    const first = panelRef.current?.querySelector(
      '[role="menuitemradio"],[role="menuitem"]'
    );
    first?.focus();

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleResize, true);
    };
  }, [open]);

  if (!DEMO_MODE) return null;

  const switchRegion = (next) => {
    setOpen(false);
    rememberDemoRegion(next);
    setRegion(next);
    // The seeded company, the session and every cached screen belong to the
    // old region, so a reload is the honest way to swap them.
    window.location.assign(demoRegionUrl(next));
  };

  const copyLink = async () => {
    try {
      const href = new URL(demoRegionUrl(region), window.location.origin).href;
      await navigator.clipboard.writeText(href);
      toast.success(tr("Demo link copied"));
      setOpen(false);
    } catch {
      toast.error(tr("Could not copy the demo link"));
    }
  };

  const performReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      const { resetDemoData } = await import("@/demo/store.js");
      // The reset also clears the one-time hint flags, so the note returns with
      // the fresh data.
      resetDemoData(region);
      window.location.assign(`/login?region=${region}`);
    } catch {
      setResetting(false);
      setConfirmOpen(false);
    }
  };

  const trigger =
    variant === "footer" ? (
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "inline-flex min-h-11 items-center gap-1.5 rounded-small px-2 text-[12.5px] text-muted hover:text-text",
          className
        )}
      >
        <Settings className="h-3.5 w-3.5" aria-hidden="true" />
        {tr("Demo tools")}
      </button>
    ) : (
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={tr("Demo tools")}
        title={tr("Demo tools")}
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:bg-hover hover:text-text",
          className
        )}
      >
        <Settings className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
      </button>
    );

  const panel =
    open && position
      ? createPortal(
          <div
            ref={panelRef}
            role="menu"
            aria-label={tr("Demo tools")}
            style={{
              position: "fixed",
              left: position.left,
              top: position.top,
              width: position.width,
            }}
            className="animate-pop-in z-[80] rounded-card border border-line bg-surface-raised p-1.5 shadow-lg"
          >
            {!noteDismissed ? (
              <div className="mx-1 mb-1 flex items-start gap-2 rounded-small bg-primary-soft px-2.5 py-2">
                <p className="min-w-0 flex-1 text-[12px] leading-snug text-text-2">
                  {tr("Sample data for a fictional company")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dismissDemoNote();
                    setNoteDismissed(true);
                  }}
                  className="shrink-0 text-[12px] font-semibold text-link hover:underline"
                >
                  {tr("Dismiss")}
                </button>
              </div>
            ) : null}

            <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
              {tr("Region")}
            </p>
            {DEMO_REGIONS.map((item) => {
              const active = item.id === region;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => (active ? setOpen(false) : switchRegion(item.id))}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-small px-2.5 text-start text-[13.5px] text-text-2 hover:bg-hover hover:text-text"
                >
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center text-primary">
                    {active ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : null}
                  </span>
                  {tr(item.label)}
                </button>
              );
            })}

            <div className="my-1 h-px bg-line" />

            <div className="px-2.5 py-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                {tr("Currency")}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-text">
                  {currency}
                </span>
                {user?.role === "admin" ? (
                  <Link
                    to="/admin/organization"
                    onClick={() => setOpen(false)}
                    className="text-[12.5px] text-link hover:underline"
                  >
                    {tr("Organization")}
                  </Link>
                ) : null}
              </div>
            </div>

            <div className="my-1 h-px bg-line" />

            <button
              type="button"
              role="menuitem"
              onClick={copyLink}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-small px-2.5 text-start text-[13.5px] text-text-2 hover:bg-hover hover:text-text"
            >
              <Copy className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              {tr("Copy demo link")}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setConfirmOpen(true);
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-small px-2.5 text-start text-[13.5px] text-danger hover:bg-danger-soft"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              {tr("Reset demo data")}
            </button>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {trigger}
      {panel}

      <Modal
        open={confirmOpen}
        onClose={() => {
          if (!resetting) setConfirmOpen(false);
        }}
        title={tr("Reset the demo data?")}
        description={tr(
          "This clears the {region} demo profile and returns to the sign-in screen.",
          { region: tr(DEMO_REGIONS.find((item) => item.id === region)?.label) }
        )}
        intent="danger"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setConfirmOpen(false)}
              disabled={resetting}
            >
              {tr("Cancel")}
            </Button>
            <Button variant="danger" onClick={performReset} loading={resetting}>
              {tr("Reset demo data")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">
          {tr("Nothing else changes. The other region keeps its own demo data.")}
        </p>
      </Modal>
    </>
  );
}
