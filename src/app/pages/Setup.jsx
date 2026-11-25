import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Building2, Lock, Mail, UserRound } from "lucide-react";
import PasswordStrength from "@/components/auth/PasswordStrength";
import Button from "@/components/ui/Button";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import Select from "@/components/ui/Select";
import { cn } from "@/lib/cn";
import { completeSetup } from "@/api/setup.api";
import { useSetup } from "@/context/SetupContext";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useMountedRef } from "@/hooks/useMountedRef";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { validateEmail, validateName, validatePassword } from "@/lib/validation";
import { timezoneChoices } from "@/lib/dates";
import {
  countryOptions,
  currencyOptions,
  localeOptions,
} from "@/lib/regions";
import { tr } from "@/i18n/translate";

const EMPTY_FORM = {
  companyName: "",
  adminName: "",
  adminEmail: "",
  adminPassword: "",
  confirm: "",
  country: "",
  currency: "",
  locale: "",
  timezone: "",
};

const browserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

export default function Setup() {
  useDocumentTitle("Company setup");

  const { applySession, user } = useAuth();
  const { setupComplete, markComplete, defaults } = useSetup();
  const navigate = useNavigate();
  const mountedRef = useMountedRef();
  const finishedRef = useRef(false);

  const [values, setValues] = useState(() => ({
    ...EMPTY_FORM,
    ...defaults,
    timezone: browserTimeZone(),
  }));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState("forward");
  const [done, setDone] = useState(false);

  // A completed setup has no form to show. The flag keeps this page quiet for
  // the moment between the setup request and the navigation to the company tab.
  if (setupComplete && !finishedRef.current) {
    return <Navigate to={user ? "/dashboard" : "/login"} replace />;
  }

  useEffect(() => {
    setValues((previous) => ({
      ...previous,
      country: previous.country || defaults.country,
      currency: previous.currency || defaults.currency,
      locale: previous.locale || defaults.locale,
    }));
  }, [defaults]);

  useEffect(() => {
    if (!done) return;

    const timer = setTimeout(() => {
      navigate("/admin/organization", { replace: true });
      toast.success(tr("Setup complete"));
    }, 700);

    return () => clearTimeout(timer);
  }, [done, navigate]);

  const update = (field) => (event) => {
    const { value } = event.target;
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const goToStepTwo = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (values.companyName.trim().length < 2) {
      nextErrors.companyName = "Company name must be at least 2 characters";
    }
    if (!values.country) nextErrors.country = "Choose a country";
    if (!values.currency) nextErrors.currency = "Choose a currency";
    if (!values.locale) nextErrors.locale = "Choose a language";
    if (!values.timezone) nextErrors.timezone = "Choose a timezone";
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setDirection("forward");
    setStep(2);
  };

  const goBack = () => {
    setDirection("back");
    setStep(1);
    setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    const nameError = validateName(values.adminName);
    if (nameError) nextErrors.adminName = nameError;
    const emailError = validateEmail(values.adminEmail);
    if (emailError) nextErrors.adminEmail = emailError;
    const passwordError = validatePassword(values.adminPassword);
    if (passwordError) nextErrors.adminPassword = passwordError;
    if (values.adminPassword !== values.confirm) {
      nextErrors.confirm = "Passwords do not match";
    }

    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      const session = await completeSetup({
        companyName: values.companyName.trim(),
        adminName: values.adminName.trim(),
        adminEmail: values.adminEmail.trim(),
        adminPassword: values.adminPassword,
        country: values.country,
        currency: values.currency,
        locale: values.locale,
        timezone: values.timezone,
      });
      if (!mountedRef.current) return;

      finishedRef.current = true;
      applySession(session);
      markComplete({ companyName: values.companyName.trim() });
      setDone(true);
    } catch (error) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
          <circle
            className="check-draw"
            cx="28"
            cy="28"
            r="25"
            fill="none"
            className="stroke-success"
            strokeWidth="3"
          />
          <path
            className="check-draw"
            d="M17 29l7 7 15-16"
            fill="none"
            className="stroke-success-strong"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <p className="mt-4 font-display text-lg font-bold text-text"> {tr("Workspace ready")} </p>
        <p className="mt-1 text-sm text-muted">{tr("Opening your workspace.")}</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2" aria-hidden="true">
        {[1, 2].map((index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 rounded-pill transition-[width] duration-200 ease-brand",
              step === index ? "w-14 bg-primary" : "w-6 bg-line"
            )}
          />
        ))}
      </div>

      <p className="mt-3 text-xs text-muted">{tr("Step")} {step} {tr("of 2")}</p>

      <div
        key={step}
        className={cn(
          direction === "forward" ? "animate-step-forward" : "animate-step-back"
        )}
      >
        {step === 1 ? (
          <form onSubmit={goToStepTwo} noValidate>
            <h1 className="mt-2 font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-text"> {tr("Your company")} </h1>
            <p className="mt-1.5 text-[15px] text-muted"> {tr("This runs once and creates the company settings.")} </p>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <Input
                label={tr("Company name")}
                autoComplete="organization"
                leadingIcon={Building2}
                placeholder={tr("Your company")}
                value={values.companyName}
                onChange={update("companyName")}
                error={fieldErrors.companyName}
                autoFocus
              />
              <Select
                label={tr("Country")}
                value={values.country}
                onChange={update("country")}
                error={fieldErrors.country}
              >
                {countryOptions(values.locale).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <Select
                label={tr("Currency")}
                value={values.currency}
                onChange={update("currency")}
                error={fieldErrors.currency}
              >
                {currencyOptions().map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <Select
                label={tr("Language")}
                value={values.locale}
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
                label={tr("Timezone")}
                value={values.timezone}
                onChange={update("timezone")}
                error={fieldErrors.timezone}
              >
                {timezoneChoices(values.timezone).map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </Select>
            </div>

            <p className="mt-3 text-xs text-muted"> {tr("Example:")}{" "}
              {(() => {
                try {
                  return new Intl.NumberFormat(values.locale || undefined, {
                    style: "currency",
                    currency: values.currency || "USD",
                  }).format(1234.5);
                } catch {
                  return "1,234.50";
                }
              })()}{" "} {tr("and")}{" "}
              {(() => {
                try {
                  return new Intl.DateTimeFormat(values.locale || undefined, {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                  }).format(new Date(2026, 10, 8));
                } catch {
                  return "08/11/2026";
                }
              })()}
            </p>

            <Button type="submit" size="lg" className="mt-6 w-full"> {tr("Continue")} </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <h1 className="mt-2 font-display text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-text"> {tr("Admin account")} </h1>
            <p className="mt-1.5 text-[15px] text-muted"> {tr("You will sign in with this account.")} </p>

            <div className="mt-7 space-y-4">
              <Input
                label={tr("Full name")}
                autoComplete="name"
                leadingIcon={UserRound}
                value={values.adminName}
                onChange={update("adminName")}
                error={fieldErrors.adminName}
                autoFocus
              />
              <Input
                label={tr("Email")}
                type="email"
                autoComplete="email"
                leadingIcon={Mail}
                value={values.adminEmail}
                onChange={update("adminEmail")}
                error={fieldErrors.adminEmail}
              />
              <div className="space-y-2.5">
                <PasswordInput
                  label={tr("Password")}
                  autoComplete="new-password"
                  leadingIcon={Lock}
                  value={values.adminPassword}
                  onChange={update("adminPassword")}
                  error={fieldErrors.adminPassword}
                />
                <PasswordStrength value={values.adminPassword} />
              </div>
              <PasswordInput
                label={tr("Confirm password")}
                autoComplete="new-password"
                leadingIcon={Lock}
                value={values.confirm}
                onChange={update("confirm")}
                error={fieldErrors.confirm}
              />
            </div>

            <FormError bordered className="mt-4">
              {formError}
            </FormError>

            <div className="mt-6 flex items-center gap-3">
              <Button variant="secondary" size="lg" onClick={goBack}> {tr("Back")} </Button>
              <Button
                type="submit"
                size="lg"
                className="flex-1"
                loading={submitting}
              > {tr("Create workspace")} </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
