import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

export const tabId = (prefix, id) => `${prefix}-tab-${id}`;
export const tabPanelId = (prefix, id) => `${prefix}-panel-${id}`;

export default function Tabs({
  tabs,
  value,
  onChange,
  idPrefix = "tabs",
  label = "Sections",
  className,
  ...props
}) {
  const handleKeyDown = (event, index) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;

    event.preventDefault();
    const rtl = document.documentElement.dir === "rtl";
    const forward = event.key === (rtl ? "ArrowLeft" : "ArrowRight");
    const offset = forward ? 1 : -1;
    const nextIndex = (index + offset + tabs.length) % tabs.length;
    const next = tabs[nextIndex];

    onChange(next.id);
    document.getElementById(tabId(idPrefix, next.id))?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={tr(label)}
      className={cn(
        "no-scrollbar flex snap-x gap-[22px] overflow-x-auto border-b border-line",
        className
      )}
      {...props}
    >
      {tabs.map((tab, index) => {
        const active = tab.id === value;

        return (
          <button
            key={tab.id}
            id={tabId(idPrefix, tab.id)}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "-mb-px flex min-h-10 min-w-10 shrink-0 snap-start items-center border-b-2 px-0 py-2.5 text-[14px] font-semibold transition-colors",
              active
                ? "border-primary text-text"
                : "border-transparent text-muted hover:text-text"
            )}
          >
            {tr(tab.label)}
          </button>
        );
      })}
    </div>
  );
}
