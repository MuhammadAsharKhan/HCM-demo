import { Moon, Sun } from "lucide-react";
import useTheme from "@/theme/useTheme";
import { cn } from "@/lib/cn";
import SegmentedControl from "./SegmentedControl";
import Tooltip from "./Tooltip";
import { tr } from "@/i18n/translate";

const OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/**
 * The top bar control. It switches between light and dark, and the two icons
 * cross-fade with a short rotation so the change reads without a label.
 */
export default function ThemeToggle({ className }) {
  const { resolvedTheme, cycleTheme } = useTheme();
  const mode = tr(resolvedTheme);
  const dark = resolvedTheme === "dark";

  return (
    <Tooltip label={tr("Theme: {mode}. Click to switch.", { mode })}>
      <button
        type="button"
        data-theme-toggle=""
        onClick={cycleTheme}
        aria-label={tr("Switch theme. Theme: {mode}", { mode })}
        className={cn(
          "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line-strong",
          "bg-surface text-text-2 transition-colors duration-150 hover:bg-primary-soft hover:text-text",
          className
        )}
      >
        <span className="relative h-[18px] w-[18px]" aria-hidden="true">
          <Sun
            className={cn(
              "absolute inset-0 h-[18px] w-[18px] transition-[transform,opacity] duration-200 ease-brand",
              dark ? "-rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"
            )}
          />
          <Moon
            className={cn(
              "absolute inset-0 h-[18px] w-[18px] transition-[transform,opacity] duration-200 ease-brand",
              dark ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-50 opacity-0"
            )}
          />
        </span>
      </button>
    </Tooltip>
  );
}

/** The two-option form used in menus and on My profile. */
export function ThemeSegmented({ label = "Theme", className }) {
  const { preference, setTheme } = useTheme();

  return (
    <SegmentedControl
      label={tr(label)}
      value={preference}
      onChange={setTheme}
      options={OPTIONS}
      fill
      className={className}
    />
  );
}

/** A titled appearance block for My profile and the phone More sheet. */
export function ThemeAppearance({ className, showHeading = true }) {
  return (
    <div className={cn("space-y-3", className)} data-theme-toggle="">
      {showHeading ? (
        <div>
          <h2 className="font-display text-[17px] font-bold text-text">{tr("Appearance")}</h2>
          <p className="mt-1 text-sm text-muted"> {tr("Light by default. Dark is remembered on this device.")} </p>
        </div>
      ) : null}
      <ThemeSegmented />
    </div>
  );
}
