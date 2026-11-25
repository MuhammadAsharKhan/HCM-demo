import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import {
  BarChartBox,
  LineChartBox,
  PieChartBox,
} from "@/components/charts/ChartBoxes";
import DataTable from "@/components/data/DataTable";
import Card from "@/components/ui/Card";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import {
  formatAuditAction,
  formatCompactMoney,
  formatDateTimeIn,
  formatMoney,
} from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

// The chart library is the heaviest dependency on the dashboard. Keeping this
// grid in its own chunk lets the KPI cards paint first and the charts arrive
// after.
export default function AdminCharts({
  auditFeed = [],
  loading,
  onRetry,
  headcountRows = [],
  byDepartment = [],
  byMonth = [],
  genderRows = [],
  tenureRows = [],
}) {
  const timeZone = useCompanyTimeZone();

  const auditColumns = [
    {
      key: "actor",
      header: "Who",
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium">{row.actorName || "-"}</p>
          <p className="mt-0.5 text-xs text-muted">{row.actorRole || ""}</p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      render: (row) => (
        <span className="text-xs text-text-2">
          {formatAuditAction(row.action)}
        </span>
      ),
    },
    {
      key: "when",
      header: "When",
      className: "whitespace-nowrap text-muted",
      render: (row) => formatDateTimeIn(row.createdAt, timeZone),
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <BarChartBox
        title={tr("Headcount by department")}
        description={tr("Active people by department.")}
        icon={Users}
        accent="bg-primary-soft text-link"
        data={headcountRows}
        xKey="department"
        series={[{ key: "count", label: "People" }]}
        valueFormatter={(value) => `${value}`}
        emptyMessage={tr("No departments have active people in this range.")}
        summary={`Headcount by department. ${headcountRows
          .map((row) => `${row.department} ${row.count}`)
          .join(", ")}.`}
      />
      <BarChartBox
        title={tr("Payroll cost by department")}
        description={tr("Finalized net pay by department.")}
        icon={Wallet}
        accent="bg-success-soft text-success"
        data={byDepartment}
        xKey="department"
        series={[{ key: "net", label: "Net pay" }]}
        valueFormatter={(value) => formatMoney(value)}
        tickFormatter={(value) => formatCompactMoney(value)}
        emptyMessage={tr("Finalize a payroll run to see department costs.")}
        summary={`Finalized net pay by department. ${byDepartment
          .map((row) => `${row.department} ${formatMoney(row.net)}`)
          .join(", ")}.`}
      />
      <LineChartBox
        title={tr("Payroll cost by month")}
        description={tr("Finalized net pay over time.")}
        icon={Banknote}
        accent="bg-violet-soft text-violet"
        data={byMonth}
        xKey="month"
        series={[{ key: "net", label: "Net pay" }]}
        valueFormatter={(value) => formatMoney(value)}
        tickFormatter={(value) => formatCompactMoney(value)}
        labelFormatter={(value) => monthLabel(value)}
        emptyMessage={tr("Finalize a payroll run to see this line.")}
        summary={`Finalized net pay by month. ${byMonth
          .map((row) => `${monthLabel(row.month)} ${formatMoney(row.net)}`)
          .join(", ")}.`}
      />
      <PieChartBox
        title={tr("Gender split")}
        description={tr("Recorded gender across the team.")}
        icon={Users}
        accent="bg-warning-soft text-warning"
        data={genderRows}
        emptyMessage={tr("No employees in this range.")}
      />
      <BarChartBox
        title={tr("Tenure")}
        description={tr("How long the team has been with the company.")}
        icon={CalendarDays}
        accent="bg-neutral-soft text-neutral"
        data={tenureRows}
        xKey="bucket"
        series={[{ key: "count", label: "People" }]}
        emptyMessage={tr("No employees in this range.")}
      />
      <Card className="flex min-w-0 flex-col overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line-soft px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-neutral-soft text-neutral"
              aria-hidden="true"
            >
              <Receipt className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight"> {tr("Audit feed")} </h2>
              <p className="mt-1 text-sm text-muted"> {tr("The last ten changes anyone made.")} </p>
            </div>
          </div>
          <Link
            to="/admin/audit"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-[13px] font-semibold text-link no-underline hover:text-primary-hover"
          > {tr("Open log")} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="min-w-0 p-2 sm:p-3">
          <DataTable
            columns={auditColumns}
            rows={auditFeed}
            minWidthClass="min-w-[24rem]"
            getRowId={(row) => row.id || row._id}
            loading={loading}
            error=""
            onRetry={onRetry}
            errorTitle={tr("The audit feed did not load")}
            empty={{
              title: "Nothing recorded yet",
              description:
                "Actions show up here as soon as the team starts working.",
            }}
          />
        </div>
      </Card>
    </div>
  );
}
