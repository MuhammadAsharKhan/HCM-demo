import { forwardRef, useId } from "react";
import { cn } from "@/lib/cn";
import Field, { fieldDescriptionId } from "./Field";

const Textarea = forwardRef(function Textarea(
  { label, error, hint, required, className, id, rows = 4, ...props },
  ref
) {
  const autoId = useId();
  const textareaId = id || autoId;

  return (
    <Field
      id={textareaId}
      label={label}
      error={error}
      hint={hint}
      required={required}
    >
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldDescriptionId(textareaId, error, hint)}
        dir="auto"
        className={cn(
          "w-full resize-y rounded-control border border-line-strong bg-surface-sunken px-3.5 py-3 text-[16px] text-text placeholder:text-muted",
          "focus:border-primary",
          "disabled:cursor-not-allowed disabled:opacity-60",
          error
            ? "border-danger bg-danger-soft/50 focus:border-danger"
            : "hover:border-line-strong",
          className
        )}
        {...props}
      />
    </Field>
  );
});

export default Textarea;
