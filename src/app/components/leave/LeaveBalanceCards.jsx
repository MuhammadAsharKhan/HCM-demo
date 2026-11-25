import Card from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { tr } from "@/i18n/translate";

const tail = (value) => (value === null || value === undefined ? "-" : value);

function BalanceCard({ balance }) {
  const unlimited = balance.quota === null;

  return (
    <Card className="w-[150px] shrink-0 p-4 sm:w-auto">
      <p className="text-sm font-medium">{leaveTypeLabel(balance)}</p>
      <p className="mt-2 text-[22px] font-semibold tabular-nums tracking-tight sm:text-2xl">
        {unlimited ? tr("Unlimited") : tail(balance.remaining)}
      </p>
      <p className="text-xs text-muted">
        {unlimited ? tr("No yearly limit") : tr("days left")}
      </p>
      <dl className="mt-3 space-y-1 border-t border-line pt-3 text-xs text-muted">
        <div className="flex justify-between gap-2">
          <dt>{tr("Quota")}</dt>
          <dd className="tabular-nums">{unlimited ? "-" : balance.quota}</dd>
        </div>
        {balance.carriedOver > 0 ? (
          <div className="flex justify-between gap-2">
            <dt>{tr("Carry-over")}</dt>
            <dd className="tabular-nums">+{balance.carriedOver}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-2">
          <dt>{tr("Approved")}</dt>
          <dd className="tabular-nums">{balance.used}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>{tr("Pending")}</dt>
          <dd className="tabular-nums">{balance.pending}</dd>
        </div>
      </dl>
    </Card>
  );
}

export default function LeaveBalanceCards({
  balances = [],
  loading = false,
  className,
}) {
  const shell = cn(
    "scroll-row -mx-4 gap-3 px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-4",
    className
  );

  // The same number of cards while loading, so nothing jumps when the
  // balances arrive.
  if (loading) {
    return (
      <div
        className={shell}
        aria-busy="true"
        aria-label={tr("Leave balances")}
        role="region"
        tabIndex={0}
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="skeleton h-[168px] w-[150px] shrink-0 rounded-card sm:w-auto"
          />
        ))}
        <span className="sr-only" role="status"> {tr("Loading balances")} </span>
      </div>
    );
  }

  if (balances.length === 0) return null;

  return (
    <div className={shell} aria-label={tr("Leave balances")} role="region" tabIndex={0}>
      {balances.map((balance) => (
        <BalanceCard key={balance.code} balance={balance} />
      ))}
    </div>
  );
}
