import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { cn } from "@/lib/cn";
import Field, { fieldDescriptionId } from "./Field";
import { tr } from "@/i18n/translate";

/**
 * Password field: same 40px control as Input, a reveal toggle with an
 * accessible name, and a caps lock warning while the key state says so.
 */
const PasswordInput = forwardRef(function PasswordInput(
  {
    label,
    error,
    hint,
    required,
    className,
    id,
    leadingIcon: LeadingIcon = Lock,
    onKeyUp,
    onKeyDown,
    hideIcon = false,
    ...props
  },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const readCapsLock = (event) => {
    if (typeof event.getModifierState === "function") {
      setCapsLock(event.getModifierState("CapsLock"));
    }
  };

  return (
    <Field
      id={inputId}
      label={label}
      error={error}
      hint={hint}
      required={required}
    >
      <div className="group relative">
        {hideIcon ? null : (
          <LeadingIcon
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute start-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2",
              error
                ? "text-danger"
                : "text-muted group-focus-within:text-primary"
            )}
          />
        )}

        <input
          ref={ref}
          id={inputId}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescriptionId(inputId, error, hint)}
          onKeyUp={(event) => {
            readCapsLock(event);
            onKeyUp?.(event);
          }}
          onKeyDown={(event) => {
            readCapsLock(event);
            onKeyDown?.(event);
          }}
          onBlur={(event) => {
            setCapsLock(false);
            props.onBlur?.(event);
          }}
          className={cn(
            "h-10 w-full rounded-control border border-line-strong bg-surface py-0 pe-12 text-[16px] text-text placeholder:text-muted",
            "focus:border-primary",
            "disabled:cursor-not-allowed disabled:opacity-60",
            error
              ? "border-danger bg-danger-soft/50 focus:border-danger"
              : "hover:border-line-strong",
            hideIcon ? "ps-3" : "ps-9",
            className
          )}
          {...props}
        />

        <button
          type="button"
          onClick={() => setVisible((previous) => !previous)}
          aria-label={tr(visible ? "Hide password" : "Show password")}
          aria-pressed={visible}
          className="absolute end-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-small text-muted hover:bg-primary-soft hover:text-link focus-visible:text-link"
        >
          {visible ? (
            <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
          ) : (
            <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
          )}
        </button>
      </div>

      {capsLock ? (
        <p aria-live="polite" className="text-xs text-warning"> {tr("Caps lock is on.")} </p>
      ) : null}
    </Field>
  );
});

export default PasswordInput;
