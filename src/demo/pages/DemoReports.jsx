import { useState } from "react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import DemoTable from "@/demo/components/DemoTable.jsx";
import { demoTodayIso } from "@/demo/clock.js";
import { getMonthlyReports, getRoster } from "@/demo/opsApi.js";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatMoney, formatRatio } from "@/lib/format";
import { tr } from "@/i18n/translate";

const fieldClass =
  "h-11 w-full rounded-control border border-line bg-surface px-3 text-[14px] text-text sm:h-10 sm:w-auto";

const Stat = ({ label, value }) => (
  <Card className="p-3.5 print:border-0 print:p-0">
    <p className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted">
      {tr(label)}
    </p>
    <p className="mt-1 font-display text-[20px] font-semibold text-text">
      {value}
    </p>
  </Card>
);

export default function DemoReports() {
  useDocumentTitle("Monthly reports");
  const [month, setMonth] = useState(() => demoTodayIso().slice(0, 7));
  const [siteId, setSiteId] = useState("");
  const [shiftId, setShiftId] = useState("");

  const options = useResource(() => getRoster({}), []);
  const reports = useResource(
    () =>
      getMonthlyReports({
        month,
        siteId: siteId || undefined,
        shiftId: shiftId || undefined,
      }),
    [month, siteId, shiftId]
  );

  const data = reports.data;
  const rows = data?.rows ?? [];

  const columns = [
    { key: "siteName", label: "Site" },
    { key: "employees", label: "Employees" },
    { key: "lateDays", label: "Late days" },
    { key: "absentDays", label: "Absent days" },
    { key: "onLeaveDays", label: "On leave days" },
    { key: "overtimeHours", label: "Overtime hours" },
    {
      key: "attendanceRate",
      label: "Attendance rate",
      render: (row) => formatRatio(row.attendanceRate),
    },
    {
      key: "payrollCost",
      label: "Payroll cost",
      render: (row) => formatMoney(row.payrollCost, { currency: data?.currency }),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="hidden print:block">
        <h1 className="font-display text-[20px] font-semibold text-text">
          {tr("Monthly reports")} · {month}
        </h1>
      </div>

      <PageHeader
        title={tr("Monthly reports")}
        description={tr(
          "Attendance, leave, overtime and payroll cost for one month."
        )}
        actions={
          <Button
            variant="secondary"
            onClick={() => window.print()}
            className="print:hidden"
          >
            {tr("Print")}
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2 print:hidden">
        <input
          type="month"
          aria-label={tr("Month")}
          className={fieldClass}
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
        <select
          aria-label={tr("Site")}
          className={fieldClass}
          value={siteId}
          onChange={(event) => setSiteId(event.target.value)}
        >
          <option value="">{tr("All sites")}</option>
          {(options.data?.sites ?? []).map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
        <select
          aria-label={tr("Shift")}
          className={fieldClass}
          value={shiftId}
          onChange={(event) => setShiftId(event.target.value)}
        >
          <option value="">{tr("All shifts")}</option>
          {(options.data?.shifts ?? []).map((shift) => (
            <option key={shift.id} value={shift.id}>
              {tr(shift.name)}
            </option>
          ))}
        </select>
      </div>

      {reports.loading ? (
        <p className="text-[13.5px] text-muted">…</p>
      ) : null}
      {reports.error ? (
        <p className="rounded-card border border-line bg-surface p-4 text-[13.5px] text-muted">
          {reports.error}
        </p>
      ) : null}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label="Employees" value={data.totals.employees} />
            <Stat label="Late days" value={data.totals.lateDays} />
            <Stat label="Absent days" value={data.totals.absentDays} />
            <Stat label="Overtime hours" value={data.totals.overtimeHours} />
          </div>

          <Card className="p-4 print:border-0 print:p-0">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-text">
                {tr("Monthly reports")} · {data.month}
              </h2>
              <p className="text-[12.5px] text-muted">
                {tr("Payroll cost")}{" "}
                {formatMoney(data.totals.payrollCost, {
                  currency: data.currency,
                })}
              </p>
            </div>
            <DemoTable
              columns={columns}
              rows={rows}
              getKey={(row) => row.id}
              empty="No sample data in this profile"
            />
          </Card>
        </>
      ) : null}
    </div>
  );
}
