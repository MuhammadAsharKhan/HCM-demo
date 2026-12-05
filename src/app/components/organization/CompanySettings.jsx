import { useState } from "react";
import { MapPin } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import ErrorState from "@/components/ui/ErrorState";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Switch from "@/components/ui/Switch";
import { getSettings, updateSettings } from "@/api/settings.api";
import { useAiAvailability } from "@/hooks/useAiAvailability";
import DataAndSecurityPanel from "./DataAndSecurityPanel";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { WEEKDAYS, timezoneChoices } from "@/lib/dates";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import {
  fiscalMonthOptions,
  WEEK_START_OPTIONS,
  countryOptions,
  currencyOptions,
  localeOptions,
} from "@/lib/regions";
import { tr } from "@/i18n/translate";

function AiAssistantCard() {
  const available = useAiAvailability();

  return (
    <Card className="p-6">
      <h2 className="text-base font-semibold tracking-tight">{tr("AI assistant")}</h2>
      <p className="mt-1 text-sm text-muted"> {tr("The assistant answers questions from the records each person is allowed to open. It never sees anything outside that person's role.")} </p>
      <p className="mt-2 text-[12.5px] leading-5 text-muted"> {tr("The assistant is optional. When it is off, every other part of the workspace keeps working. When it is on, a person can ask questions in plain language and the assistant reads only the records their role can already open. It does not make payroll or leave decisions for you.")} </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{tr("Status")}</span>
        {available === null ? (
          <span className="text-sm text-muted">{tr("Checking")}</span>
        ) : available ? (
          <span className="rounded-pill bg-success-soft px-2 py-0.5 text-[12px] font-semibold text-success"> {tr("Available")} </span>
        ) : (
          <span className="rounded-pill bg-hover px-2 py-0.5 text-[12px] font-semibold text-muted"> {tr("Not available")} </span>
        )}
      </div>
      <p className="mt-3 text-[12.5px] text-muted">
        {tr(
          available === false
            ? "Every other part of the workspace keeps working."
            : "Assistant configuration is managed centrally for your company."
        )}
      </p>
    </Card>
  );
}

const toForm = (settings) => ({
  companyName: settings.companyName || "",
  nationalIdLabel: settings.nationalIdLabel || "",
  country: settings.country || "",
  currency: settings.currency || "",
  currencyDisplay: settings.currencyDisplay || "code",
  locale: settings.locale || "",
  dateFormatPreference: settings.dateFormatPreference || "locale",
  timeFormat: settings.timeFormat || "locale",
  timezone: settings.timezone || "UTC",
  weekStartsOn: String(settings.weekStartsOn ?? 1),
  fiscalYearStartMonth: String(settings.fiscalYearStartMonth ?? 1),
  payFrequency: settings.payFrequency || "monthly",
  payDay: String(settings.payDay ?? 1),
  payDayAdjustment: settings.payDayAdjustment || "none",
  officeStart: settings.officeStart || "09:00",
  graceMinutes: String(settings.graceMinutes ?? 15),
  halfDayHours: String(settings.halfDayHours ?? 5),
  weekendDays: settings.weekendDays || [],
  officeLat:
    settings.officeLat === null || settings.officeLat === undefined
      ? ""
      : String(settings.officeLat),
  officeLng:
    settings.officeLng === null || settings.officeLng === undefined
      ? ""
      : String(settings.officeLng),
  radiusMeters: String(settings.radiusMeters ?? 150),
  weeklyHours: String(settings.weeklyHours ?? 40),
  reminderDays: Array.isArray(settings.reminderDays) && settings.reminderDays.length > 0
    ? settings.reminderDays.join(", ")
    : "60, 30, 7",
  employeeRemindersEnabled: settings.employeeRemindersEnabled !== false,
});

const toPayload = (form) => ({
  companyName: form.companyName.trim(),
  nationalIdLabel: form.nationalIdLabel.trim(),
  country: form.country,
  currency: form.currency,
  currencyDisplay: form.currencyDisplay,
  locale: form.locale,
  dateFormatPreference: form.dateFormatPreference,
  timeFormat: form.timeFormat,
  timezone: form.timezone,
  weekStartsOn: Number(form.weekStartsOn),
  fiscalYearStartMonth: Number(form.fiscalYearStartMonth),
  payFrequency: form.payFrequency,
  payDay: Number(form.payDay),
  payDayAdjustment: form.payDayAdjustment,
  officeStart: form.officeStart,
  graceMinutes: Number(form.graceMinutes),
  halfDayHours: Number(form.halfDayHours),
  weekendDays: form.weekendDays,
  officeLat: form.officeLat === "" ? null : Number(form.officeLat),
  officeLng: form.officeLng === "" ? null : Number(form.officeLng),
  radiusMeters: Number(form.radiusMeters),
  weeklyHours: Number(form.weeklyHours),
  reminderDays: form.reminderDays
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .map(Number),
  employeeRemindersEnabled: form.employeeRemindersEnabled === true,
});

const validate = (form) => {
  const errors = {};

  if (!form.companyName.trim()) errors.companyName = "Company name is required";
  if (form.nationalIdLabel.trim().length > 60) {
    errors.nationalIdLabel = "Use 60 characters or fewer";
  }
  if (!form.officeStart) errors.officeStart = "Office start time is required";

  const grace = Number(form.graceMinutes);
  if (!Number.isInteger(grace) || grace < 0 || grace > 120) {
    errors.graceMinutes = "Use a whole number between 0 and 120";
  }

  const halfDay = Number(form.halfDayHours);
  if (!(halfDay >= 1 && halfDay <= 12)) {
    errors.halfDayHours = "Use a value between 1 and 12";
  }

  const weekly = Number(form.weeklyHours);
  if (!(weekly >= 1 && weekly <= 168)) {
    errors.weeklyHours = "Use a value between 1 and 168";
  }

  const radius = Number(form.radiusMeters);
  if (!Number.isInteger(radius) || radius < 10 || radius > 5000) {
    errors.radiusMeters = "Use a whole number between 10 and 5000";
  }

  if (form.officeLat !== "") {
    const lat = Number(form.officeLat);
    if (!(lat >= -90 && lat <= 90)) errors.officeLat = "Latitude is -90 to 90";
  }

  if (form.officeLng !== "") {
    const lng = Number(form.officeLng);
    if (!(lng >= -180 && lng <= 180)) errors.officeLng = "Longitude is -180 to 180";
  }

  const reminderDays = String(form.reminderDays)
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (reminderDays.length === 0) {
    errors.reminderDays = "Add at least one reminder day";
  } else if (reminderDays.length > 5) {
    errors.reminderDays = "Use at most five reminder days";
  } else if (
    reminderDays.some((value) => {
      const day = Number(value);
      return !Number.isInteger(day) || day < 1 || day > 365;
    })
  ) {
    errors.reminderDays = "Use whole numbers between 1 and 365";
  }

  return errors;
};

export default function CompanySettings() {
  const { data, loading, error, reload, setData } = useResource(
    () => getSettings(),
    []
  );
  const mountedRef = useMountedRef();

  const [form, setForm] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locatedAccuracy, setLocatedAccuracy] = useState(null);
  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-32 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title={tr("Company settings did not load")}
        message={error}
        onRetry={reload}
      />
    );
  }

  const settings = data.settings;
  const current = form || toForm(settings);
  const officeIsSet = current.officeLat !== "" && current.officeLng !== "";

  const update = (field) => (event) => {
    const { value, type, checked } = event.target;
    setForm((previous) => ({
      ...(previous || current),
      [field]: type === "checkbox" ? checked : value,
    }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const toggleWeekend = (day, checked) => {
    setForm((previous) => {
      const base = previous || current;
      const days = new Set(base.weekendDays);
      if (checked) days.add(day);
      else days.delete(day);
      return { ...base, weekendDays: [...days].sort() };
    });
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error(tr("This browser cannot read your location."));
      return;
    }

    setLocating(true);
    setLocatedAccuracy(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const accuracy = Math.round(position.coords.accuracy);

        setForm((previous) => ({
          ...(previous || current),
          officeLat: position.coords.latitude.toFixed(6),
          officeLng: position.coords.longitude.toFixed(6),
        }));
        setLocatedAccuracy(accuracy);
        setLocating(false);

        if (accuracy > 100) {
          toast.error(
            `Location accuracy is ${accuracy} m. Camera check-in needs 100 m or better.`
          );
          return;
        }

        toast.success(`Coordinates filled from this device, accuracy ${accuracy} m`);
      },
      () => {
        setLocating(false);
        toast.error(tr("Could not read your location. Enter the coordinates by hand."));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validate(current);
    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);

    try {
      const result = await updateSettings(toPayload(current));
      if (!mountedRef.current) return;

      setData(result);
      setForm(toForm(result.settings));
      setFieldErrors({});
      toast.success(tr("Settings saved"));
    } catch (failure) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(failure));
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  return (
    <>
      <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Company")}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            label={tr("Company name")}
            value={current.companyName}
            onChange={update("companyName")}
            error={fieldErrors.companyName}
          />
          <Input
            label={tr("National ID label")}
            value={current.nationalIdLabel}
            onChange={update("nationalIdLabel")}
            error={fieldErrors.nationalIdLabel}
            hint={tr("For example National ID, CPR, SSN or Aadhaar. Leave empty to use National ID.")}
          />
          <Select
            label={tr("Timezone")}
            value={current.timezone}
            onChange={update("timezone")}
            error={fieldErrors.timezone}
          >
            {timezoneChoices(current.timezone).map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight"> {tr("Regional and money")} </h2>
        <p className="mt-1 text-sm text-muted"> {tr("These choices drive dates, numbers, money and payroll labels across the workspace. They do not convert existing salaries.")} </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Select
            label={tr("Country")}
            value={current.country}
            onChange={update("country")}
            error={fieldErrors.country}
          >
            {countryOptions(current.locale).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            label={tr("Currency")}
            value={current.currency}
            onChange={update("currency")}
            error={fieldErrors.currency}
            disabled={Boolean(settings.currencyLocked)}
            hint={
              tr(
                settings.currencyLocked
                  ? "Currency is locked because a payroll run is finalized. Display options can still change."
                  : "Changing currency does not convert salaries already entered."
              )
            }
          >
            {currencyOptions().map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            label={tr("Currency display")}
            value={current.currencyDisplay}
            onChange={update("currencyDisplay")}
            error={fieldErrors.currencyDisplay}
          >
            <option value="code">{tr("Code (USD)")}</option>
            <option value="symbol">{tr("Symbol ($)")}</option>
            <option value="name">{tr("Name (US dollars)")}</option>
          </Select>
          <Select
            label={tr("Language and number format")}
            value={current.locale}
            onChange={update("locale")}
            error={fieldErrors.locale}
          >
            {localeOptions().map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            label={tr("Date format")}
            value={current.dateFormatPreference}
            onChange={update("dateFormatPreference")}
            error={fieldErrors.dateFormatPreference}
          >
            <option value="locale">{tr("Follow language")}</option>
            <option value="DMY">{tr("Day, month, year")}</option>
            <option value="MDY">{tr("Month, day, year")}</option>
            <option value="YMD">{tr("Year, month, day")}</option>
          </Select>
          <Select
            label={tr("Time format")}
            value={current.timeFormat}
            onChange={update("timeFormat")}
            error={fieldErrors.timeFormat}
          >
            <option value="locale">{tr("Follow language")}</option>
            <option value="12h">{tr("12 hour")}</option>
            <option value="24h">{tr("24 hour")}</option>
          </Select>
          <Select
            label={tr("Week starts on")}
            value={current.weekStartsOn}
            onChange={update("weekStartsOn")}
            error={fieldErrors.weekStartsOn}
          >
            {WEEK_START_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {tr(option.label)}
              </option>
            ))}
          </Select>
          <Select
            label={tr("Fiscal year starts")}
            value={current.fiscalYearStartMonth}
            onChange={update("fiscalYearStartMonth")}
            error={fieldErrors.fiscalYearStartMonth}
          >
            {fiscalMonthOptions().map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            label={tr("Pay frequency")}
            value={current.payFrequency}
            onChange={update("payFrequency")}
            error={fieldErrors.payFrequency}
          >
            <option value="monthly">{tr("Monthly")}</option>
            <option value="semi-monthly">{tr("Semi-monthly")}</option>
            <option value="bi-weekly">{tr("Bi-weekly")}</option>
            <option value="weekly">{tr("Weekly")}</option>
          </Select>
          <Input
            label={tr("Pay day")}
            type="number"
            min={1}
            max={31}
            step={1}
            value={current.payDay}
            onChange={update("payDay")}
            error={fieldErrors.payDay}
          />
          <Select
            label={tr("If pay day is not a working day")}
            value={current.payDayAdjustment}
            onChange={update("payDayAdjustment")}
            error={fieldErrors.payDayAdjustment}
          >
            <option value="none">{tr("Keep the date")}</option>
            <option value="previous_working_day">{tr("Pay the working day before")}</option>
            <option value="next_working_day">{tr("Pay the working day after")}</option>
          </Select>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Expiry reminders")}</h2>
        <p className="mt-1 text-sm text-muted"> {tr("Admin and HR get an in-app notice this many days before a document, contract or probation date. The expiry day itself is always included.")} </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            label={tr("Reminder days")}
            value={current.reminderDays}
            onChange={update("reminderDays")}
            error={fieldErrors.reminderDays}
            inputMode="numeric"
            hint={tr("Comma separated, up to five whole numbers from 1 to 365.")}
          />
          <Switch
            label={tr("Remind employees about their own items")}
            checked={current.employeeRemindersEnabled}
            onChange={update("employeeRemindersEnabled")}
            hint={tr("The employee hears at 30 and 7 days before their own document expires.")}
          />
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Office hours")}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            label={tr("Office start")}
            type="time"
            value={current.officeStart}
            onChange={update("officeStart")}
            error={fieldErrors.officeStart}
            hint={tr("Late is decided after the grace minutes.")}
          />
          <Input
            label={tr("Grace minutes")}
            type="number"
            min={0}
            max={120}
            step={1}
            value={current.graceMinutes}
            onChange={update("graceMinutes")}
            error={fieldErrors.graceMinutes}
          />
          <Input
            label={tr("Half day hours")}
            type="number"
            min={1}
            max={12}
            step={0.5}
            value={current.halfDayHours}
            onChange={update("halfDayHours")}
            error={fieldErrors.halfDayHours}
          />
          <Input
            label={tr("Weekly hours")}
            type="number"
            min={1}
            max={168}
            step={1}
            value={current.weeklyHours}
            onChange={update("weeklyHours")}
            error={fieldErrors.weeklyHours}
          />
        </div>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium">{tr("Weekend days")}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {WEEKDAYS.map((day) => (
              <Checkbox
                key={day.value}
                label={tr(day.label)}
                checked={current.weekendDays.includes(day.value)}
                onChange={(event) =>
                  toggleWeekend(day.value, event.target.checked)
                }
              />
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Office location")}</h2>
        <p className="mt-1 text-sm text-muted"> {tr("Employees using camera check-in must be within this radius. Web check-in works from anywhere.")} </p>
        <p className="mt-2 text-[12.5px] leading-5 text-muted"> {tr("Camera check-in is optional and stays off until you set an office location. When it is on, a person can check in with a camera and the location is checked against this office. It is a policy check, not a proof of identity. HR can review those check-ins and accept or reject them; a rejected check-in is excluded from payroll and attendance rates. Face enrolment is a separate switch and is also off by default.")} </p>
        <p className="mt-1 text-xs text-muted">
          {tr(
            officeIsSet
              ? "Camera check-in is on: the office location is set."
              : "Camera check-in is off: the office location is not set."
          )}
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Input
            label={tr("Latitude")}
            inputMode="decimal"
            value={current.officeLat}
            onChange={update("officeLat")}
            error={fieldErrors.officeLat}
          />
          <Input
            label={tr("Longitude")}
            inputMode="decimal"
            value={current.officeLng}
            onChange={update("officeLng")}
            error={fieldErrors.officeLng}
          />
          <Input
            label={tr("Radius in meters")}
            type="number"
            min={10}
            max={5000}
            step={10}
            value={current.radiusMeters}
            onChange={update("radiusMeters")}
            error={fieldErrors.radiusMeters}
          />
        </div>

        <Button
          variant="secondary"
          className="mt-4"
          onClick={useCurrentLocation}
          loading={locating}
        >
          <MapPin className="h-4 w-4" aria-hidden="true" /> {tr("Use my current location")} </Button>

        {locatedAccuracy === null ? null : (
          <p
            className={
              locatedAccuracy > 100
                ? "mt-2 text-xs text-danger"
                : "mt-2 text-xs text-muted"
            }
            role="status"
          >
            {locatedAccuracy > 100
              ? tr(
                  "This device reported an accuracy of {meters} m. Camera check-in needs 100 m or better, so enter the coordinates by hand if the reading is wrong.",
                  { meters: locatedAccuracy }
                )
              : tr("This device reported an accuracy of {meters} m.", {
                  meters: locatedAccuracy,
                })}
          </p>
        )}
      </Card>

        {/* This button saves the company fields above only. The data and
            security panel below has its own save scope, so the form ends here
            and the two buttons never look like one action. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <FormError>{formError}</FormError>
          <Button type="submit" loading={saving} className="sm:ms-auto"> {tr("Save changes")} </Button>
        </div>
      </form>

      <div className="mt-6 space-y-6">
        <AiAssistantCard />

        <DataAndSecurityPanel
          settings={settings}
          onUpdated={(nextSettings) => {
            setData((previous) => ({
              ...previous,
              settings: { ...previous.settings, ...nextSettings },
            }));
            setForm(null);
            window.dispatchEvent(new Event("company:changed"));
          }}
        />
      </div>
    </>
  );
}
