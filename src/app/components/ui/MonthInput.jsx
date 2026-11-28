import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { monthIso } from "@/lib/format";
import { intlLocaleFor } from "@/i18n/core";
import { getActiveLanguage, tr } from "@/i18n/translate";
import Field, { fieldDescriptionId } from "./Field";

const locale = () => intlLocaleFor(getActiveLanguage());
const monthName = (month, style = "long") =>
  new Intl.DateTimeFormat(locale(), { month: style, timeZone: "UTC" }).format(
    new Date(Date.UTC(2024, month - 1, 1, 12))
  );

const parseMonth = (value) => {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value || ""));
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]) };
};

const nowParts = () => {
  const [y, m] = monthIso().split("-").map(Number);
  return { y, m };
};

const MonthInput = forwardRef(function MonthInput(
  {
    label,
    error,
    hint,
    required,
    className,
    id,
    value,
    onChange,
    max,
    disabled = false,
    placeholder = "Choose a month",
    ...props
  },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;

  const selected = useMemo(() => parseMonth(value), [value]);
  const today = useMemo(nowParts, []);

  // A month after max holds no data yet (next month's attendance, a future
  // payroll month), so the panel disables it instead of opening an empty grid
  // the page cannot explain. One comparable number keeps the check short.
  const maxIndex = useMemo(() => {
    const parts = parseMonth(max);
    return parts ? parts.y * 12 + (parts.m - 1) : null;
  }, [max]);

  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(today.y);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const openPanel = useCallback(() => {
    if (disabled) return;
    setYear(selected?.y ?? today.y);
    setOpen(true);
  }, [disabled, selected, today]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  const commit = (m) => {
    onChange?.({
      target: { value: `${year}-${String(m).padStart(2, "0")}`, name: props.name },
    });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (!open) {
      if (["Enter", " ", "ArrowDown"].includes(event.key)) {
        event.preventDefault();
        openPanel();
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  // The native month picker prints the browser's own locale ("November
  // 2026"), so Arabic phones showed an English month. The custom panel is
  // touch sized and always follows the app language, on every device.
  return (
    <Field
      id={inputId}
      label={label}
      error={error}
      hint={hint}
      required={required}
    >
      <div ref={containerRef} className={cn("relative", className)}>
        <input type="hidden" ref={ref} value={value ?? ""} {...props} />

        <button
          ref={triggerRef}
          type="button"
          id={inputId}
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescriptionId(inputId, error, hint)}
          onClick={() => (open ? setOpen(false) : openPanel())}
          onKeyDown={handleKeyDown}
          className={cn(
            "flex h-10 w-full items-center gap-2 rounded-control border border-line-strong bg-surface px-3 text-start text-base",
            "focus:border-primary",
            "disabled:cursor-not-allowed disabled:opacity-60",
            error
              ? "border-danger bg-danger-soft/50 focus:border-danger"
              : "hover:border-line-strong",
            open && !error && "border-primary bg-surface"
          )}
        >
          <Calendar
            className={cn("h-[18px] w-[18px] shrink-0", selected ? "text-primary" : "text-muted")}
            aria-hidden="true"
          />
          <span className={cn("truncate", selected ? "text-text" : "text-muted")}>
            {selected ? `${monthName(selected.m)} ${selected.y}` : placeholder}
          </span>
        </button>

        {/* The panel takes the width of the field it belongs to instead of a
            fixed 320px, which on a 320px phone would hang past the viewport
            edge and cut off the last month column. */}
        {open ? (
          <div
            ref={panelRef}
            role="dialog"
            aria-label={tr("Choose a month")}
            onKeyDown={handleKeyDown}
            className="animate-pop-in absolute start-0 top-full z-50 mt-1.5 w-full rounded-card border border-line bg-surface p-3 sm:w-[320px]"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display text-sm font-bold text-text">{year}</p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setYear((current) => current - 1)}
                  aria-label={tr("Previous year")}
                  className="flex h-10 w-10 items-center justify-center rounded-small text-text-2 hover:bg-primary-soft"
                >
                  <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setYear((current) => current + 1)}
                  aria-label={tr("Next year")}
                  disabled={maxIndex !== null && (year + 1) * 12 > maxIndex}
                  className="flex h-10 w-10 items-center justify-center rounded-small text-text-2 hover:bg-primary-soft disabled:cursor-not-allowed disabled:text-muted/40 disabled:hover:bg-transparent"
                >
                  <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1">
              {Array.from({ length: 12 }, (_, index) => {
                const monthNumber = index + 1;
                const month = monthName(monthNumber, "short");
                const isSelected =
                  selected?.y === year && selected?.m === monthNumber;
                const isCurrent = today.y === year && today.m === monthNumber;
                const isFuture =
                  maxIndex !== null && year * 12 + monthNumber - 1 > maxIndex;

                return (
                  <button
                    key={month}
                    type="button"
                    onClick={() => commit(monthNumber)}
                    disabled={isFuture}
                    aria-label={`${monthName(monthNumber)} ${year}`}
                    className={cn(
                      "relative flex h-11 items-center justify-center rounded-[10px] font-display text-[13.5px] font-semibold",
                      isFuture
                        ? "cursor-not-allowed text-muted/40"
                        : isSelected
                          ? "bg-brand-gradient text-on-primary"
                          : "text-text hover:bg-primary-soft"
                    )}
                  >
                    {month}
                    {isCurrent && !isSelected ? (
                      <span
                        className="absolute bottom-1.5 h-1 w-1 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </Field>
  );
});

export default MonthInput;
