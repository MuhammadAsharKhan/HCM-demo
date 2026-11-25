import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export default function BarsLoader({ size = 36, className, label, ...props }) {
  return (
    <span
      role={label ? "status" : undefined}
      className={cn("inline-flex shrink-0 items-center justify-center text-primary", className)}
      style={{ width: size, height: size }}
      {...props}
    >
      <LoaderCircle
        className="animate-spin"
        style={{ width: size, height: size }}
        strokeWidth={1.7}
        aria-hidden="true"
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </span>
  );
}
