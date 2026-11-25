import { useState } from "react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Input from "@/components/ui/Input";
import { getLeaveRolloverPreview, runLeaveRollover } from "@/api/leave.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useResource } from "@/hooks/useResource";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { deviceToday } from "@/lib/time";
import { tr } from "@/i18n/translate";

export default function LeaveRolloverPanel() {
  const [year, setYear] = useState(Number(deviceToday().slice(0, 4)));
  const [running, setRunning] = useState(false);
  const { ask, dialogProps } = useConfirm();
  const { data, loading, error, reload } = useResource(
    () => getLeaveRolloverPreview(year),
    [year]
  );

  const rows = data?.rows || [];

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{tr("Year-end carry-over")}</h2>
          <p className="mt-1 text-sm text-muted"> {tr("Preview unused days that will move into next year. Only leave types with a carry-over limit are included.")} </p>
        </div>
        <div className="flex items-end gap-2">
          <Input
            label={tr("From year")}
            type="number"
            min={2000}
            max={2100}
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
            className="w-28"
          />
          <Button
            variant="secondary"
            loading={running}
            disabled={loading || rows.length === 0}
            onClick={() =>
              ask({
                title: `Roll over ${data?.totalDays ?? 0} day(s)?`,
                description: `This writes carry-over balances for ${data?.toYear}. It can be run again safely.`,
                confirmLabel: "Run rollover",
                run: async () => {
                  setRunning(true);
                  try {
                    await runLeaveRollover(year);
                    toast.success(tr("Carry-over balances updated"));
                    reload();
                  } finally {
                    setRunning(false);
                  }
                },
              })
            }
          > {tr("Run rollover")} </Button>
        </div>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-danger">{error.message}</p>
      ) : loading ? (
        <p className="mt-4 text-sm text-muted">{tr("Loading preview…")}</p>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted"> {tr("No unused leave is eligible for carry-over from")} {year}.
        </p>
      ) : (
        <div className="mt-4">
          <ul className="space-y-2 sm:hidden">
            {rows.map((row) => (
              <li
                key={`${row.employeeId}-${row.leaveTypeCode}`}
                className="rounded-control border border-line p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate font-medium">{row.employeeName}</p>
                  <p className="shrink-0 text-xs text-muted">
                    {leaveTypeLabel(row.leaveTypeCode, row.leaveTypeName)}
                  </p>
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-muted">{tr("Available")}</dt>
                    <dd className="mt-0.5 tabular-nums">{row.available}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{tr("Carry over")}</dt>
                    <dd className="mt-0.5 font-medium tabular-nums">{row.carryOver}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{tr("Expires")}</dt>
                    <dd className="mt-0.5 text-muted">{row.expiresOn || "No expiry"}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="border-b border-line text-start text-xs text-muted">
                  <th className="py-2 pe-3 font-medium">{tr("Employee")}</th>
                  <th className="py-2 pe-3 font-medium">{tr("Type")}</th>
                  <th className="py-2 pe-3 text-end font-medium">{tr("Available")}</th>
                  <th className="py-2 pe-3 text-end font-medium">{tr("Carry over")}</th>
                  <th className="py-2 text-end font-medium">{tr("Expires")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.employeeId}-${row.leaveTypeCode}`} className="border-b border-line last:border-b-0">
                    <td className="py-2 pe-3">{row.employeeName}</td>
                    <td className="py-2 pe-3">
                      {leaveTypeLabel(row.leaveTypeCode, row.leaveTypeName)}
                    </td>
                    <td className="py-2 pe-3 text-end tabular-nums">{row.available}</td>
                    <td className="py-2 pe-3 text-end font-medium tabular-nums">{row.carryOver}</td>
                    <td className="py-2 text-end text-muted">{row.expiresOn || "No expiry"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted"> {tr("Total:")} {data.totalDays} {tr("day(s) into")} {data.toYear}
          </p>
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </Card>
  );
}
