import { Link } from "react-router-dom";
import { Banknote, Wallet } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { formatMoney } from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="skeleton h-3 w-24 bg-on-ink/20" />
      <div className="skeleton h-9 w-44 bg-on-ink/20" />
      <div className="skeleton h-2 w-full bg-on-ink/20" />
      <div className="grid grid-cols-2 gap-2.5">
        <div className="skeleton h-14 bg-on-ink/15" />
        <div className="skeleton h-14 bg-on-ink/15" />
      </div>
    </div>
  );
}

export default function PayrollCard({
  payroll,
  role = "hr",
  hasHr = true,
  loading = false,
  error = "",
  onRetry,
}) {
  const missing = !payroll || payroll.status === "missing";
  const processed = Number(payroll?.processed) || 0;
  const active = Number(payroll?.activeEmployees) || 0;
  const percent = active > 0 ? Math.min(100, Math.max(0, (processed / active) * 100)) : 0;
  const adminWaitingForHr = role === "admin" && !hasHr;
  const missingTitle = adminWaitingForHr
    ? "No HR account yet"
    : role === "admin"
      ? "Payroll is with HR"
      : "No payroll run yet";
  const missingDescription = adminWaitingForHr
    ? "Create an HR account so the team can prepare payroll."
    : role === "admin"
      ? `Waiting for HR to create the ${monthLabel(payroll?.month || new Date().toISOString().slice(0, 7))} draft.`
      : "Create a run when the month is ready. Real totals will appear here.";

  return (
    <Card className="relative overflow-hidden border-0 bg-pay-gradient p-[22px] text-on-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-[60px] -top-[70px] h-[220px] w-[220px] rounded-full bg-pay-glow"
      />

      <div className="relative z-[1]">
        {loading ? <Skeleton /> : null}

        {!loading && error ? (
          <div role="alert">
            <p className="text-[15px] font-semibold">{tr("Payroll is unavailable")}</p>
            <p className="mt-1 text-[14px] text-on-ink/70">{error}</p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 h-8 rounded-control border border-on-ink/20 bg-on-ink/10 px-3 text-[13px] font-semibold text-on-ink"
              > {tr("Try again")} </button>
            ) : null}
          </div>
        ) : null}

        {!loading && !error && missing ? (
          <EmptyState
            icon={Wallet}
            title={missingTitle}
            description={missingDescription}
            action={
              <Button
                as={Link}
                to={adminWaitingForHr ? "/admin/users" : "/payroll"}
                data-theme-allow-white=""
                className="border-transparent bg-on-ink text-side hover:bg-hero-button-hover"
              >
                {adminWaitingForHr ? "Create HR login" : "Open payroll"}
              </Button>
            }
            className="px-0 py-4 text-on-ink [&_h2]:text-on-ink [&_p]:text-on-ink/70"
          />
        ) : null}

        {!loading && !error && !missing ? (
          <>
            <p className="text-[14px] text-on-ink/70">
              {monthLabel(payroll.month)} {tr("payroll")} </p>
            <p
              data-money
              className="mt-1 font-display text-[34px] font-[650] leading-tight tracking-[-0.03em]"
            >
              {formatMoney(payroll.net)}
            </p>

            <div
              className="mt-3.5 h-2 overflow-hidden rounded-pill bg-on-ink/[0.18]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={active}
              aria-valuenow={processed}
              aria-label={tr("Payslips processed")}
            >
              <div
                data-theme-allow-white=""
                className="h-full rounded-pill bg-on-ink"
                style={{ width: `${percent}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-[12px] border border-on-ink/20 bg-on-ink/[0.12] px-[13px] py-[11px] backdrop-blur-[10px]">
                <p className="text-[16px] font-semibold tabular-nums">
                  {processed} {tr("of")} {active}
                </p>
                <p className="text-[14px] text-on-ink/70">{tr("Payslips processed")}</p>
              </div>
              <div className="rounded-[12px] border border-on-ink/20 bg-on-ink/[0.12] px-[13px] py-[11px] backdrop-blur-[10px]">
                <p data-money className="text-[16px] font-semibold tabular-nums">
                  {formatMoney(payroll.tax)}
                </p>
                <p className="text-[14px] text-on-ink/70">{tr("Tax withheld")}</p>
              </div>
            </div>

            <Button
              as={Link}
              to="/payroll"
              data-theme-allow-white=""
              className="mt-[18px] border-transparent bg-on-ink text-side hover:bg-hero-button-hover"
            >
              <Banknote className="h-4 w-4" aria-hidden="true" /> {tr("Open payroll")} </Button>
          </>
        ) : null}
      </div>
    </Card>
  );
}
