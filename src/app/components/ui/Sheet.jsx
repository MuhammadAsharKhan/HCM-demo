import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import useKeyboardOpen from "@/hooks/useKeyboardOpen";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

// Drag further than this and the sheet closes instead of springing back.
const CLOSE_DISTANCE = 80;

/**
 * The bottom sheet: the phone presentation of every dialog. It opens over the
 * page, keeps its own header and footer in place while the body scrolls, closes
 * on a drag past 80px, on Escape, or on the backdrop, and traps focus.
 */
export default function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  dismissible = true,
  fullScreen = false,
  className,
  labelledBy,
}) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descriptionId = useId();
  const keyboardOpen = useKeyboardOpen();
  const dragRef = useRef(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (open) {
      setClosing(false);
      setDragY(0);
    }
  }, [open]);

  const requestClose = useCallback(() => {
    if (!dismissible) return;
    setClosing(true);
    window.setTimeout(() => onCloseRef.current?.(), 200);
  }, [dismissible]);

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const getFocusable = () =>
      Array.from(panel?.querySelectorAll(FOCUSABLE) || []).filter(
        (element) => element.offsetParent !== null
      );

    const firstField = panel?.querySelector(
      "input:not([disabled]):not([readonly]), textarea:not([disabled]), select:not([disabled])"
    );
    (firstField || getFocusable()[0] || panel)?.focus?.();

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && dismissible) {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== "Tab") return;

      const nodes = getFocusable();
      if (nodes.length === 0) return;

      const first = nodes[0];
      const last = nodes[nodes.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = "";
      previouslyFocused?.focus?.();
    };
  }, [open, dismissible]);

  const startDrag = (event) => {
    if (!dismissible) return;
    dragRef.current = { startY: event.clientY };
    setDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const moveDrag = (event) => {
    if (!dragRef.current) return;
    const delta = event.clientY - dragRef.current.startY;
    // Upward movement only stretches a little, so the sheet feels attached.
    setDragY(delta < 0 ? delta / 4 : delta);
  };

  const endDrag = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);

    if (dragY > CLOSE_DISTANCE) {
      setDragY(0);
      requestClose();
    } else {
      setDragY(0);
    }
  };

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div
        className="animate-overlay-in overlay-backdrop absolute inset-0"
        onClick={requestClose}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || (title ? titleId : undefined)}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          "relative flex w-full flex-col border border-line bg-surface-raised",
          fullScreen
            ? "h-dvh max-h-dvh rounded-none"
            : "animate-sheet-in max-h-[92dvh] rounded-t-card",
          closing && "translate-y-full transition-transform duration-200 ease-brand",
          className
        )}
        style={{
          transform:
            dragY !== 0
              ? `translateY(${dragY}px)`
              : closing
                ? undefined
                : "translateY(0)",
          transition: dragging ? "none" : undefined,
          paddingBottom: "env(safe-area-inset-bottom)",
          // The keyboard shrinks the visual viewport, so a full-screen sheet
          // follows it and keeps its footer reachable.
          ...(fullScreen && keyboardOpen
            ? { height: `${window.visualViewport?.height ?? window.innerHeight}px` }
            : {}),
        }}
      >
        <div
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="shrink-0 touch-none"
        >
          {fullScreen ? null : (
            <div className="flex justify-center pb-1 pt-2.5" aria-hidden="true">
              <span className="h-1.5 w-10 rounded-pill bg-line" />
            </div>
          )}

          <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-2">
            <div className="flex min-w-0 flex-col">
              {title ? (
                <h2
                  id={titleId}
                  className="break-words font-display text-[19px] font-extrabold tracking-[-0.02em] text-text [overflow-wrap:anywhere]"
                >
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p
                  id={descriptionId}
                  className="mt-1 break-words text-sm text-muted [overflow-wrap:anywhere]"
                >
                  {description}
                </p>
              ) : null}
            </div>

            {dismissible ? (
              <button
                type="button"
                onClick={requestClose}
                aria-label={tr("Close")}
                className="-me-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted active:bg-primary-soft"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3">
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 border-t border-line-soft bg-surface-raised px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
