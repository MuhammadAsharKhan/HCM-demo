import { useState } from "react";
import toast from "react-hot-toast";
import AttendanceCalendar, {
  describeDay,
  isCorrectable,
} from "@/components/attendance/AttendanceCalendar";
import AttendanceSummary from "@/components/attendance/AttendanceSummary";
import CheckInPanel from "@/components/attendance/CheckInPanel";
import MyShiftCard from "@/components/roster/MyShiftCard";
import CorrectionRequestModal from "@/components/attendance/CorrectionRequestModal";
import DataTable from "@/components/data/DataTable";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ErrorState from "@/components/ui/ErrorState";
import MonthInput from "@/components/ui/MonthInput";
import PageHeader from "@/components/ui/PageHeader";
import PageSection from "@/components/ui/PageSection";
import Sheet from "@/components/ui/Sheet";
import StatusBadge from "@/components/ui/StatusBadge";
import { getMyMonth, listCorrections } from "@/api/attendance.api";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import { deviceMonth, formatClock, formatHours, monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const CORRECTION_PAGE_SIZE = 5;

const timesOf = (correction) =>
  [
    correction.requestedCheckIn ? `in ${correction.requestedCheckIn}` : null,
    correction.requestedCheckOut ? `out ${correction.requestedCheckOut}` : null,
  ]
    .filter(Boolean)
    .join(", ") || "-";

export default function MyAttendance() {
  useDocumentTitle("My attendance");

  const timeZone = useCompanyTimeZone();
  const [month, setMonth] = useState(deviceMonth());
  const [refreshKey, setRefreshKey] = useState(0);
  const [correctionPage, setCorrectionPage] = useState(1);
  const [selectedDay, setSelectedDay] = useState(null);
  const [correctionDay, setCorrectionDay] = useState(null);

  const refresh = () => setRefreshKey((current) => current + 1);

  const { data, loading, error, reload } = useResource(
    () => getMyMonth(month),
    [month, refreshKey]
  );

  const corrections = useResource(
    () => listCorrections({ page: correctionPage, limit: CORRECTION_PAGE_SIZE }),
    [correctionPage, refreshKey]
  );

  const columns = [
    {
      key: "date",
      header: "Date",
      className: "whitespace-nowrap",
      render: (correction) => formatDate(correction.date),
    },
    {
      key: "requested",
      header: "Requested",
      className: "whitespace-nowrap tabular-nums",
      render: timesOf,
    },
    {
      key: "reason",
      header: "Reason",
      className: "text-muted",
      render: (correction) => correction.reason,
    },
    {
      key: "status",
      header: "Status",
      render: (correction) => (
        <StatusBadge kind="correction" status={correction.status} />
      ),
    },
    {
      key: "decision",
      header: "Decision comment",
      className: "text-muted",
      render: (correction) => correction.decisionComment || "-",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("My attendance")}
        description={tr("Check in, check out and review the month.")}
        actions={
          <div className="w-full sm:w-48">
            <MonthInput
              label={tr("Month")}
              value={month}
              max={deviceMonth()}
              onChange={(event) => setMonth(event.target.value)}
            />
          </div>
        }
      />

      <CheckInPanel onChecked={refresh} />

      <MyShiftCard />

      {/* Tapping a day opens its details; the correction form is a second step. */}
      {selectedDay ? (
        <Sheet
          open
          onClose={() => setSelectedDay(null)}
          title={formatDate(selectedDay.date)}
          footer={
            isCorrectable(selectedDay) ? (
              <Button
                className="w-full"
                onClick={() => {
                  setCorrectionDay(selectedDay);
                  setSelectedDay(null);
                }}
              > {tr("Request a correction")} </Button>
            ) : undefined
          }
        >
          <dl className="divide-y divide-line-soft">
            {[
              { label: "Status", value: <StatusBadge kind="attendance" status={selectedDay.status} /> },
              { label: "Checked in", value: formatClock(selectedDay.record?.checkIn, timeZone) },
              { label: "Checked out", value: formatClock(selectedDay.record?.checkOut, timeZone) },
              {
                label: "Scheduled shift",
                value: selectedDay.shiftName
                  ? `${selectedDay.shiftName === "Company default" ? tr("Company default") : selectedDay.shiftName} ${selectedDay.expectedStart ?? ""}–${selectedDay.expectedEnd ?? ""}${selectedDay.crossesMidnight ? " (+1)" : ""}`
                  : "-",
              },
              { label: "Hours", value: formatHours(selectedDay.record?.workedMinutes) },
              {
                label: "Overtime hours",
                value: formatHours(selectedDay.displayOvertimeMinutes),
              },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-[13px] text-muted">{row.label}</dt>
                <dd className="text-sm font-medium tabular-nums">{row.value}</dd>
              </div>
            ))}
          </dl>
          {selectedDay.record?.source === "camera" ? (
            <p className="mt-3 text-[13px] text-muted">{describeDay(selectedDay, timeZone)}</p>
          ) : null}
        </Sheet>
      ) : null}

      {error ? (
        <ErrorState
          title={tr("This month did not load")}
          message={error}
          onRetry={reload}
        />
      ) : (
        <>
          <AttendanceSummary summary={data?.summary} />

          <div>
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <h2 className="font-display text-base font-bold tracking-tight">
                {monthLabel(data?.month || month)}
              </h2>
              <p className="text-[13px] text-muted"> {tr("Tap a day for its details or to request a correction.")} </p>
            </div>

            <div>
              {loading ? (
                <div className="grid grid-cols-7 gap-1" aria-busy="true">
                  {Array.from({ length: 35 }).map((_, index) => (
                    <div key={index} className="skeleton h-12 sm:h-14" />
                  ))}
                  <span className="sr-only" role="status"> {tr("Loading the calendar")} </span>
                </div>
              ) : (
                <AttendanceCalendar
                  month={data?.month || month}
                  days={data?.days || []}
                  timeZone={timeZone}
                  onDayClick={setSelectedDay}
                />
              )}
            </div>
          </div>
        </>
      )}

      <PageSection
        title={tr("My correction requests")}
        description={tr("HR decides these. An approved correction rewrites the day.")}
      >
        <DataTable
          columns={columns}
          rows={corrections.data?.corrections || []}
          loading={corrections.loading}
          error={corrections.error}
          errorTitle="Correction requests did not load"
          onRetry={corrections.reload}
          empty={{
            title: "No correction requests",
            description: "Pick a day in the calendar to send the first one.",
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

      {correctionDay ? (
        <CorrectionRequestModal
          key={correctionDay.date}
          open
          day={correctionDay}
          onClose={() => setCorrectionDay(null)}
          onRequested={() => {
            setCorrectionDay(null);
            toast.success(tr("Correction requested"));
            refresh();
          }}
        />
      ) : null}
    </div>
  );
}
