import { forwardRef, useId } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * A checkbox with its label. The label wraps the box, so the whole row is the
 * tap target on a phone and the text toggles it as well.
 */
const Checkbox = forwardRef(function Checkbox(
  { label, error, hint, className, id, ...props },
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
        <span className="relative mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
          <input
            ref={ref}
            id={inputId}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            className={cn(
              "peer h-6 w-6 cursor-pointer appearance-none rounded-[6px] border bg-surface",
              "transition-[background-color,border-color] duration-150",
              "",
              "checked:border-primary checked:bg-brand-gradient",
              "disabled:cursor-not-allowed disabled:opacity-50",
              error ? "border-danger" : "border-line-strong"
            )}
            {...props}
          />
          <Check
            className="pointer-events-none absolute h-3.5 w-3.5 scale-90 text-on-primary opacity-0 transition-[opacity,transform] duration-150 peer-checked:scale-100 peer-checked:opacity-100"
            aria-hidden="true"
          />
        </span>

        {label ? <span className="min-w-0 text-sm text-text">{label}</span> : null}
      </label>

      {error ? (
        <p className="mt-1 text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

export default Checkbox;
