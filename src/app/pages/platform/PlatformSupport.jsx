import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Save } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import ErrorState from "@/components/ui/ErrorState";
import Input from "@/components/ui/Input";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusBadge";
import { resetPlatformTwoFactor } from "@/api/platform.api";
import {
  getPlatformSupport,
  updatePlatformSupport,
} from "@/api/support.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatTime } from "@/lib/format";
import { formatReportMinutes } from "@/lib/reports";
import { tr, getActiveLanguage } from "@/i18n/translate";
import { intlLocaleFor } from "@/i18n/core";

// Weekday names come from the active locale so the operator's support window
// reads in Arabic; the stored value stays the numeric weekday.
const dayLabel = (weekday) =>
  new Intl.DateTimeFormat(intlLocaleFor(getActiveLanguage()), {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2024, 0, 7 + Number(weekday))));

const DAYS = [1, 2, 3, 4, 5, 6, 0].map((weekday) => [weekday, dayLabel(weekday)]);

const emptyForm = {
  email: "",
  phone: "",
  escalationContact: "",
  hoursStart: "09:00",
  hoursEnd: "18:00",
  workDays: [1, 2, 3, 4, 5],
  payrollWindowStartDay: 3,
  payrollWindowEndDay: 2,
  firstResponseMinutes: { critical: 60, high: 240, normal: 480, low: 960 },
  payrollWindowCriticalMinutes: 30,
};

const daysText = (days = []) =>
  DAYS.filter(([value]) => days.map(Number).includes(value))
    .map(([, label]) => label)
    .join("، ") || tr("No support days selected");

const formFrom = (support = {}) => ({
  ...emptyForm,
  ...support,
  firstResponseMinutes: {
    ...emptyForm.firstResponseMinutes,
    ...(support.firstResponseMinutes || {}),
  },
  workDays: Array.isArray(support.workDays)
    ? support.workDays.map(Number)
    : emptyForm.workDays,
});

const FieldGroup = ({ title, description, children }) => (
  <Card className="p-5">
    <h2 className="font-display text-base font-semibold text-text">{title}</h2>
    {description ? (
      <p className="mt-1 text-sm text-muted">{description}</p>
    ) : null}
    <div className="mt-4">{children}</div>
  </Card>
);

export default function PlatformSupport() {
  useDocumentTitle("Support settings");
  const { data, loading, error, reload } = useResource(
    getPlatformSupport,
    []
  );
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [resetUserId, setResetUserId] = useState("");
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (data?.support) setForm(formFrom(data.support));
  }, [data]);

  const update = (field, value) =>
    setForm((previous) => ({ ...previous, [field]: value }));

  const toggleDay = (day, checked) => {
    setForm((previous) => ({
      ...previous,
      workDays: checked
        ? [...new Set([...previous.workDays, day])].sort()
        : previous.workDays.filter((value) => value !== day),
    }));
  };

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await updatePlatformSupport(form);
      toast.success(tr("Support settings saved"));
      reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const resetTwoFactor = async () => {
    const userId = resetUserId.trim();
    if (!/^[a-f0-9]{24}$/i.test(userId)) {
      toast.error(tr("Enter the 24-character user id"));
      return;
    }
    setResetting(true);
    try {
      await resetPlatformTwoFactor(userId);
      setResetUserId("");
      toast.success(tr("Two-factor authentication reset"));
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-10 w-56" />
        <div className="skeleton h-64" />
        <div className="skeleton h-48" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title={tr("Support settings did not load")}
        message={error}
        onRetry={reload}
      />
    );
  }

  const status = data?.status;

  return (
    <form className="space-y-6" onSubmit={save}>
      <PageHeader
        title={tr("Support settings")}
        description={tr("Company contact details, support hours, response targets and the payroll-window escalation rule.")}
        actions={
          <>
            <StatusPill tone={status?.isOpen ? "success" : "neutral"}>
              {status?.isOpen ? tr("Open now") : tr("Outside hours")}
            </StatusPill>
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" aria-hidden="true" /> {tr("Save")} </Button>
          </>
        }
      />

      <FieldGroup
        title={tr("Contact channels")}
        description={tr("These details appear on the company Help and support page.")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={tr("Support email")}
            type="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            placeholder={tr("support@example.com")}
          />
          <Input
            label={tr("Support phone")}
            value={form.phone}
            onChange={(event) => update("phone", event.target.value)}
            placeholder="+92 300 0000000"
          />
          <Input
            className="sm:col-span-2"
            label={tr("Escalation contact")}
            value={form.escalationContact}
            onChange={(event) =>
              update("escalationContact", event.target.value)
            }
            hint={tr("Shown to Admin only.")}
            placeholder={tr("Name or team and a direct channel")}
          />
        </div>
      </FieldGroup>

      <FieldGroup
        title={tr("Standard support hours")}
        description={tr("Response targets count only the hours and days set here.")}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={tr("Opens")}
            type="time"
            value={form.hoursStart}
            onChange={(event) => update("hoursStart", event.target.value)}
          />
          <Input
            label={tr("Closes")}
            type="time"
            value={form.hoursEnd}
            onChange={(event) => update("hoursEnd", event.target.value)}
          />
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1 text-sm font-semibold text-text"> {tr("Support days")} </legend>
          <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4">
            {DAYS.map(([value, label]) => (
              <Checkbox
                key={value}
                label={label}
                checked={form.workDays.includes(value)}
                onChange={(event) => toggleDay(value, event.target.checked)}
              />
            ))}
          </div>
        </fieldset>
      </FieldGroup>

      <FieldGroup
        title={tr("First-response targets")}
        description={tr("Minutes of open support time. Critical payroll issues use the separate payroll target.")}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {["critical", "high", "normal", "low"].map((level) => (
            <Input
              key={level}
              label={tr(level[0].toUpperCase() + level.slice(1))}
              type="number"
              min="1"
              max="10080"
              value={form.firstResponseMinutes[level]}
              onChange={(event) =>
                update("firstResponseMinutes", {
                  ...form.firstResponseMinutes,
                  [level]: event.target.value,
                })
              }
            />
          ))}
        </div>
      </FieldGroup>

      <FieldGroup
        title={tr("Payroll window")}
        description={tr("Extended hours cover the first and last days of the month. Normal becomes High and High becomes Critical.")}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label={tr("First days")}
            type="number"
            min="0"
            max="7"
            value={form.payrollWindowStartDay}
            onChange={(event) =>
              update("payrollWindowStartDay", event.target.value)
            }
          />
          <Input
            label={tr("Last days")}
            type="number"
            min="0"
            max="7"
            value={form.payrollWindowEndDay}
            onChange={(event) =>
              update("payrollWindowEndDay", event.target.value)
            }
          />
          <Input
            label={tr("Critical target (minutes)")}
            type="number"
            min="1"
            max="10080"
            value={form.payrollWindowCriticalMinutes}
            onChange={(event) =>
              update("payrollWindowCriticalMinutes", event.target.value)
            }
          />
        </div>
        <p className="mt-3 text-xs text-muted"> {tr("Extended hours are 08:00 to 20:00, Monday to Saturday.")} </p>
        {status?.activeUntil ? (
          <p className="mt-1 text-xs text-muted"> {tr("The current window closes at")} {formatTime(status.activeUntil)}.
          </p>
        ) : null}
      </FieldGroup>

      <Card className="p-5" aria-live="polite">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-text"> {tr("Customer preview")} </h2>
            <p className="mt-1 text-sm text-muted"> {tr("Admin, HR and employees see this on Help and support. Changes appear here before you save.")} </p>
          </div>
          <StatusPill tone={status?.isOpen ? "success" : "neutral"}>
            {status?.isOpen ? tr("Open now") : tr("Outside hours")}
          </StatusPill>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted"> {tr("Contact")} </p>
            <p className="mt-1 text-sm text-text">
              {form.email || tr("No support email set")}
            </p>
            <p className="text-sm text-text">{form.phone || tr("No support phone set")}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted"> {tr("Standard hours")} </p>
            <p className="mt-1 text-sm text-text">
              {form.hoursStart} {tr("to")} {form.hoursEnd}
            </p>
            <p className="text-sm text-muted">{daysText(form.workDays)}</p>
          </div>
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted"> {tr("First-response targets")} </p>
          <dl className="mt-2 divide-y divide-line-soft">
            {["critical", "high", "normal", "low"].map((level) => (
              <div key={level} className="flex items-center justify-between gap-3 py-1.5">
                <dt className="text-sm capitalize text-text">
                  {tr(level[0].toUpperCase() + level.slice(1))}
                </dt>
                <dd className="text-sm text-muted">
                  {formatReportMinutes(form.firstResponseMinutes[level])}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="mt-3 text-xs text-muted"> {tr("Payroll window: first")} {form.payrollWindowStartDay} {tr("and last")}{" "}
          {form.payrollWindowEndDay} {tr("days. Critical payroll target:")}{" "}
          {formatReportMinutes(form.payrollWindowCriticalMinutes)}.
        </p>
        <p className="mt-1 text-xs text-muted"> {tr("Targets are goals, not guarantees.")} </p>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-base font-semibold text-text"> {tr("Reset two-factor authentication")} </h2>
        <p className="mt-1 text-sm text-muted"> {tr("Remove a company user&apos;s authenticator and recovery codes after an identity check. The user can enrol again from Account security.")} </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input
            label={tr("Company user id")}
            value={resetUserId}
            onChange={(event) => setResetUserId(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                resetTwoFactor();
              }
            }}
            placeholder={tr("24-character user id")}
            className="sm:max-w-md"
            hint={tr("Find it in the user's support request or the platform audit record.")}
          />
          <Button
            type="button"
            variant="secondary"
            loading={resetting}
            onClick={resetTwoFactor}
          > {tr("Reset two-factor")} </Button>
        </div>
      </Card>
    </form>
  );
}
