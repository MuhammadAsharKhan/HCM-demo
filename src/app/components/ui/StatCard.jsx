import { cn } from "@/lib/cn";
import Card from "./Card";

export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  className,
  valueClassName,
  ...props
}) {
  return (
    <Card className={cn("p-5", className)} {...props}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] font-[550] text-muted">{label}</p>
          <p
            className={cn(
              // A long value ("131h 22m" or a seven-figure amount) wraps
              // instead of clipping its tail in a half-width card on a phone.
              // Nothing here is forced onto one line.
              "mt-2 break-words font-display text-[30px] font-[650] leading-[1.15] tabular-nums tracking-[-0.025em] text-text",
              valueClassName
            )}
          >
            {value}
          </p>
        </div>
        {Icon ? (
          <Icon className="h-[18px] w-[18px] shrink-0 text-muted" strokeWidth={1.7} aria-hidden="true" />
        ) : null}
      </div>
      {hint ? <p className="mt-1.5 text-[13px] text-muted">{hint}</p> : null}
    </Card>
  );
}
