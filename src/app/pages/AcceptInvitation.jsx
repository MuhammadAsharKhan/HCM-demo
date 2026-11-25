import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "@/components/ui/Button";
import FormError from "@/components/ui/FormError";
import PageLoading from "@/components/ui/PageLoading";
import PasswordInput from "@/components/ui/PasswordInput";
import { acceptInvitation, getInvitation } from "@/api/auth.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useMountedRef } from "@/hooks/useMountedRef";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { tr } from "@/i18n/translate";

export default function AcceptInvitation() {
  useDocumentTitle("Accept invitation");

  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const mountedRef = useMountedRef();

  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [values, setValues] = useState({ password: "", confirmPassword: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(null);

  useEffect(() => {
    let active = true;

    if (!token) {
      setLoading(false);
      setLoadError(
        "Open the invitation link from your email. It contains the token needed to activate your account."
      );
      return () => {
        active = false;
      };
    }

    setLoading(true);
    getInvitation(token)
      .then((result) => {
        if (!active) return;
        setInvitation(result.invitation);
        setLoadError("");
      })
      .catch((failure) => {
        if (!active) return;
        setLoadError(getErrorMessage(failure));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const update = (field) => (event) => {
    const { value } = event.target;
    setValues((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || !invitation) return;

    const nextErrors = {};
    if (!values.password) nextErrors.password = "Choose a password";
    else if (values.password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters";
    }
    if (values.password !== values.confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }

    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const result = await acceptInvitation({
        token,
        password: values.password,
      });
      if (!mountedRef.current) return;
      setAccepted(result);
    } catch (failure) {
      if (!mountedRef.current) return;
      const fields = getFieldErrors(failure);
      if (fields.newPassword && !fields.password) {
        fields.password = fields.newPassword;
      }
      setFieldErrors(fields);
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  };

  if (loading) {
    return <PageLoading label={tr("Checking invitation")} className="py-10" />;
  }

  if (accepted) {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted"> {tr("Account ready")} </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-text"> {tr("Your password is set")} </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {accepted.companyName} {tr("can now sign you in as")}{" "}
            <span className="font-medium text-text">{accepted.email}</span>.
          </p>
        </div>

        <Button as={Link} to="/login" className="w-full"> {tr("Go to sign in")} </Button>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted"> {tr("Account invitation")} </p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-text"> {tr("This invitation cannot be used")} </h1>
        </div>

        <FormError>{loadError}</FormError>

        <Button as={Link} to="/login" variant="secondary" className="w-full"> {tr("Go to sign in")} </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted"> {tr("Account invitation")} </p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-text"> {tr("Choose your password")} </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          {invitation.companyName} {tr("created an account for")}{" "}
          <span className="font-medium text-text">{invitation.email}</span>{tr(". This link works once and then stops working.")} </p>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <PasswordInput
          label={tr("New password")}
          autoComplete="new-password"
          value={values.password}
          onChange={update("password")}
          error={fieldErrors.password}
          hint="At least 8 characters. The company policy may require more."
        />
        <PasswordInput
          label={tr("Confirm new password")}
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={update("confirmPassword")}
          error={fieldErrors.confirmPassword}
        />

        <FormError>{formError}</FormError>

        <Button type="submit" loading={submitting} className="w-full"> {tr("Activate account")} </Button>
      </form>

      <p className="text-xs leading-5 text-muted"> {tr("Already activated?")}{" "}
        <Link to="/login" className="font-medium text-link no-underline"> {tr("Sign in")} </Link>
      </p>
    </div>
  );
}
