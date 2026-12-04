import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import AttendanceReviewModal from "@/components/attendance/AttendanceReviewModal";
import SampleDownloads from "@/demo/components/SampleDownloads.jsx";
import CorrectionDecisionModal from "@/components/attendance/CorrectionDecisionModal";
import DataTable from "@/components/data/DataTable";
import FilterBar from "@/components/data/FilterBar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DateInput from "@/components/ui/DateInput";
import PageHeader from "@/components/ui/PageHeader";
import PageSection from "@/components/ui/PageSection";
import StatusBadge, { StatusPill } from "@/components/ui/StatusBadge";
import Tabs from "@/components/ui/Tabs";
import { getBoard, listCorrections } from "@/api/attendance.api";
import { downloadAttendanceCsv } from "@/demo/demoExports.api.js";
import { listDepartments, listSites } from "@/api/organization.api";
import { useAuth } from "@/hooks/useAuth";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useHrEmployeeIds } from "@/hooks/useHrEmployeeIds";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import { describeFaceMatch } from "@/lib/faceMatch";
import { formatClock, formatHours } from "@/lib/time";
import { formatRatio, todayIso } from "@/lib/format";
import { demoTodayIso } from "@/demo/clock.js";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const PAGE_SIZES = [10, 25, 50, 100];

const lastDayOf = (iso) => {
  const [year, month] = iso.split("-").map(Number);
  return `${iso.slice(0, 7)}-${new Date(year, month, 0).getDate()}`;
};

const CORRECTION_PAGE_SIZE = 10;
const TABS_PREFIX = "attendance-board";

const TABS = [
  { id: "board", label: "Board" },
  { id: "corrections", label: "Corrections" },
];

const STATUS_FILTERS = [
  { value: "present", label: "Present" },
  { value: "late", label: "Late" },
  { value: "half_day", label: "Half day" },
  { value: "absent", label: "Absent" },
  { value: "missing_checkout", label: "Missing check-out" },
  { value: "on_leave", label: "On leave" },
  { value: "off", label: "Off" },
];

const readPageSize = () => {
  try {
    const stored = Number(sessionStorage.getItem("attendance:pageSize"));
    return PAGE_SIZES.includes(stored) ? stored : 10;
  } catch {
    return 10;
  }
};

const requestedTimes = (correction) =>
  [
    correction.requestedCheckIn
      ? `${tr("Check in")} ${correction.requestedCheckIn}`
      : null,
    correction.requestedCheckOut
      ? `${tr("Check out")} ${correction.requestedCheckOut}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ") || "-";

export default function AttendanceBoard() {
  useDocumentTitle("Attendance");

  const { user, employee } = useAuth();
  const timeZone = useCompanyTimeZone();
  const { employeeIds: hrEmployeeIds, loading: hrLoading } = useHrEmployeeIds();

  const [tab, setTab] = useState("board");
  const [date, setDate] = useState(demoTodayIso());
  const [departmentId, setDepartmentId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(readPageSize);
  const [summary, setSummary] = useState(null);
  const [correctionPage, setCorrectionPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);

  const { data: org } = useResource(
    () => Promise.all([listDepartments(), listSites()]),
    []
  );
  const departments = org?.[0]?.departments || [];
  const sites = org?.[1]?.sites || [];

  const board = useResource(
    () =>
      tab === "board"
        ? getBoard({
            date,
            departmentId: departmentId || undefined,
            siteId: siteId || undefined,
            search: search || undefined,
            status: status || undefined,
            page,
            limit: pageSize,
          })
        : Promise.resolve(null),
    [tab, date, departmentId, siteId, search, status, page, pageSize]
  );

  // Keep the previous summary visible while the next page loads. It comes from
  // the server over all department/search matches, never from the page rows.
  useEffect(() => {
    if (board.data?.summary) setSummary(board.data.summary);
  }, [board.data]);

  const corrections = useResource(
    () => listCorrections({ status: "pending", page: correctionPage, limit: CORRECTION_PAGE_SIZE }),
    [correctionPage]
  );

  const daySummary = board.data?.summary || summary;
  const pagination = board.data?.pagination;
  const firstRow = pagination?.total
    ? (pagination.page - 1) * pagination.limit + 1
    : 0;
  const lastRow = pagination
    ? Math.min(pagination.page * pagination.limit, pagination.total)
    : 0;

  const chooseStatus = (next) => {
    setStatus(next);
    setPage(1);
  };

  const choosePageSize = (next) => {
    setPageSize(next);
    setPage(1);
    try {
      sessionStorage.setItem("attendance:pageSize", String(next));
    } catch {
      // The selector still works without persistence.
    }
  };

  const canDecide = (correction) => {
    if (user?.role === "hr") return correction.employeeId !== employee?.id;
    if (user?.role === "admin") return hrEmployeeIds.has(correction.employeeId);
    return false;
  };

  const denyReason = (correction) => {
    if (user?.role === "hr") return tr("Your own correction requests are decided by the Admin.");
    if (user?.role === "admin" && !hrEmployeeIds.has(correction.employeeId)) {
      return tr("An admin decides correction requests from HR employees only.");
    }
    return "";
  };

  const boardColumns = [
    {
      key: "name",
      header: "Employee",
      priority: 1,
      render: (row) => (
        <div className="min-w-0">
          <Link
            to={`/employees/${row.employeeId}`}
            className="inline-flex min-h-11 items-center font-medium hover:underline lg:min-h-0"
          >
            {row.name}
          </Link>
          <p className="mt-0.5 text-xs tabular-nums text-muted">
            {row.code}
          </p>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      priority: 2,
      className: "text-muted",
      render: (row) => row.department || "-",
    },
    {
      key: "site",
      header: "Site",
      priority: 2,
      className: "text-muted",
      render: (row) => row.siteName || tr("No site"),
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      render: (row) => <StatusBadge kind="attendance" status={row.status} />,
    },
    {
      key: "review",
      header: "Camera review",
      priority: 2,
      render: (row) =>
        row.source !== "camera" ? (
          <span className="text-muted">-</span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill status={row.reviewStatus} />
            {row.reviewStatus === "pending" && row.recordId ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setReviewModal({ row, decision: "accept" })
                  }
                > {tr("Accept")} </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-danger hover:text-danger"
                  onClick={() =>
                    setReviewModal({ row, decision: "reject" })
                  }
                > {tr("Reject")} </Button>
              </>
            ) : null}
          </div>
        ),
    },
    {
      key: "checkIn",
      header: "Check in",
      priority: 1,
      className: "whitespace-nowrap tabular-nums",
      render: (row) => formatClock(row.checkIn, timeZone),
    },
    {
      key: "checkOut",
      header: "Check out",
      priority: 2,
      className: "whitespace-nowrap tabular-nums",
      render: (row) => formatClock(row.checkOut, timeZone),
    },
    {
      key: "source",
      header: "Source",
      priority: 3,
      className: "whitespace-nowrap",
      render: (row) =>
        row.source ? (
          <StatusBadge kind="source" status={row.source} />
        ) : (
          <span className="text-muted">-</span>
        ),
    },
    {
      key: "faceMatch",
      header: "Face match",
      priority: 3,
      className: "whitespace-nowrap",
      render: (row) => {
        const text = describeFaceMatch(row.faceMatch);
        return text ? (
          <span className="text-sm">{text}</span>
        ) : (
          <span className="text-muted">-</span>
        );
      },
    },
    {
      key: "shift",
      header: "Shift",
      priority: 2,
      className: "whitespace-nowrap",
      render: (row) =>
        row.shiftName ? (
          <span className="text-sm">
            {row.shiftName === "Company default" ? tr("Company default") : row.shiftName}
            {row.expectedStart ? (
              <span className="block text-xs tabular-nums text-muted">
                {row.expectedStart}–{row.expectedEnd}
                {row.crossesMidnight ? " (+1)" : ""}
              </span>
            ) : null}
          </span>
        ) : (
          <span className="text-muted">-</span>
        ),
    },
    {
      key: "hours",
      header: "Hours",
      priority: 1,
      className: "whitespace-nowrap tabular-nums",
      render: (row) => formatHours(row.workedMinutes),
    },
    {
      key: "overtime",
      header: "Overtime hours",
      priority: 3,
      className: "whitespace-nowrap tabular-nums",
      render: (row) =>
        row.displayOvertimeMinutes > 0 ? (
          <span className="text-sm">{formatHours(row.displayOvertimeMinutes)}</span>
        ) : (
          <span className="text-muted">-</span>
        ),
    },
  ];

  const correctionColumns = [
    {
      key: "employee",
      header: "Employee",
      priority: 1,
      render: (correction) => (
        <div className="min-w-0">
          <p className="font-medium">{correction.employeeName || "-"}</p>
          <p className="mt-0.5 text-xs tabular-nums text-muted">
            {correction.employeeCode}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      priority: 1,
      className: "whitespace-nowrap",
      render: (correction) => formatDate(correction.date),
    },
    {
      key: "requested",
      header: "Requested",
      priority: 2,
      className: "whitespace-nowrap tabular-nums",
      render: requestedTimes,
    },
    {
      key: "reason",
      header: "Reason",
      priority: 3,
      className: "text-muted",
      render: (correction) => correction.reason,
    },
    {
      key: "actions",
      header: "Decision",
      render: (correction) =>
        hrLoading ? null : canDecide(correction) ? (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setModal({ correction, decision: "approve" })}
            > {tr("Approve")} </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-danger hover:text-danger"
              onClick={() => setModal({ correction, decision: "reject" })}
            > {tr("Reject")} </Button>
          </div>
        ) : (
          <p className="max-w-[14rem] text-xs text-muted">
            {denyReason(correction)}
          </p>
        ),
    },
  ];

  const summaryCards = [
    { key: "", label: "All", value: daySummary?.total || 0 },
    { key: "present", label: "Present", value: daySummary?.present || 0 },
    { key: "late", label: "Late", value: daySummary?.late || 0 },
    { key: "half_day", label: "Half day", value: daySummary?.half_day || 0 },
    { key: "absent", label: "Absent", value: daySummary?.absent || 0 },
    { key: "on_leave", label: "On leave", value: daySummary?.on_leave || 0 },
    {
      key: "missing_checkout",
      label: "Missing check-out",
      value: daySummary?.missing_checkout || 0,
    },
    { key: "off", label: "Off", value: daySummary?.off || 0 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Attendance")}
        description={tr("The daily board and the correction requests waiting for a decision.")}
      />

      <SampleDownloads
        downloads={[
          {
            label: tr("Attendance CSV (this month)"),
            load: () => downloadAttendanceCsv(`${date.slice(0, 7)}-01`, lastDayOf(date)),
          },
        ]}
      />

      <Tabs
        tabs={TABS}
        value={tab}
        onChange={setTab}
        idPrefix={TABS_PREFIX}
        label={tr("Attendance sections")}
      />

      {tab === "board" ? (
        <div className="space-y-5">
          <FilterBar
            search={{
              value: search,
              onChange: (value) => {
                setSearch(value);
                setPage(1);
              },
              placeholder: "Search by name, code or email",
              label: "Search employees",
            }}
            filters={[
              {
                key: "department",
                label: "Department",
                allLabel: "All departments",
                value: departmentId,
                onChange: (value) => {
                  setDepartmentId(value);
                  setPage(1);
                },
                options: departments.map((department) => ({
                  value: department.id,
                  label: department.name,
                })),
              },
              {
                key: "site",
                label: "Site",
                allLabel: "All sites",
                value: siteId,
                onChange: (value) => {
                  setSiteId(value);
                  setPage(1);
                },
                options: sites.map((site) => ({
                  value: site.id,
                  label: site.name,
                })),
              },
              {
                key: "status",
                label: "Status",
                allLabel: "All statuses",
                value: status,
                onChange: chooseStatus,
                options: STATUS_FILTERS,
              },
            ]}
            onClear={() => {
              setSearch("");
              setDepartmentId("");
              setSiteId("");
              setStatus("");
              setPage(1);
            }}
            actions={
              <div className="w-36 sm:w-44">
                <DateInput
                  label={tr("Date")}
                  className="h-11"
                  value={date}
                  max={demoTodayIso()}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setPage(1);
                  }}
                />
              </div>
            }
          />

          <div>
            <p className="mb-2 text-sm text-muted"> {tr("Counts cover every employee matching the date, department, site and search filters. The table below also applies the selected status.")} </p>
            <div className={cn(
              "grid grid-cols-4 gap-2 transition-opacity sm:gap-3 lg:grid-cols-8",
              board.loading && "opacity-60"
            )}>
            {summaryCards.map((card) => (
              <button
                key={card.key || "all"}
                type="button"
                aria-pressed={status === card.key}
                onClick={() => chooseStatus(card.key)}
                className={cn(
                  "rounded-card p-2.5 text-start sm:p-4",
                  status === card.key
                    ? "bg-brand-gradient text-on-primary"
                    : "bg-primary-soft text-text"
                )}
              >
                <p className={cn(
                  "text-[12px] font-medium leading-tight sm:text-[13px]",
                  status === card.key ? "text-on-primary/90" : "text-muted"
                )}>
                  {tr(card.label)}
                </p>
                <p className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">
                  {card.value}
                </p>
              </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <p className="min-h-10 w-full sm:min-h-0 sm:w-auto">
              {formatDate(board.data?.date || date)} {tr("· showing")}{" "}
              <bdi dir="ltr">{firstRow}–{lastRow}</bdi> {tr("of")}{" "}
              <bdi dir="ltr">{pagination?.total ?? 0}</bdi>{" "}
              {tr("employees")}
              {daySummary
                ? ` · ${tr("attendance rate")} `
                : ""}
              {daySummary ? <bdi dir="ltr">{formatRatio(daySummary.attendanceRate)}</bdi> : null}
            </p>
            <label className="ms-auto flex items-center gap-2">
              <span>{tr("Rows")}</span>
              <select
                value={pageSize}
                onChange={(event) => choosePageSize(Number(event.target.value))}
                className="h-11 rounded-control border border-line-strong bg-surface px-2 text-[16px] text-text"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <DataTable
            columns={boardColumns}
            rows={board.data?.rows || []}
            getRowId={(row) => row.employeeId}
            loading={board.loading}
            error={board.error}
            errorTitle={tr("The board did not load")}
            onRetry={board.reload}
            empty={{
              title: tr("Nobody matches these filters"),
              description: tr("Try another date, department or status."),
            }}
            pagination={
              pagination
                ? {
                    page: pagination.page,
                    pages: pagination.pages,
                    total: pagination.total,
                    onChange: setPage,
                    itemLabel: "employees",
                    itemLabelSingular: "employee",
                    disabled: board.loading,
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <PageSection
          title={tr("Pending correction requests")}
          description={tr("Approving rewrites the day with the requested times.")}
        >
          <DataTable
            columns={correctionColumns}
            rows={corrections.data?.corrections || []}
            loading={corrections.loading}
            error={corrections.error}
            errorTitle={tr("Correction requests did not load")}
            onRetry={corrections.reload}
            empty={{
              title: tr("No pending correction requests"),
              description: tr("Requests from employees appear here until a decision."),
            }}
            pagination={
              corrections.data?.pagination
                ? {
                    page: corrections.data.pagination.page,
                    pages: corrections.data.pagination.pages,
                    total: corrections.data.pagination.total,
                    onChange: setCorrectionPage,
                    itemLabel: "requests",
                    itemLabelSingular: "request",
                    disabled: corrections.loading,
                  }
                : undefined
            }
          />
        </PageSection>
      )}

      {reviewModal ? (
        <AttendanceReviewModal
          key={`${reviewModal.row.recordId}-${reviewModal.decision}`}
          open
          row={reviewModal.row}
          decision={reviewModal.decision}
          onClose={() => setReviewModal(null)}
          onReviewed={() => {
            setReviewModal(null);
            toast.success(
              reviewModal.decision === "accept"
                ? tr("Check-in accepted")
                : tr("Check-in rejected")
            );
            board.reload();
          }}
        />
      ) : null}

      {modal ? (
        <CorrectionDecisionModal
          key={`${modal.correction.id}-${modal.decision}`}
          open
          correction={modal.correction}
          decision={modal.decision}
          onClose={() => setModal(null)}
          onDecided={() => {
            setModal(null);
            toast.success(
              modal.decision === "approve"
                ? tr("Correction approved")
                : tr("Correction rejected")
            );
            corrections.reload();
            board.reload();
          }}
        />
      ) : null}
    </div>
  );
}
