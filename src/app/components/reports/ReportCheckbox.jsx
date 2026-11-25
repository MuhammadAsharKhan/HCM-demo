import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export default function ReportCheckbox({
  checked,
  onChange,
  label,
  className,
}) {
  return (
    <label
      onClick={(event) => event.stopPropagation()}
      className={cn(
        "relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-control",
        className
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={label}
        className="peer h-5 w-5 cursor-pointer appearance-none rounded-[6px] border border-line-strong bg-surface checked:border-primary checked:bg-brand-gradient"
      />
      <Check
        className="pointer-events-none absolute h-3.5 w-3.5 text-on-primary opacity-0 transition-opacity peer-checked:opacity-100"
        aria-hidden="true"
      />
    </label>
  );
}
