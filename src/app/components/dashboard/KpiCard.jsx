import { cn } from "@/lib/cn";

const TAG_TONES = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-hover text-muted",
};

export default function KpiCard({
  icon: Icon,
  label,
  value,
  tag,
  tagTone = "neutral",
  note,
  loading = false,
  accent = "bg-primary",
  className,
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-0 flex-col overflow-hidden rounded-[16px] border border-line bg-surface p-4 min-[1100px]:min-h-[158px] min-[1100px]:p-[18px_20px]",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-x-0 top-0 h-[2px]", accent)}
      />

      <div className="flex items-center gap-2 text-[14px] font-medium text-muted">
        {Icon ? (
          <Icon
            className="h-[18px] w-[18px] shrink-0"
            strokeWidth={1.7}
            aria-hidden="true"
          />
        ) : null}
        <span className="min-w-0 break-words">{label}</span>
      </div>

      {loading ? (
        <div className="my-[8px_0_6px] space-y-2" aria-busy="true">
          <div className="skeleton h-8 w-24" />
          <div className="skeleton h-4 w-20" />
        </div>
      ) : (
        <p
          data-money
          style={{ fontSize: "clamp(16px, 4.6vw, 32px)" }}
          className="my-[8px_0_6px] font-display font-[700] leading-[1.15] tracking-[-0.025em] text-text tabular-nums"
        >
          {value}
        </p>
      )}

      <div className="mt-auto flex min-h-[20px] flex-wrap items-center gap-x-1.5 gap-y-1">
        {tag ? (
          <span
            className={cn(
              "inline-flex items-center rounded-pill px-2 py-px text-[12.5px] font-semibold",
              TAG_TONES[tagTone] || TAG_TONES.neutral
            )}
          >
            {tag}
          </span>
        ) : null}
        {note ? <span className="text-[13px] text-muted">{note}</span> : null}
      </div>
    </div>
  );
}
