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

      {/* On a phone the actions take their own row. Beside the title they were
          sized to their content, so a field given w-full stayed as narrow as
          its own text and its popover inherited that width. */}
      {actions ? (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
