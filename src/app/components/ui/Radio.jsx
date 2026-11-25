import { forwardRef, useId } from "react";
import { cn } from "@/lib/cn";

const Radio = forwardRef(function Radio(
  { label, hint, error, className, id, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <div className={cn("min-w-0", className)}>
      <label
        htmlFor={inputId}
        className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1"
      >
        <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
          <input
            ref={ref}
            id={inputId}
            type="radio"
            aria-invalid={error ? true : undefined}
            className={cn(
              "peer h-5 w-5 cursor-pointer appearance-none rounded-full border border-line-strong bg-surface",
              "transition-[background-color,border-color] duration-150",
              "checked:border-primary checked:bg-primary",
              "disabled:cursor-not-allowed disabled:opacity-50",
              error && "border-danger"
            )}
            {...props}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-2 w-2 scale-0 rounded-full bg-on-primary transition-transform duration-150 peer-checked:scale-100"
          />
        </span>

        {label ? (
          <span className="min-w-0 py-0.5 text-sm text-text">{label}</span>
        ) : null}
      </label>

      {error ? (
        <p className="mt-1 text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

export default Radio;
