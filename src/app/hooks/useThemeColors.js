import { useMemo } from "react";
import useTheme from "@/theme/useTheme";

const readVar = (name) => {
  try {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  } catch {
    return "";
  }
};

const color = (name, alpha) => {
  const channels = readVar(name);
  if (!channels) return "transparent";
  return alpha === undefined ? `rgb(${channels})` : `rgb(${channels} / ${alpha})`;
};

/**
 * Recharts takes real colour strings, not CSS classes. This reads the current
 * computed token block after the theme class has landed, and recomputes on the
 * provider's version bump so a switch repaints the charts in the same frame.
 */
export default function useThemeColors() {
  const { resolvedTheme, version } = useTheme();

  return useMemo(() => {
    const primary = color("--primary");
    const success = color("--success");
    const info = color("--info");
    const warning = color("--warning");
    const violet = color("--violet");
    const neutral = color("--neutral");

    return {
      theme: resolvedTheme,
      series: [primary, success, info, warning, violet, neutral],
      primary,
      success,
      info,
      warning,
      violet,
      neutral,
      accent: color("--chart-accent"),
      grid: color("--line-soft"),
      axis: color("--muted"),
      surface: color("--surface"),
      surfaceRaised: color("--surface-raised"),
      border: color("--line"),
      text: color("--text"),
      muted: color("--muted"),
      onPrimary: color("--on-primary"),
      tooltipBg: color("--chart-tooltip-bg"),
      tooltipText: color("--chart-tooltip-text"),
      tooltipBorder: color("--chart-tooltip-border"),
      cursor: color("--primary", 0.08),
      areaTop: 0.28,
      areaBottom: 0,
    };
    // version is the signal that the class and computed variables changed.
  }, [resolvedTheme, version]);
}
