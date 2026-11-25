import { forwardRef, useId } from "react";
import { cn } from "@/lib/cn";
import Field, { fieldDescriptionId } from "./Field";

/**
 * 40px control. `leadingIcon` takes a lucide component and turns primary
 * while the field has focus; `trailing` takes a node for a reveal button or a
 * unit label.
 */
const Input = forwardRef(function Input(
  {
    label,
    error,
    hint,
    required,
    className,
    id,
    leadingIcon: LeadingIcon,
    trailing,
    ...props
  },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <Field
      id={inputId}
      label={label}
      error={error}
      hint={hint}
      required={required}
    >
      <div className="group relative">
        {LeadingIcon ? (
          <LeadingIcon
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute start-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2",
              error ? "text-danger" : "text-muted group-focus-within:text-primary"
            )}
          />
        ) : null}

        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescriptionId(inputId, error, hint)}
          dir="auto"
          className={cn(
            "h-12 w-full rounded-control border border-line-strong bg-surface px-3 text-[16px] text-text placeholder:text-muted sm:h-10",
            "focus:border-primary",
            "disabled:cursor-not-allowed disabled:opacity-60",
            error
              ? "border-danger bg-danger-soft/50 focus:border-danger"
              : "hover:border-line-strong",
            LeadingIcon && "ps-9",
            trailing && "pe-12",
            className
          )}
          {...props}
        />

        {trailing ? (
          <div className="absolute end-1.5 top-1/2 -translate-y-1/2">
            {trailing}
          </div>
        ) : null}
      </div>
    </Field>
  );
});

export default Input;
