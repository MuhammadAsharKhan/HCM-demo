import { Link } from "react-router-dom";
import { CalendarCheck, Clock, UserCheck, Users } from "lucide-react";
import { BarChartBox, LineChartBox } from "@/components/charts/ChartBoxes";
import AttendanceWeekCard from "@/components/dashboard/AttendanceWeekCard";
import ApprovalsCard from "@/components/dashboard/ApprovalsCard";
import ExpiryCard from "@/components/dashboard/ExpiryCard";
import KpiCard from "@/components/dashboard/KpiCard";
import RecentEmployeesCard from "@/components/dashboard/RecentEmployeesCard";
import SiteTodayCard from "@/components/dashboard/SiteTodayCard";
import DataTable from "@/components/data/DataTable";
import Card from "@/components/ui/Card";
import PageSection from "@/components/ui/PageSection";
import { formatDate, formatRatio } from "@/lib/format";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { tr } from "@/i18n/translate";

const percentTick = (value) => `${Math.round(Number(value) || 0)}%`;

export default function HrDashboard({
  data,
  loading,
  error,
  onRetry,
  filterBar,
  onAddEmployee,
}) {
  const pending = data?.pendingApprovals || { leave: 0, corrections: 0 };
  const pendingTotal = (pending.leave || 0) + (pending.corrections || 0);
  const joinedThisMonth = Number(data?.joinedThisMonth) || 0;
  const isOffDay = data?.todayIsWorking === false;

  const trendRows = (data?.attendanceTrend || []).map((row) => ({
    ...row,
    percent: Math.round((Number(row.rate) || 0) * 1000) / 10,
  }));

  const absenteeismRows = (data?.absenteeismByDepartment || []).map((row) => ({
    ...row,
    percent: Math.round((Number(row.absenteeism) || 0) * 1000) / 10,
  }));

  const leaveRows = data?.leaveByType || [];
  const lateRows = data?.topLateComers || [];
  const utilizationRows = (data?.leaveUtilization || []).filter(
    (row) => row.headcount > 0
  );

  const lateColumns = [
    {
      key: "employee",
      header: "Employee",
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium">{row.name}</p>
          <p className="mt-0.5 text-xs tabular-nums text-muted">
            {row.code} {row.department ? `- ${row.department}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "lateDays",
      header: "Late days",
      className: "text-end tabular-nums",
      render: (row) => row.lateDays,
    },
  ];

  const utilizationColumns = [
    {
      key: "type",
      header: "Leave type",
      render: (row) => leaveTypeLabel(row.typeCode, row.typeName),
    },
    { key: "department", header: "Department", render: (row) => row.department },
    {
      key: "days",
      header: "Days taken",
      className: "tabular-nums",
      render: (row) => row.days,
    },
    {
      key: "utilization",
      header: "Utilization",
      className: "text-end tabular-nums",
      render: (row) =>
        row.utilization === null
          ? tr("No quota")
          : formatRatio(row.utilization / 100),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 min-[1100px]:grid-cols-4 min-[1100px]:gap-4">
        <KpiCard
          icon={Users}
          label={tr("Employees")}
          value={data?.headcount ?? 0}
          tag={joinedThisMonth > 0 ? `+${joinedThisMonth}` : null}
          tagTone="success"
          note={
            joinedThisMonth > 0
              ? tr("this month")
              : tr("No new hires this month")
          }
          loading={loading}
        />
        <KpiCard
          icon={UserCheck}
          label={tr("Present today")}
          value={data?.presentToday ?? 0}
          tag={
            isOffDay
              ? tr(data?.todayOffLabel || "Off day")
              : `${data?.presentPercent ?? 0}%`
          }
          tagTone={isOffDay ? "neutral" : "success"}
          note={isOffDay ? tr("No working day") : tr("of the team")}
          loading={loading}
        />
        <KpiCard
          icon={CalendarCheck}
          label={tr("Pending approvals")}
          value={pendingTotal}
          tag={
            pendingTotal > 0
              ? `${pending.leave || 0} ${tr("leave")}`
              : null
          }
          tagTone="warning"
          note={
            pendingTotal > 0
              ? `${pending.corrections || 0} ${tr("corrections")}`
              : tr("Nothing waiting")
          }
          loading={loading}
        />
        <KpiCard
          icon={Clock}
          label={tr("Late today")}
          value={data?.lateToday ?? 0}
          tag={
            isOffDay
              ? tr("Off day")
              : data?.lateToday
                ? tr("Follow up")
                : tr("On time")
          }
          tagTone={
            isOffDay ? "neutral" : data?.lateToday ? "warning" : "success"
          }
          note={isOffDay ? tr("No check-ins expected") : tr("check-ins")}
          loading={loading}
        />
      </div>

      <div className="grid gap-4 min-[1100px]:grid-cols-[1.6fr_1fr]">
        <AttendanceWeekCard
          days={data?.attendanceWeek || []}
          loading={loading}
          error={error}
          onRetry={onRetry}
        />
        <ApprovalsCard
          requests={data?.pendingLeave || []}
          total={data?.pendingLeaveCount || 0}
          loading={loading}
          onDecided={onRetry}
        />
      </div>

      <RecentEmployeesCard
        employees={data?.recentEmployees || []}
        loading={loading}
        error={error}
        onRetry={onRetry}
        onAddEmployee={onAddEmployee}
      />

      <SiteTodayCard rows={data?.siteToday || []} loading={loading} />

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-medium">{tr("Onboarding in progress")}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {data?.onboardingInProgress ?? 0}
          </p>
        </div>
        <Link
          to="/employees?onboarding=incomplete"
          className="inline-flex min-h-11 items-center text-[13.5px] font-semibold text-link no-underline hover:underline"
        >
          {tr("Review onboarding")}
        </Link>
      </Card>

      <ExpiryCard expiry={data?.expiry} loading={loading} />

      <section className="space-y-4 pt-4" aria-labelledby="team-analytics">
        <div>
          <h2
            id="team-analytics"
            className="font-display text-[18px] font-[650] tracking-[-0.02em]"
          > {tr("Team analytics")} </h2>
          <p className="mt-0.5 text-[13.5px] text-muted"> {tr("Attendance, absence and the approvals that need a closer look.")} </p>
        </div>

        {filterBar}

        <div className="grid gap-4 lg:grid-cols-2">
          <LineChartBox
            title={tr("Attendance trend")}
            description={tr("Share of expected days that were worked.")}
            data={trendRows}
            xKey="date"
            series={[{ key: "percent", label: "Attendance" }]}
            valueFormatter={percentTick}
            labelFormatter={(value) => formatDate(value)}
            emptyMessage={tr("No working days in this range yet.")}
            summary={`Attendance trend. ${trendRows
              .map((row) => `${formatDate(row.date)} ${percentTick(row.percent)}`)
              .join(", ")}.`}
          />
          <BarChartBox
            title={tr("Absenteeism by department")}
            data={absenteeismRows}
            xKey="department"
            series={[{ key: "percent", label: "Absent days" }]}
            valueFormatter={percentTick}
            emptyMessage={tr("No expected days in this range.")}
          />
          <BarChartBox
            title={tr("Leave by type")}
            description={tr("Approved days that start inside the range.")}
            data={leaveRows}
            xKey="name"
            series={[{ key: "days", label: "Days" }]}
            emptyMessage={tr("No leave starts in this range.")}
          />
          <PageSection title={tr("Top late-comers")} className="min-w-0">
            <DataTable
              columns={lateColumns}
              rows={lateRows}
              minWidthClass="min-w-[24rem]"
              getRowId={(row) => row.employeeId}
              loading={loading}
              error={error}
              onRetry={onRetry}
              errorTitle={tr("The late-comers list did not load")}
              empty={{
                title: tr("Nobody was late"),
                description: tr("No late check-ins in this range."),
              }}
            />
          </PageSection>
        </div>

        <PageSection
          title={tr("Leave utilization")}
          description={tr("Approved days against the yearly quota per department.")}
          className="min-w-0"
          actions={
            <Link
              to="/leave/requests"
              className="inline-flex min-h-11 items-center text-[13.5px] font-semibold text-link no-underline hover:underline"
            > {tr("Open leave inbox")} </Link>
          }
        >
          <DataTable
            columns={utilizationColumns}
            rows={utilizationRows}
            minWidthClass="min-w-[24rem]"
            getRowId={(row) => `${row.typeCode}-${row.departmentId || "none"}`}
            loading={loading}
            empty={{
              title: tr("Nothing to show"),
              description: tr("Create departments and leave types to see utilization."),
            }}
          />
        </PageSection>
      </section>
    </div>
  );
}
