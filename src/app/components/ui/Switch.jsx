import { forwardRef, useId } from "react";
import { cn } from "@/lib/cn";

/**
 * 44 x 26 switch in a 44px row. The native checkbox stays in the DOM so
 * `checked`, `onChange` and `ref` behave as before; the track and knob are
 * drawn with peers, and the whole row toggles it.
 */
const Switch = forwardRef(function Switch(
  { label, hint, className, id, disabled, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        "flex min-h-11 items-center gap-3",
        disabled ? "cursor-not-allowed" : "cursor-pointer",
        className
      )}
    >
      <span className="relative inline-flex h-[26px] w-11 shrink-0 items-center">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          role="switch"
          disabled={disabled}
          className={cn(
            "peer h-[26px] w-11 cursor-pointer appearance-none rounded-pill bg-line-strong",
            "transition-[background-color] duration-150 ease-brand",
            "checked:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
          )}
          {...props}
        />
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute start-[3px] top-[3px] h-5 w-5 rounded-full bg-on-primary",
            "transition-transform duration-150 ease-brand peer-checked:translate-x-[18px]"
          )}
        />
      </span>

      {label ? (
        <span className="min-w-0">
          <span className="block font-display text-sm font-semibold text-text">
            {label}
          </span>
          {hint ? <span className="mt-0.5 block text-xs text-muted">{hint}</span> : null}
        </span>
      ) : null}
    </label>
  );
});

export default Switch;
