import { Inbox } from "lucide-react";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

export default function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  ...props
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-5 py-16 text-center",
        className
      )}
      {...props}
    >
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-[16px] bg-primary/[0.12] text-primary">
        <Icon className="h-[26px] w-[26px]" strokeWidth={1.7} aria-hidden="true" />
      </span>

      <h2 className="font-display text-[18px] font-[650] text-text">{tr(title)}</h2>
      {description ? (
        <p className="mt-1.5 max-w-[38ch] text-sm text-muted">{tr(description)}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
