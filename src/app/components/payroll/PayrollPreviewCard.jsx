import { useState } from "react";
import { Eye } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import MonthInput from "@/components/ui/MonthInput";
import Select from "@/components/ui/Select";
import { listEmployees } from "@/api/employees.api";
import { previewPayrollPayslip } from "@/api/payroll.api";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatMoney, monthIso } from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

export default function PayrollPreviewCard() {
  const [month, setMonth] = useState(monthIso());
  const [employeeId, setEmployeeId] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const { data } = useResource(() => listEmployees({ page: 1, limit: 100 }), []);
  const employees = data?.employees || [];

  const runPreview = async () => {
    if (!employeeId || busy) return;
    setBusy(true);
    try {
      setPreview(await previewPayrollPayslip(employeeId, month));
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const lines = preview?.payslip?.lines ?? [];
  const deductions = lines.filter((row) => row.section === "deduction");
  const earnings = lines.filter((row) => row.section === "earning");

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">{tr("Preview one employee")}</h2>
          <p className="mt-1 text-sm text-muted"> {tr("Calculates from the current confirmed rules without creating or changing a draft.")} </p>
        </div>
        <Button variant="secondary" onClick={runPreview} loading={busy} disabled={!employeeId}>
          <Eye className="h-4 w-4" aria-hidden="true" /> {tr("Preview")} </Button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <MonthInput
          label={tr("Month")}
          value={month}
          max={monthIso()}
          onChange={(event) => setMonth(event.target.value)}
        />
        <Select
          label={tr("Employee")}
          value={employeeId}
          onChange={(event) => setEmployeeId(event.target.value)}
          placeholder={tr("Choose an employee")}
        >
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.name} ({employee.code})
            </option>
          ))}
        </Select>
      </div>

      {preview ? (
        <div className="mt-5 rounded-control border border-line bg-surface-raised p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-medium">{preview.employee.name}</p>
              <p className="text-xs text-muted">
                {monthLabel(preview.payslip.month)} · {preview.payslip.presetName} {tr("v")} {preview.payslip.ruleVersion} {tr("· pay date")} {preview.payslip.payDate}
              </p>
            </div>
            <p className="text-lg font-semibold tabular-nums"> {tr("Net")} {formatMoney(preview.payslip.netPay)}
            </p>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">{tr("Earnings")}</p>
              {earnings.map((row) => (
                <div key={row.code} className="flex justify-between gap-3 py-1 text-sm">
                  <span>{row.label}</span>
                  <span className="tabular-nums">{formatMoney(row.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-line pt-1 text-sm font-medium">
                <span>{tr("Gross")}</span>
                <span className="tabular-nums">{formatMoney(preview.payslip.gross)}</span>
              </div>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted">{tr("Deductions")}</p>
              {deductions.map((row) => (
                <div key={row.code} className="flex justify-between gap-3 py-1 text-sm">
                  <span>{row.label}</span>
                  <span className="tabular-nums">{formatMoney(row.amount)}</span>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-line pt-1 text-sm font-medium">
                <span>{tr("Net")}</span>
                <span className="tabular-nums">{formatMoney(preview.payslip.netPay)}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
