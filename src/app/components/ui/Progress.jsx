import { cn } from "@/lib/cn";

export default function Progress({
  value = 0,
  max = 100,
  label,
  hint,
  className,
  barClassName,
  ...props
}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const percent = Math.round(ratio * 100);

  return (
    <div className={cn("w-full", className)} {...props}>
      {label || hint ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          {label ? (
            <span className="text-[12.5px] font-medium text-text">{label}</span>
          ) : null}
          {/* A "2/6" hint reverses in an Arabic context unless it is its own
              directional run, so the hint is isolated rather than plain. */}
          {hint ? (
            <bdi className="text-[12.5px] tabular-nums text-muted">{hint}</bdi>
          ) : null}
        </div>
      ) : null}

      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || undefined}
        className={cn(
          "h-2 w-full overflow-hidden rounded-pill bg-surface-track",
          barClassName
        )}
      >
        <div
          className="h-full rounded-pill bg-primary transition-[width] duration-300 ease-brand"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
