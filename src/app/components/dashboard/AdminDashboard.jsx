import { lazy, Suspense, useEffect, useState } from "react";
import {
  Banknote,
  CalendarDays,
  Check,
  Receipt,
  SlidersHorizontal,
  Sparkles,
  UserMinus,
  Users,
  Wallet,
} from "lucide-react";
import AttendanceWeekCard from "@/components/dashboard/AttendanceWeekCard";
import ExpiryCard from "@/components/dashboard/ExpiryCard";
import ApprovalsCard from "@/components/dashboard/ApprovalsCard";
import KpiCard from "@/components/dashboard/KpiCard";
import PayrollCard from "@/components/dashboard/PayrollCard";
import RecentEmployeesCard from "@/components/dashboard/RecentEmployeesCard";
import SetupChecklist from "@/components/dashboard/SetupChecklist";
import SiteTodayCard from "@/components/dashboard/SiteTodayCard";
import StatStrip from "@/components/dashboard/StatStrip";
import SummaryCard from "@/components/dashboard/SummaryCard";
import NextMeetingCard from "@/components/meetings/MeetingSpotlight";
import DataTable from "@/components/data/DataTable";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageSection from "@/components/ui/PageSection";
import { useAssistantPanel } from "@/components/ai/AssistantProvider";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import {
  formatCompactMoney,
  formatDate,
  formatDateRange,
  formatMoney,
  formatRatio,
} from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const AdminCharts = lazy(() => import("./AdminCharts"));

const GENDER_LABELS = {
  male: "Male",
  female: "Female",
  other: "Other",
  not_set: "Not set",
};

const sumBy = (rows, pick) =>
  rows.reduce((total, row) => total + (Number(pick(row)) || 0), 0);

const weightedAverage = (rows) => {
  const headcount = sumBy(rows, (row) => row.headcount);
  if (headcount === 0) return 0;
  return sumBy(rows, (row) => row.averageGross * row.headcount) / headcount;
};

const payrollTag = (payroll) => {
  if (!payroll || payroll.status === "missing") {
    return { label: tr("Not started"), tone: "neutral" };
  }
  if (payroll.status === "finalized") {
    return { label: tr("Finalized"), tone: "success" };
  }
  return {
    label: payroll.overdue
      ? tr("Overdue")
      : Number(payroll.dueInDays) === 0
        ? tr("Due today")
        : tr("Due in {days} days", {
            days: Number(payroll.dueInDays) || 0,
          }),
    tone: payroll.overdue ? "danger" : "neutral",
  };
};

export default function AdminDashboard({
  data,
  loading,
  error,
  onRetry,
  filters,
  filterBar,
  meetings,
  meetingsLoading,
  meetingsError,
  onRetryMeetings,
  onAddEmployee,
}) {
  const timeZone = useCompanyTimeZone();
  const { openAssistant } = useAssistantPanel();
  const [chartsReady, setChartsReady] = useState(false);
  const month = filters?.to ? filters.to.slice(0, 7) : "";
  const rangeLabel = filters?.from
    ? formatDateRange(filters.from, filters.to)
    : tr("Selected range");
  const headcountValue = Number(data?.headcount?.count) || 0;

  const byMonth = data?.payrollCost?.byMonth || [];
  const byDepartment = data?.payrollCost?.byDepartment || [];
  const currentMonth = byMonth.find((row) => row.month === month);
  const totalFinalized = sumBy(byMonth, (row) => row.net);

  const headcountRows = data?.headcountByDepartment || [];
  const departmentSalary = data?.averageSalary?.byDepartment || [];
  const designationSalary = data?.averageSalary?.byDesignation || [];
  const genderRows = (data?.gender || []).map((row) => ({
    name: GENDER_LABELS[row.gender] ? tr(GENDER_LABELS[row.gender]) : row.gender,
    value: row.count,
  }));
  const tenure = data?.tenure || {};
  const tenureRows = [
    { bucket: tr("Under 1 year"), count: tenure.underOneYear || 0 },
    { bucket: tr("1 to 3 years"), count: tenure.oneToThreeYears || 0 },
    { bucket: tr("Over 3 years"), count: tenure.overThreeYears || 0 },
  ];

  const salaryColumns = (nameHeader, nameKey) => [
    {
      key: "name",
      header: nameHeader,
      render: (row) => row[nameKey] || tr("Not set"),
    },
    {
      key: "headcount",
      header: "People",
      className: "tabular-nums",
      render: (row) => row.headcount,
    },
    {
      key: "average",
      header: "Average gross",
      className: "text-end tabular-nums",
      render: (row) => formatMoney(row.averageGross),
    },
  ];

  const tag = payrollTag(data?.monthlyPayroll);
  const joinedThisMonth = Number(data?.joinedThisMonth) || 0;
  const pendingLeave = Number(data?.pendingLeaveCount) || 0;
  const isOffDay = data?.todayIsWorking === false;
  const payrollMissing =
    !data?.monthlyPayroll || data.monthlyPayroll.status === "missing";

  // The chart library is the heaviest code on this page, so it stays in its own
  // lazily imported chunk. The mount used to be gated on an IntersectionObserver
  // on the chart section; that gate never fired (hidden tabs, print and captured
  // screenshots never deliver an intersection), which left six empty skeleton
  // boxes and no chart at all. The lazy chunk already keeps the cost off the
  // first paint, so render it as soon as the dashboard has data.
  useEffect(() => {
    if (loading) return;
    setChartsReady(true);
  }, [loading]);

  return (
    <div className="space-y-4">
      <SetupChecklist checklist={data?.setupChecklist} loading={loading} />

      <div className="grid grid-cols-2 gap-2.5 min-[1100px]:grid-cols-4 min-[1100px]:gap-4">
        <KpiCard
          icon={Users}
          label={tr("Employees")}
          value={data?.headcount?.count ?? 0}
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
          icon={Check}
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
          icon={CalendarDays}
          label={tr("On leave")}
          value={data?.onLeaveToday ?? 0}
          tag={
            pendingLeave > 0
              ? `${pendingLeave} ${tr("pending")}`
              : null
          }
          tagTone="warning"
          note={
            pendingLeave > 0 ? tr("requests") : tr("No pending requests")
          }
          loading={loading}
        />
        <KpiCard
          icon={Wallet}
          label={tr("Monthly payroll")}
          value={
            payrollMissing
              ? "-"
              : formatCompactMoney(data?.monthlyPayroll?.net ?? 0)
          }
          tag={tag.label}
          tagTone={tag.tone}
          note={payrollMissing ? tr("No run this month") : undefined}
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

      <div className="grid gap-4 min-[1100px]:grid-cols-[1fr_1.6fr]">
        <div className="grid content-start gap-4">
          <PayrollCard
            payroll={data?.latestPayroll}
            role="admin"
            hasHr={data?.hasHr}
            loading={loading}
            error={error}
            onRetry={onRetry}
          />
          <NextMeetingCard
            summary={meetings}
            loading={meetingsLoading}
            error={meetingsError}
            onRetry={onRetryMeetings}
          />
        </div>
        <RecentEmployeesCard
          employees={data?.recentEmployees || []}
          loading={loading}
          error={error}
          onRetry={onRetry}
          onAddEmployee={onAddEmployee}
        />
      </div>

      <SiteTodayCard rows={data?.siteToday || []} loading={loading} />

      <ExpiryCard expiry={data?.expiry} loading={loading} />

      <section className="space-y-5 pt-5" aria-labelledby="company-analytics">
        <div className="relative rounded-card bg-hero-gradient px-4 py-5 text-on-ink sm:px-6 sm:py-6">
          {/* The glow is clipped to the card, not the card's children: the date
              picker panel opens below its field and must not be cut off. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-card"
          >
            <div className="absolute -end-16 -top-24 h-64 w-64 rounded-full bg-primary/25 blur-[90px]" />
          </div>

          <div className="relative flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
            <div className="max-w-[620px]">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-on-ink/80">
                <Sparkles className="h-3.5 w-3.5 text-on-ink/80" aria-hidden="true" /> {tr("Admin intelligence")} </span>
              <h2
                id="company-analytics"
                className="mt-2.5 font-display text-[25px] font-[650] leading-[1.12] tracking-[-0.025em] text-on-ink sm:text-[30px]"
              > {tr("Company analytics")} </h2>
              <p className="mt-2 max-w-[62ch] text-[14px] leading-6 text-on-ink/70"> {tr("Headcount, payroll and the shape of the company in one view. Every chart follows the controls below.")} </p>
            </div>

            <div className="flex flex-wrap gap-2 xl:max-w-[310px] xl:justify-end">
              <span className="inline-flex min-h-10 items-center gap-2 rounded-pill border border-on-ink/15 bg-on-ink/[0.08] px-3 text-[12.5px] font-semibold text-on-ink/85">
                <CalendarDays className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                {rangeLabel}
              </span>
              <span className="inline-flex min-h-10 items-center gap-2 rounded-pill border border-on-ink/15 bg-on-ink/[0.08] px-3 text-[12.5px] font-semibold text-on-ink/85">
                <Users className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
                {headcountValue} {tr(headcountValue === 1 ? "person" : "people")}
              </span>
            </div>
          </div>

          {filterBar ? (
            <div className="relative mt-5 rounded-[14px] border border-on-ink/10 bg-surface p-1.5 text-text">
              <div className="flex items-center gap-2 px-2.5 pb-1 pt-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" /> {tr("View controls")} </div>
              {filterBar}
            </div>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted"> {tr("At a glance")} </p>
              <h3 className="mt-1 font-display text-[17px] font-[650]"> {tr("Workforce and payroll")} </h3>
            </div>
            <p className="text-[12.5px] text-muted">{tr("Totals for")} {rangeLabel}</p>
          </div>

          <StatStrip
            className="border border-line"
            segments={[
              {
                label: tr("Headcount"),
                icon: Users,
                tone: "blue",
                value: data?.headcount?.count ?? 0,
                hint: data?.headcount?.date ? formatDate(data.headcount.date) : undefined,
                text: loading ? "-" : undefined,
              },
              {
                label: tr("Attrition year to date"),
                icon: UserMinus,
                tone: "rose",
                value: 0,
                text: loading ? "-" : formatRatio(data?.attritionYtd?.rate),
                hint: data?.attritionYtd
                  ? `${data.attritionYtd.exits} ${tr(
                      Number(data.attritionYtd.exits) === 1 ? "exit" : "exits"
                    )}`
                  : undefined,
              },
              {
                label: month
                  ? tr("{month} payroll", { month: monthLabel(month) })
                  : tr("This month's payroll"),
                icon: Wallet,
                tone: "lime",
                value: 0,
                text: loading ? "-" : formatMoney(currentMonth?.net ?? 0),
              },
              {
                label: tr("Finalized payroll"),
                icon: Receipt,
                tone: "violet",
                value: 0,
                text: loading ? "-" : formatMoney(totalFinalized),
              },
              {
                label: tr("Average salary"),
                icon: Banknote,
                tone: "slate",
                value: 0,
                text: loading ? "-" : formatMoney(weightedAverage(departmentSalary)),
              },
            ]}
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted"> {tr("Patterns")} </p>
            <h3 className="mt-1 font-display text-[17px] font-[650]"> {tr("The shape behind the totals")} </h3>
          </div>
          <p className="text-[12.5px] text-muted"> {tr("Every chart follows the controls above.")} </p>
        </div>

        <div>
          {chartsReady ? (
            <Suspense
              fallback={
                <div className="grid gap-4 lg:grid-cols-2" aria-busy="true">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="skeleton h-[300px] rounded-card" />
                  ))}
                </div>
              }
            >
              <AdminCharts
                auditFeed={data?.auditFeed || []}
                loading={loading}
                onRetry={onRetry}
                headcountRows={headcountRows}
                byDepartment={byDepartment}
                byMonth={byMonth}
                genderRows={genderRows}
                tenureRows={tenureRows}
              />
            </Suspense>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2" aria-busy="true">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="skeleton h-[300px] rounded-card" />
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-line-soft pt-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-link"
              aria-hidden="true"
            >
              <Banknote className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </span>
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted"> {tr("Compensation")} </p>
              <h3 className="mt-1 font-display text-[17px] font-[650]"> {tr("Salary detail")} </h3>
            </div>
          </div>
          <p className="text-[12.5px] text-muted"> {tr("Weighted average gross, not payroll totals.")} </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <PageSection title={tr("Average salary by department")} className="min-w-0">
            <DataTable
              columns={salaryColumns("Department", "department")}
              rows={departmentSalary}
              minWidthClass="min-w-[22rem]"
              getRowId={(row) => row.departmentId || row.department}
              loading={loading}
            />
          </PageSection>
          <PageSection title={tr("Average salary by designation")} className="min-w-0">
            <DataTable
              columns={salaryColumns("Designation", "designation")}
              rows={designationSalary}
              minWidthClass="min-w-[22rem]"
              getRowId={(row) => row.designationId || row.designation}
              loading={loading}
            />
          </PageSection>
        </div>

        <SummaryCard filters={filters} />

        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-[15.5px] font-[650]">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" /> {tr("Ask the assistant")} </p>
            <p className="mt-1 text-sm text-muted"> {tr("Turn the numbers on this page into a plain-language answer.")} </p>
          </div>
          <Button variant="secondary" onClick={openAssistant} className="self-start sm:self-auto"> {tr("Open assistant")} </Button>
        </Card>
      </section>
    </div>
  );
}
