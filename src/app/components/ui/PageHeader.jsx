import { cn } from "@/lib/cn";

export default function PageHeader({
  title,
  description,
  actions,
  className,
  ...props
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end gap-4",
        className
      )}
      {...props}
    >
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[clamp(24px,6.4vw,26px)] font-[650] leading-[1.15] tracking-[-0.02em] text-text">
          {title}
        </h1>

        {description ? (
          <p className="mt-1 max-w-[60ch] text-[14px] text-muted">
            {description}
          </p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
