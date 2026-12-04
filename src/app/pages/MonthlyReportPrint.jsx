import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import Logo from "@/components/brand/Logo";
import { reportColumns, reportRowId } from "@/components/reports/reportColumns";
import Button from "@/components/ui/Button";
import PageLoading from "@/components/ui/PageLoading";
import { Table, TableCell, TableRow } from "@/components/ui/Table";
import {
  getAttendanceReport,
  getPayrollReport,
  getSiteAttendanceReport,
} from "@/api/monthlyReports.api";
import { listDepartments, listSites } from "@/api/organization.api";
import { listShifts } from "@/api/roster.api";
import { useCompany } from "@/hooks/useCompany";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDateTimeIn, formatMoney, monthIso } from "@/lib/format";
import { formatHours, monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const LOADERS = {
  attendance: getAttendanceReport,
  sites: getSiteAttendanceReport,
  payroll: getPayrollReport,
};

const TITLES = {
  attendance: "Attendance summary by employee",
  sites: "Attendance summary by site",
  payroll: "Payroll summary",
};

export default function MonthlyReportPrint() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const company = useCompany();

  const kind = LOADERS[params.get("report")] ? params.get("report") : "attendance";
  const month = params.get("month") || monthIso();
  const siteId = params.get("siteId") || "";
  const departmentId = params.get("departmentId") || "";
  const shiftId = params.get("shiftId") || "";

  useDocumentTitle("Monthly report");

  const query = {
    month,
    siteId: siteId || undefined,
    departmentId: departmentId || undefined,
    shiftId: shiftId || undefined,
  };

  const { data, loading, error, reload } = useResource(
    () => LOADERS[kind](kind === "payroll" ? { month } : query),
    [kind, month, siteId, departmentId, shiftId]
  );

  const { data: org } = useResource(
    () =>
      kind === "payroll"
        ? Promise.resolve([])
        : Promise.all([listSites(), listDepartments(), listShifts()]),
    [kind]
  );

  const rows = data?.rows ?? [];
  const totals = data?.totals ?? {};
  const columns = reportColumns(kind, data);

  const filterNames = [
    siteId && org?.[0]?.sites.find((site) => site.id === siteId)?.name,
    departmentId &&
      org?.[1]?.departments.find((item) => item.id === departmentId)?.name,
    shiftId && org?.[2]?.shifts.find((item) => item.id === shiftId)?.name,
  ].filter(Boolean);

  const countTotals = [
    totals.present ?? 0,
    totals.late ?? 0,
    totals.halfDay ?? 0,
    totals.absent ?? 0,
    totals.missingCheckout ?? 0,
    totals.onLeave ?? 0,
    totals.off ?? 0,
    formatHours(totals.workedMinutes),
  ];

  const totalCells =
    kind === "payroll"
      ? [
          tr("Total"),
          "",
          ...["gross", "deductions", "tax", "net"].map((field) =>
            formatMoney(totals[field], { currency: data?.currency })
          ),
        ]
      : [
          tr("Total"),
          kind === "sites" ? (totals.employees ?? 0) : "",
          ...countTotals,
        ];

  return (
    <div className="min-h-dvh bg-mist print:bg-white">
      <div className="print:hidden mx-auto flex w-full max-w-[1000px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Button variant="secondary" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          {tr("Back to reports")}
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          {tr("Print / Save as PDF")}
        </Button>
      </div>

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <PageLoading />
        </div>
      ) : error ? (
        <div className="mx-auto w-full max-w-[1000px] px-4 py-6 sm:px-6">
          <p className="text-sm font-medium">{tr("The report did not load")}</p>
          <p className="mt-1 text-sm text-muted">{error.message}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>
            {tr("Try again")}
          </Button>
        </div>
      ) : (
        <div className="report-print mx-auto w-full max-w-[1000px] bg-white px-4 py-6 text-black sm:px-8 print:max-w-none print:p-0">
          <header className="flex items-start justify-between gap-4 border-b-2 border-black pb-3">
            <div className="flex items-center gap-3">
              <Logo variant="mark" size={40} decorative />
              <div>
                <p className="font-display text-base font-bold">
                  {company?.name || ""}
                </p>
                <p className="text-[11px] text-neutral-600">
                  {tr("People Workspace")}
                </p>
              </div>
            </div>
            <div className="text-end text-[11px] leading-5 text-neutral-700">
              <p className="text-sm font-semibold text-black">
                {tr(TITLES[kind])}
              </p>
              <p>{monthLabel(month)}</p>
              <p>
                {tr("Generated on {date}", {
                  date: formatDateTimeIn(data?.generatedAt, data?.timezone),
                })}
              </p>
            </div>
          </header>

          {filterNames.length ? (
            <p className="mt-2 text-[11px] text-neutral-700">
              {filterNames.join(" · ")}
            </p>
          ) : null}

          {kind === "payroll" && data?.status === "draft" ? (
            <p className="mt-3 border border-black px-2 py-1 text-[11px] font-semibold">
              {tr("Draft, not final. This month has not been finalized.")}
            </p>
          ) : null}

          <Table
            columns={columns.map((column) => tr(column.header))}
            className="report-table mt-4 border-black"
            minWidthClass="min-w-0"
          >
            {rows.map((row) => (
              <TableRow key={reportRowId(row)}>
                {columns.map((column) => (
                  <TableCell key={column.key} className="text-black">
                    {column.render(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {rows.length ? (
              <TableRow className="border-t-2 border-black font-semibold">
                {totalCells.map((value, index) => (
                  <TableCell key={index} className="text-black">
                    {value ?? 0}
                  </TableCell>
                ))}
              </TableRow>
            ) : null}
          </Table>

          {rows.length === 0 ? (
            <p className="mt-4 text-sm">{tr("Nothing to report for this month")}</p>
          ) : null}

          <footer className="print-footer mt-6 border-t border-neutral-400 pt-2 text-[10px] text-neutral-600">
            {tr("Generated by People Workspace")}
          </footer>
        </div>
      )}
    </div>
  );
}
