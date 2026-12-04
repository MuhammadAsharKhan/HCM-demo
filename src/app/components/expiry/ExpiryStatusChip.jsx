import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const TONES = {
  expired: "bg-danger-soft text-danger",
  expiring: "bg-warning-soft text-warning",
  valid: "bg-success-soft text-success",
};

export const statusLabel = (item) => {
  if (item.status === "expired") return tr("Expired");
  if (item.daysLeft === 0) return tr("Expires today");
  if (item.status === "expiring") {
    return tr("Expiring in {days} days", { days: item.daysLeft });
  }
  return tr("Valid");
};

export default function ExpiryStatusChip({ item, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-pill px-2 py-0.5 text-[12px] font-semibold",
        TONES[item.status] ?? TONES.valid,
        className
      )}
    >
      {statusLabel(item)}
    </span>
  );
}
