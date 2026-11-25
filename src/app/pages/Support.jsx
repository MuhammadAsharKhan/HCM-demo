import { LifeBuoy, Mail, Phone, ShieldCheck, Clock3, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusBadge";
import { getSupport } from "@/api/support.api";
import { useAuth } from "@/hooks/useAuth";
import { useReportProblem } from "@/context/ReportProblemContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatTime } from "@/lib/format";
import {
  REPORT_SUPPORT_LEVEL_LABELS,
  REPORT_SUPPORT_LEVEL_OPTIONS,
  formatReportMinutes,
} from "@/lib/reports";
import { tr, getActiveLanguage } from "@/i18n/translate";
import { intlLocaleFor } from "@/i18n/core";

const SUPPORT_LEVEL_HINTS = {
  critical: "Sign-in, payroll or data-loss impact",
  high: "A main workflow is broken for a team",
  normal: "One person is affected, or there is a workaround",
  low: "A question, wording or small layout issue",
};

// Weekday names come from the active locale, so the support window reads in the
// same language as the rest of the screen instead of a hard-coded English list.
const weekdayNames = () =>
  [0, 1, 2, 3, 4, 5, 6].map((day) =>
    new Intl.DateTimeFormat(intlLocaleFor(getActiveLanguage()), {
      weekday: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2024, 0, 7 + day)))
  );

const dayLabel = (days = []) => {
  if (days.length === 7) return tr("Every day");
  const names = weekdayNames();
  return days
    .map((day) => names[Number(day)])
    .filter(Boolean)
    .join("، ");
};

const timeRange = (start, end) => tr("{start} to {end}", { start, end });

const Section = ({ title, children, className = "" }) => (
  <Card className={`p-5 ${className}`}>
    <h2 className="font-display text-base font-semibold text-text">{title}</h2>
    <div className="mt-3 text-sm text-text-2">{children}</div>
  </Card>
);

export default function Support() {
  useDocumentTitle("Help and support");
  const { user } = useAuth();
  const reports = useReportProblem();
  const { data, loading, error, reload } = useResource(
    getSupport,
    []
  );
  const support = data?.support;
  const status = data?.status;
  const showPayroll = user?.role === "admin" || user?.role === "hr";

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-10 w-64" />
        <div className="skeleton h-40" />
        <div className="skeleton h-56" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title={tr("Support information did not load")}
        message={error}
        onRetry={reload}
      />
    );
  }

  const openLabel = support?.email || support?.phone;
  const hours = status?.hours;
  const payrollEnd = status?.activeUntil
    ? formatTime(status.activeUntil)
    : support?.payrollHours?.end;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Help and support")}
        description={tr("How to reach the platform team, when support is available, and how quickly we aim to reply.")}
        actions={
          <>
            <Button onClick={() => reports.openReport()}> {tr("Report a problem")} </Button>
            <Link
              to="/reports"
              className="inline-flex min-h-11 items-center rounded-small px-1 text-sm font-semibold text-link"
            > {tr("My reports")} </Link>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-link">
              <LifeBuoy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-text">
                {tr(
                  status?.inPayrollWindow
                    ? "Payroll window: extended support is active"
                    : status?.isOpen
                      ? "Support is open"
                      : "Support is closed"
                )}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {hours
                  ? tr("Today: {range}", { range: timeRange(hours.start, hours.end) })
                  : tr("No support hours today.")}
                {status?.inPayrollWindow && payrollEnd
                  ? ` ${tr("Extended support is available until {time}.", { time: payrollEnd })}`
                  : ""}
              </p>
            </div>
          </div>
          <StatusPill tone={status?.isOpen ? "success" : "neutral"}>
            {tr(status?.isOpen ? "Open now" : "Outside hours")}
          </StatusPill>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={tr("Contact the team")}>
          <div className="space-y-3">
            {support?.email ? (
              <a
                href={`mailto:${support.email}`}
                className="flex min-h-11 items-center gap-3 rounded-control border border-line px-3 py-2.5 text-text hover:bg-hover"
              >
                <Mail className="h-4 w-4 shrink-0 text-link" aria-hidden="true" />
                <span className="min-w-0 break-all">{support.email}</span>
              </a>
            ) : null}
            {support?.phone ? (
              <a
                href={`tel:${support.phone.replace(/[^\d+]/g, "")}`}
                className="flex min-h-11 items-center gap-3 rounded-control border border-line px-3 py-2.5 text-text hover:bg-hover"
              >
                <Phone className="h-4 w-4 shrink-0 text-link" aria-hidden="true" />
                <span>{support.phone}</span>
              </a>
            ) : null}
            {!openLabel ? (
              <p className="text-muted"> {tr("No public channel is set yet. Use Report a problem from the account menu and the platform team will see it.")} </p>
            ) : null}
            <p className="text-xs text-muted"> {tr("For a bug or an error, Report a problem keeps the page and the conversation together.")} </p>
          </div>
        </Section>

        <Section title={tr("Support hours")}>
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-link" aria-hidden="true" />
              <div>
                <p className="font-medium text-text">
                  {timeRange(support?.hoursStart, support?.hoursEnd)}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {dayLabel(support?.workDays)}
                </p>
              </div>
            </div>
            <p className="text-muted"> {tr("The response targets below are measured only while support is open. Weekends and company holidays do not count.")} </p>
            <p className="text-xs text-muted"> {tr("Times use the company time zone")} {support?.email ? "" : ""}.
            </p>
          </div>
        </Section>

        <Section title={tr("Response targets")}>
          <dl className="divide-y divide-line-soft">
            {REPORT_SUPPORT_LEVEL_OPTIONS.map((option) => (
              <div
                key={option.value}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <dt>
                  <span className="font-medium text-text">
                    {tr(REPORT_SUPPORT_LEVEL_LABELS[option.value])}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {tr(SUPPORT_LEVEL_HINTS[option.value])}
                  </span>
                </dt>
                <dd className="text-end text-muted">
                  {formatReportMinutes(
                    support?.firstResponseMinutes?.[option.value]
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-muted"> {tr("These are targets, not guarantees. Some problems need more investigation.")} </p>
        </Section>

        <Section title={tr("What support includes")}>
          <ul className="list-disc space-y-2 ps-5">
            <li>{tr("Setup questions for company rules, people, leave, holidays, accounts and passwords.")}</li>
            <li>{tr("CSV imports, attendance corrections, leave balances and explaining a payroll number from its payslip snapshot.")}</li>
            <li>{tr("Diagnosing a bug or error and restoring access.")}</li>
          </ul>
        </Section>

        <Section title={tr("Privacy")}>
          <p> {tr("Support sees the report, its conversation, the page path and the technical details you choose to include. Do not send passwords, identity documents, salary lists or health information. If a fix needs access to company data, the platform team asks the Admin first.")} </p>
        </Section>

        {showPayroll ? (
          <Section title={tr("Payroll window")}>
            <div className="flex items-start gap-3">
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-link" aria-hidden="true" />
              <div className="space-y-2">
                <p> {tr("Extended support covers the first")}{" "}
                  {support?.payrollWindowStartDay ?? 0} {tr("and last")}{" "}
                  {support?.payrollWindowEndDay ?? 0} {tr("days of each month.")} </p>
                <p className="text-xs text-muted">
                  {support?.payrollHours
                    ? tr("Hours: {range} on {days}.", {
                        range: timeRange(
                          support.payrollHours.start,
                          support.payrollHours.end
                        ),
                        days: dayLabel(support.payrollHours.workDays),
                      })
                    : ""}
                </p>
                <p className="text-xs text-muted"> {tr("Critical payroll problems are watched continuously in this window.")} </p>
              </div>
            </div>
          </Section>
        ) : null}

        {user?.role === "admin" ? (
          <>
            <Section title={tr("What support does not include")}>
              <ul className="list-disc space-y-2 ps-5">
                <li>{tr("Custom features, reports or integrations, quoted separately.")}</li>
                <li>{tr("Bulk data entry or cleaning a spreadsheet.")}</li>
                <li>{tr("Training beyond the first onboarding session.")}</li>
                <li>{tr("Changing a finalized payroll month; the Admin decides any adjustment.")}</li>
              </ul>
            </Section>

            <Section title={tr("Payroll-day checklist")}>
              <ul className="list-disc space-y-2 ps-5">
                <li>{tr("By the 25th: close leave decisions and attendance corrections.")}</li>
                <li>{tr("By the 28th: check salaries and exit dates, then create the draft.")}</li>
                <li>{tr("Before finalizing: review totals and a sample of payslips. Finalizing locks the month.")}</li>
                <li>{tr("If something looks wrong, report it before finalizing and mark it Blocking.")}</li>
              </ul>
            </Section>
          </>
        ) : null}

        <Section title={tr("Escalation")}>
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-link"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-text">
                {user?.role === "admin"
                  ? support?.escalationContact ||
                    tr("Escalation contact is not set")
                  : tr("Reply on the same report with the word escalate")}
              </p>
              <p className="mt-1 text-xs text-muted"> {tr("Use this after a Critical or High problem has not received a first response within its target. It goes to the platform owner.")} </p>
            </div>
          </div>
        </Section>
      </div>

      <Card className="border-primary/20 bg-primary-soft p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-text"> {tr("Something is not working")} </h2>
            <p className="mt-1 text-sm text-muted"> {tr("Send a report with the page and a short description. You will see the reply in My reports.")} </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => reports.openReport()}>{tr("Report a problem")}</Button>
            <Link
              to="/reports"
              className="inline-flex h-11 items-center rounded-control border border-line bg-surface px-4 text-sm font-semibold text-text"
            > {tr("Open My reports")} </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
