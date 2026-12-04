import { Link } from "react-router-dom";
import { CalendarClock } from "lucide-react";
import Card from "@/components/ui/Card";
import { tr } from "@/i18n/translate";

// Two numbers only: what has already lapsed and what lapses inside the next
// 30 days. Everything else lives on the Expiring soon page.
export default function ExpiryCard({ expiry, loading }) {
  const expired = Number(expiry?.expired) || 0;
  const soon = Number(expiry?.expiringSoon) || 0;
  const clean = !loading && expired === 0 && soon === 0;

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{tr("Expiry watch")}</h2>
          <p className="mt-1 text-[13.5px] text-muted">
            {tr("Documents, contracts and probation end dates that need attention.")}
          </p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-link">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      {loading ? (
        <div className="mt-4 grid grid-cols-2 gap-3" aria-busy="true">
          <div className="skeleton h-14 rounded-card" />
          <div className="skeleton h-14 rounded-card" />
        </div>
      ) : (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-card bg-danger-soft px-3 py-2">
            <dt className="text-[12px] font-semibold text-danger">{tr("Expired")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{expired}</dd>
          </div>
          <div className="rounded-card bg-warning-soft px-3 py-2">
            <dt className="text-[12px] font-semibold text-warning">{tr("Next 30 days")}</dt>
            <dd className="text-xl font-semibold tabular-nums">{soon}</dd>
          </div>
        </dl>
      )}

      <Link
        to="/expiring"
        className="mt-4 inline-flex min-h-11 items-center text-[13.5px] font-semibold text-link no-underline hover:underline lg:min-h-0"
      >
        {clean ? tr("Open expiring soon") : tr("Review expiring items")}
      </Link>
    </Card>
  );
}
