import { Link } from "react-router-dom";
import {
  Building2,
  CalendarCheck,
  CalendarDays,
  Clock,
  Database,
  Flag,
  Sparkles,
  Users,
} from "lucide-react";
import Card from "@/components/ui/Card";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusBadge";
import { useResource } from "@/hooks/useResource";
import { getPlatformOverview } from "@/api/platform.api";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const ROLE_ROWS = [
  ["admin", "Admins"],
  ["hr", "HR"],
  ["employee", "Employees"],
];

const HEALTH_TONE = {
  healthy: "success",
  degraded: "warning",
  not_configured: "neutral",
  off: "neutral",
};

const HEALTH_LABEL = {
  healthy: tr("Healthy"),
  degraded: tr("Degraded"),
  not_configured: tr("Not set up"),
  off: tr("Off"),
};

const ALERT_REASON = {
  invalid: "rejected its key",
  cooling_down: "is cooling down after failed calls",
  rate_limited: "is rate limited",
  unreachable: "cannot be reached",
  error: "returned an error",
};

const percent = (value) => `${value}%`;

export default function PlatformOverview() {
  const { data, loading, error, reload } = useResource(
    getPlatformOverview,
    []
  );

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-9 w-52" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="skeleton h-28" />
          ))}
        </div>
        <div className="skeleton h-56" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title={tr("Overview did not load")}
        message={error}
        onRetry={reload}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Overview")}
        description={tr("Company-wide totals only. No names, salaries, payslips, leave reasons or attendance rows.")}
      />

      {data.ai.alert ? (
        <Card className="border-warning/40 bg-warning-soft p-4">
          <p className="text-sm font-semibold text-warning"> {tr("AI provider needs attention")} </p>
          <p className="mt-1 text-sm text-warning">
            {data.ai.alert.provider}{" "}
            {ALERT_REASON[data.ai.alert.status] ?? "is not healthy"}
            {data.ai.alert.errorCode
              ? ` (${data.ai.alert.errorCode})`
              : ""} {tr(". Open AI settings to review the key or switch the provider.")} </p>
        </Card>
      ) : null}

      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-primary-soft text-link">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-lg font-semibold">
              {data.company.name || "No company name"}
            </p>
            <p className="text-sm text-muted">
              {data.company.setupComplete
                ? tr("Setup complete")
                : tr("Setup is not complete")}
            </p>
          </div>
        </div>
        <StatusPill
          tone={data.company.setupComplete ? "success" : "warning"}
        >
          {data.company.setupComplete ? tr("Live") : tr("Needs setup")}
        </StatusPill>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label={tr("Total employees")}
          value={data.employees.total}
          hint={`${data.employees.active} ${tr("active")} · ${data.employees.inactive} ${tr("inactive")}`}
          icon={Users}
        />
        <StatCard
          label={tr("Joined this month")}
          value={data.employees.joinedThisMonth}
          hint={tr("New employee records")}
          icon={CalendarDays}
        />
        <StatCard
          label={tr("Attendance today")}
          value={data.attendance.recordsToday}
          hint={`${data.attendance.recordsThisMonth} ${tr("records this month")}`}
          icon={CalendarCheck}
        />
        <StatCard
          label={tr("Leave pending")}
          value={data.leave.pendingRequests}
          hint={tr("Requests waiting for a decision")}
          icon={Clock}
        />
        <Link
          to="/platform/reports"
          className="block rounded-card focus-visible:outline"
                            aria-label={`${tr("Open reports")}. ${data.reports.openCount} ${tr("open")}.`}
        >
          <StatCard
            label={tr("Open reports")}
            value={data.reports.openCount}
            hint={`${data.reports.overdueCount} ${tr("overdue")} · ${data.reports.criticalOpen} ${tr("critical")}`}
            icon={Flag}
          />
        </Link>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-base font-semibold tracking-tight"> {tr("Users by role")} </h2>
          <p className="mt-1 text-sm text-muted"> {tr("Active and deactivated company accounts. The vendor account is not included.")} </p>
          <dl className="mt-4 divide-y divide-line-soft">
            {ROLE_ROWS.map(([role, label]) => {
              const row = data.users[role] ?? { total: 0, active: 0 };
              return (
                <div
                  key={role}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <dt className="text-sm font-medium">{tr(label)}</dt>
                  <dd className="text-sm text-muted">
                    {row.active} {tr("active ·")} {row.total - row.active} {tr("deactivated")} </dd>
                </div>
              );
            })}
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold tracking-tight"> {tr("Organization")} </h2>
          <dl className="mt-4 divide-y divide-line-soft">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm font-medium">{tr("Departments")}</dt>
              <dd className="text-sm text-muted">{data.departments}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm font-medium">{tr("Designations")}</dt>
              <dd className="text-sm text-muted">{data.designations}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm font-medium">{tr("Last payroll run")}</dt>
              <dd className="text-sm text-muted">
                {data.payroll.lastRunMonth
                  ? `${data.payroll.lastRunMonth} · ${tr(data.payroll.lastRunStatus)}`
                  : tr("No run yet")}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted"> {tr("Payroll amounts stay in the company workspace.")} </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-link" aria-hidden="true" />
              <h2 className="text-base font-semibold tracking-tight"> {tr("AI assistant")} </h2>
            </div>
            <StatusPill
              tone={HEALTH_TONE[data.ai.health] ?? "neutral"}
            >
              {tr(HEALTH_LABEL[data.ai.health] ?? data.ai.health)}
            </StatusPill>
          </div>
          <dl className="mt-4 divide-y divide-line-soft">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Requests today")}</dt>
              <dd className="text-sm tabular-nums">{data.ai.requestsToday}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Requests this month")}</dt>
              <dd className="text-sm tabular-nums">
                {data.ai.requestsThisMonth}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Failure rate this month")}</dt>
              <dd className="text-sm tabular-nums">
                {percent(data.ai.failureRate)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Current provider and model")}</dt>
              <dd className="text-end text-sm text-muted">
                {data.ai.enabled
                  ? `${data.ai.provider} · ${data.ai.model}`
                  : tr("Assistant is off")}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-link" aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-tight"> {tr("Platform health")} </h2>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-sm font-medium">{tr("System status")}</span>
            <StatusPill tone={data.system?.ready ? "success" : "danger"}>
              {data.system?.ready ? tr("Ready") : tr("Not ready")}
            </StatusPill>
          </div>
          <ul className="mt-3 space-y-2 border-t border-line-soft pt-3">
            {(data.system?.checks || []).map((check) => (
              <li
                key={check.key}
                className="flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{tr(check.label)}</p>
                  <p className="mt-0.5 text-[12px] leading-5 text-muted">
                    {check.detail}
                  </p>
                </div>
                <StatusPill tone={check.ready ? "success" : "warning"}>
                  {check.ready ? tr("Ready") : tr("Attention")}
                </StatusPill>
              </li>
            ))}
          </ul>
          <dl className="mt-3 divide-y divide-line-soft border-t border-line-soft pt-3">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Database")}</dt>
              <dd className="text-sm">
                <StatusPill
                  tone={
                    data.database.status === "connected"
                      ? "success"
                      : "danger"
                  }
                >
                  {tr(data.database.status)}
                </StatusPill>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("App version")}</dt>
              <dd className="text-sm text-muted">{data.database.appVersion}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Server time")}</dt>
              <dd className="text-sm text-muted">
                {formatDate(data.database.serverTime)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Uptime")}</dt>
              <dd className="text-sm tabular-nums text-muted">
                {Math.floor(data.database.uptimeSeconds / 3600)}{tr("h")}{" "}
                {Math.floor((data.database.uptimeSeconds % 3600) / 60)}{tr("m")} </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Client IP seen by API")}</dt>
              <dd className="text-sm tabular-nums text-muted">
                {data.system?.clientIp || tr("unknown")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-sm">{tr("Node version")}</dt>
              <dd className="text-sm text-muted">
                {data.system?.nodeVersion || tr("unknown")}
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
