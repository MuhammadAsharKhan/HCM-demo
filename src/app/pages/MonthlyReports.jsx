import { useState } from "react";
import { Link } from "react-router-dom";
import { Download, Printer } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import MonthInput from "@/components/ui/MonthInput";
import PageHeader from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import Tabs from "@/components/ui/Tabs";
import { reportColumns, reportRowId } from "@/components/reports/reportColumns";
import {
  exportAttendanceReport,
  exportPayrollReport,
  exportSiteAttendanceReport,
  getAttendanceReport,
  getPayrollReport,
  getSiteAttendanceReport,
} from "@/api/monthlyReports.api";
import { listDepartments, listSites } from "@/api/organization.api";
import { listShifts } from "@/api/roster.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { saveBlob } from "@/lib/download";
import { getErrorMessage } from "@/lib/errors";
import { formatMoney, monthIso } from "@/lib/format";
import { formatHours, monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const TABS = [
  { id: "attendance", label: "Attendance by employee" },
  { id: "sites", label: "Attendance by site" },
  { id: "payroll", label: "Payroll summary" },
];

const LOADERS = {
  attendance: getAttendanceReport,
  sites: getSiteAttendanceReport,
  payroll: getPayrollReport,
};

const EXPORTERS = {
  attendance: exportAttendanceReport,
  sites: exportSiteAttendanceReport,
  payroll: exportPayrollReport,
};

const ATTENDANCE_TOTALS = [
  ["Present", "present"],
  ["Late", "late"],
  ["Half days", "halfDay"],
  ["Absent", "absent"],
  ["Missing checkout", "missingCheckout"],
  ["On leave", "onLeave"],
  ["Days off", "off"],
];

const payrollBanner = (report) => {
  if (report.status === "draft") {
    return {
      title: tr("Draft, not final"),
      body: tr(
        "This month is still a draft. The numbers can change until an Admin finalizes payroll."
      ),
      tone: "border-warning/40 bg-warning-soft",
    };
  }
  if (report.status === "missing") {
    return {
      title: tr("No payroll run for this month"),
      body: tr("Create the payroll draft on the Payroll page first."),
      tone: "border-line bg-hover",
    };
  }
  return null;
};

export default function MonthlyReports() {
  useDocumentTitle("Monthly reports");

  const [month, setMonth] = useState(monthIso());
  const [report, setReport] = useState("attendance");
  const [siteId, setSiteId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [exporting, setExporting] = useState(false);

  const query = {
    month,
    siteId: siteId || undefined,
    departmentId: departmentId || undefined,
    shiftId: shiftId || undefined,
  };

  const { data: org } = useResource(
    () => Promise.all([listSites(), listDepartments(), listShifts()]),
    []
  );
  const sites = org?.[0]?.sites || [];
  const departments = org?.[1]?.departments || [];
  const shifts = org?.[2]?.shifts || [];

  const { data, loading, error, reload } = useResource(
    () => LOADERS[report](report === "payroll" ? { month } : query),
    [report, month, siteId, departmentId, shiftId]
  );

  const rows = data?.rows || [];
  const columns = reportColumns(report, data);
  const filtersUsed = report !== "payroll";
  const banner = report === "payroll" && data ? payrollBanner(data) : null;

  const totals = data?.totals ?? {};

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);

    try {
      const file = await EXPORTERS[report](report === "payroll" ? { month } : query);
      saveBlob(file.blob, file.filename);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setExporting(false);
    }
  };

  const printParams = new URLSearchParams({ report, month });
  if (report !== "payroll") {
    if (siteId) printParams.set("siteId", siteId);
    if (departmentId) printParams.set("departmentId", departmentId);
    if (shiftId) printParams.set("shiftId", shiftId);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Monthly reports")}
        description={tr(
          "One month of attendance or payroll, ready to print or save as PDF."
        )}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleExport}
              loading={exporting}
              disabled={rows.length === 0}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {tr("Export CSV")}
            </Button>
            <Button
              as={Link}
              to={`/monthly-reports/print?${printParams.toString()}`}
              disabled={rows.length === 0}
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              {tr("Print / Save as PDF")}
            </Button>
          </>
        }
      />

      <Card className="space-y-4 p-4 sm:p-5">
        <Tabs
          tabs={TABS}
          value={report}
          onChange={setReport}
          idPrefix="monthly-reports"
          label={tr("Report")}
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MonthInput
            label={tr("Month")}
            value={month}
            max={monthIso()}
            onChange={(event) => setMonth(event.target.value)}
          />

          {filtersUsed && sites.length ? (
            <Select
              label={tr("Site")}
              value={siteId}
              onChange={(event) => setSiteId(event.target.value)}
            >
              <option value="">{tr("All sites")}</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </Select>
          ) : null}

          {filtersUsed ? (
            <Select
              label={tr("Department")}
              value={departmentId}
              onChange={(event) => setDepartmentId(event.target.value)}
            >
              <option value="">{tr("All departments")}</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          ) : null}

          {filtersUsed && shifts.length ? (
            <Select
              label={tr("Shift")}
              value={shiftId}
              onChange={(event) => setShiftId(event.target.value)}
            >
              <option value="">{tr("All shifts")}</option>
              {shifts.map((shift) => (
                <option key={shift.id} value={shift.id}>
                  {shift.name}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
      </Card>

      {banner ? (
        <Card className={`p-4 ${banner.tone}`}>
          <p className="font-display text-sm font-semibold text-text">
            {banner.title}
          </p>
          <p className="mt-1 text-sm text-text-2">{banner.body}</p>
        </Card>
      ) : null}

      {rows.length > 0 ? (
        <Card className="p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted">{tr("Month")}</p>
              <p className="font-display text-sm font-semibold text-text">
                {monthLabel(month)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">
                {report === "sites" ? tr("Sites") : tr("Employees")}
              </p>
              <p className="font-display text-sm font-semibold text-text">
                {report === "sites" ? totals.sites : totals.employees}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted">
                {report === "payroll" ? tr("Net pay") : tr("Total hours")}
              </p>
              <p className="font-display text-sm font-semibold text-text">
                {report === "payroll"
                  ? formatMoney(totals.net, { currency: data?.currency })
                  : formatHours(totals.workedMinutes)}
              </p>
            </div>
            {report === "payroll" ? (
              <div>
                <p className="text-xs text-muted">{tr("Status")}</p>
                <p className="font-display text-sm font-semibold text-text">
                  {tr(data?.status === "finalized" ? "Finalized" : "Draft")}
                </p>
              </div>
            ) : null}
          </div>

          {report !== "payroll" ? (
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line-soft pt-3 sm:grid-cols-4 lg:grid-cols-7">
              {ATTENDANCE_TOTALS.map(([label, key]) => (
                <div key={key} className="flex items-baseline justify-between gap-2">
                  <dt className="text-xs text-muted">{tr(label)}</dt>
                  <dd className="text-sm font-semibold tabular-nums text-text">
                    {totals[key] ?? 0}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </Card>
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        getRowId={reportRowId}
        loading={loading}
        error={error}
        errorTitle={tr("The report did not load")}
        onRetry={reload}
        minWidthClass={report === "sites" ? "min-w-[46rem]" : "min-w-[52rem]"}
        empty={{
          title: tr("Nothing to report for this month"),
          description: tr(
            "Pick another month or clear the filters. Attendance appears once employees have records."
          ),
        }}
      />
    </div>
  );
}
