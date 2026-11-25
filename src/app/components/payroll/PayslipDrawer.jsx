import { useState } from "react";
import { Download } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import {
  createPayslipDownloadLink,
  downloadPayslipPdf,
} from "@/api/payslips.api";
import { downloadFile } from "@/lib/download";
import { getErrorMessage } from "@/lib/errors";
import { formatMoney } from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const percentOf = (part, whole) =>
  whole ? `${Math.round(((part / whole) * 100 + Number.EPSILON) * 10) / 10}%` : "-";

function LineRow({ label, value, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className={strong ? "text-sm font-medium" : "text-sm text-muted"}>
        {label}
      </span>
      <span className={`tabular-nums ${strong ? "text-sm font-medium" : "text-sm"}`}>
        {value}
      </span>
    </div>
  );
}

export function PayslipPdfButton({ payslipId, month, className }) {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    if (busy) return;
    setBusy(true);

    try {
      await downloadFile({
        loadBlob: () => downloadPayslipPdf(payslipId, month),
        createLink: () => createPayslipDownloadLink(payslipId),
        filename: `payslip-${month || payslipId}.pdf`,
      });
      toast.success(tr("Payslip downloaded"));
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      variant="secondary"
      size="sm"
      className={className}
      loading={busy}
      onClick={download}
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      PDF
    </Button>
  );
}

export default function PayslipDrawer({ payslip, open, onClose }) {
  if (!payslip) return null;

  const snapshot = payslip.snapshot ?? {};
  const month = payslip.month;
  const lines = payslip.lines ?? [];
  const hasLines = lines.length > 0;
  const earnings = lines.filter((row) => row.section === "earning");
  const deductions = lines.filter((row) => row.section === "deduction");
  const employer = lines.filter((row) => row.section === "employer");
  const ytd = payslip.ytd ?? {};
  const totalDeductions =
    Number(payslip.deductions ?? 0) + Number(payslip.tax ?? 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      variant="drawer"
      title={snapshot.employeeName || "Payslip"}
      description={`${snapshot.employeeCode || ""} ${snapshot.department ? `- ${snapshot.department}` : ""} ${month ? `- ${monthLabel(month)}` : ""}`.trim()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}> {tr("Close")} </Button>
          <PayslipPdfButton payslipId={payslip.id} month={month} />
        </>
      }
    >
      <div className="space-y-6">
        <section className="rounded-control border border-line bg-primary-soft p-4">
          <p className="text-xs font-medium text-muted">{tr("Net pay")}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatMoney(payslip.netPay)}
          </p>
          <p className="mt-1 text-xs text-muted">
            {snapshot.designation ? `${snapshot.designation}. ` : ""} {tr("Pay date")} {payslip.payDate || "-"}. {payslip.presetName || "Custom rules"}
            {payslip.ruleVersion ? ` v${payslip.ruleVersion}` : ""}.
          </p>
        </section>

        <section>
          <h3 className="text-sm font-medium">{tr("Days")}</h3>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
            <LineRow label={tr("Working days")} value={payslip.workingDays} />
            <LineRow label={tr("Eligible days")} value={payslip.eligibleDays} />
            <LineRow label={tr("Absent")} value={payslip.absentDays} />
            <LineRow label={tr("Unpaid leave")} value={payslip.unpaidDays} />
            <LineRow label={tr("Half days")} value={payslip.halfDays} />
          </div>
        </section>

        <section>
          <h3 className="text-sm font-medium">{tr("Earnings")}</h3>
          <div className="mt-2 divide-y divide-line">
            {hasLines ? (
              earnings.map((row) => (
                <LineRow
                  key={`${row.code}-${row.label}`}
                  label={row.label || row.code}
                  value={formatMoney(row.amount)}
                />
              ))
            ) : (
              <>
                <LineRow label={tr("Basic")} value={formatMoney(payslip.basic)} />
                <LineRow
                  label={`House rent (${percentOf(payslip.hra, payslip.basic)})`}
                  value={formatMoney(payslip.hra)}
                />
                <LineRow
                  label={`Medical (${percentOf(payslip.medical, payslip.basic)})`}
                  value={formatMoney(payslip.medical)}
                />
              </>
            )}
            <LineRow label={tr("Gross")} value={formatMoney(payslip.gross)} strong />
            <LineRow label={tr("Earned gross")} value={formatMoney(payslip.earnedGross)} strong />
          </div>
        </section>

        <section>
          <h3 className="text-sm font-medium">{tr("Deductions")}</h3>
          <div className="mt-2 divide-y divide-line">
            {hasLines ? (
              deductions.map((row) => (
                <LineRow
                  key={`${row.code}-${row.label}`}
                  label={row.label || row.code}
                  value={formatMoney(row.amount)}
                />
              ))
            ) : (
              <>
                <LineRow label={tr("Absent days")} value={formatMoney(payslip.absentDeduction)} />
                <LineRow label={tr("Unpaid leave")} value={formatMoney(payslip.unpaidDeduction)} />
                <LineRow label={tr("Half days")} value={formatMoney(payslip.halfDayDeduction)} />
              </>
            )}
            <LineRow label={tr("Total deductions")} value={formatMoney(totalDeductions)} strong />
          </div>
        </section>

        {employer.length > 0 ? (
          <section>
            <h3 className="text-sm font-medium">{tr("Employer contributions")}</h3>
            <div className="mt-2 divide-y divide-line">
              {employer.map((row) => (
                <LineRow
                  key={`${row.code}-${row.label}`}
                  label={row.label || row.code}
                  value={formatMoney(row.amount)}
                />
              ))}
              <LineRow
                label={tr("Total employer contributions")}
                value={formatMoney(payslip.employerContributions)}
                strong
              />
            </div>
          </section>
        ) : null}

        <section>
          <h3 className="text-sm font-medium">{tr("How this was calculated")}</h3>
          <ul className="mt-2 space-y-1.5 text-sm text-muted">
            <li> {tr("Gross is the sum of the configured earning lines. Earned gross prorates by the selected")} {payslip.prorationRule || "working days"} {tr("rule.")} </li>
            <li> {tr("Per day = gross / working days =")} {formatMoney(payslip.perDay)} {tr("for")}{" "}
              {payslip.workingDays} {tr("working days")} </li>
            <li> {tr("Attendance deduction = per day x (absent + unpaid + half of the half days) =")}{" "}
              {formatMoney(payslip.attendanceDeduction)}
            </li>
            <li> {tr("Deductions and tax are the configured deduction lines and tables; net pay = earned gross - deductions =")} {formatMoney(payslip.netPay)}
            </li>
          </ul>
        </section>

        <section>
          <h3 className="text-sm font-medium">{tr("Year to date")}</h3>
          <div className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1">
            <LineRow label={tr("Gross")} value={formatMoney(ytd.gross)} />
            <LineRow label={tr("Deductions")} value={formatMoney(ytd.deductions)} />
            <LineRow label={tr("Tax")} value={formatMoney(ytd.tax)} />
            <LineRow label={tr("Net")} value={formatMoney(ytd.net)} strong />
          </div>
        </section>
      </div>
    </Modal>
  );
}
