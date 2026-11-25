import { useState } from "react";
import { Link } from "react-router-dom";
import { KeyRound, Laptop, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import PageHeader from "@/components/ui/PageHeader";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import {
  disableTwoFactor,
  enableTwoFactor,
  getSessions,
  logoutAll,
  revokeSession,
  setupTwoFactor,
} from "@/api/auth.api";
import { getErrorMessage } from "@/lib/errors";
import { CHANGE_PASSWORD_PATH } from "@/lib/navigation";
import { formatDateTime } from "@/lib/format";
import { tr } from "@/i18n/translate";

const POLICY_LABELS = {
  off: "Off",
  optional: "Optional",
  required_admin_hr: "Required for Admin and HR",
  required_all: "Required for everyone",
};

export default function Security() {
  useDocumentTitle("Security");
  const { user, twoFactor, refreshAccount, logout } = useAuth();
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [busy, setBusy] = useState(false);
  const sessions = useResource(() => getSessions(), []);

  const begin = async () => {
    setBusy(true);
    try {
      setSetup(await setupTwoFactor());
      setCode("");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const enable = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await enableTwoFactor(code.trim());
      setRecoveryCodes(result.recoveryCodes || []);
      setSetup(null);
      setCode("");
      await refreshAccount();
      toast.success(tr("Two-factor authentication enabled"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const disable = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await disableTwoFactor(code.trim());
      setCode("");
      await refreshAccount();
      toast.success(tr("Two-factor authentication disabled"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id) => {
    try {
      await revokeSession(id);
      sessions.reload();
      toast.success(tr("Session signed out"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const signOutAll = async () => {
    try {
      await logoutAll();
      await logout();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Security")}
        description={tr("Protect your account with two-factor authentication and review where you are signed in.")}
      />

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> {tr("Two-factor authentication")} </h2>
            <p className="mt-1 text-sm text-muted"> {tr("Policy:")} {tr(POLICY_LABELS[user?.role === "superadmin" ? "optional" : twoFactor?.policy] || "Optional")}
            </p>
          </div>
          <span className={`rounded-pill px-2.5 py-1 text-xs font-semibold ${user?.twoFactorEnabled ? "bg-success-soft text-success" : "bg-hover text-muted"}`}>
            {tr(user?.twoFactorEnabled ? "Enabled" : "Not enabled")}
          </span>
        </div>

        {recoveryCodes.length > 0 ? (
          <div className="mt-4 rounded-card border border-warning bg-warning-soft p-4">
            <p className="text-sm font-semibold text-warning">{tr("Save these recovery codes now")}</p>
            <p className="mt-1 text-xs text-warning">{tr("Each code works once. They are not shown again.")}</p>
            <div className="mt-3 grid grid-cols-2 gap-1 font-mono text-sm text-text">
              {recoveryCodes.map((entry) => <span key={entry}>{entry}</span>)}
            </div>
          </div>
        ) : null}

        {setup ? (
          <form className="mt-5 space-y-4" onSubmit={enable}>
            <div className="grid gap-4 sm:grid-cols-[180px_1fr] sm:items-center">
              <img src={setup.qrDataUrl} alt={tr("Authenticator QR code")} className="rounded-card border border-line p-2" width="180" height="180" />
              <div>
                <p className="text-sm font-medium">{tr("Scan the QR code, then enter a code.")}</p>
                <p className="mt-1 break-all text-xs text-muted">{tr("Manual key:")} {setup.secret}</p>
                <Input label={tr("Six-digit code")} value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" className="mt-3" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={busy}>{tr("Enable two-factor")}</Button>
              <Button type="button" variant="secondary" onClick={() => setSetup(null)}>{tr("Cancel")}</Button>
            </div>
          </form>
        ) : user?.twoFactorEnabled ? (
          <form className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={disable}>
            <Input label={tr("Authenticator code to disable")} value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" className="sm:w-64" />
            <Button type="submit" variant="secondary" loading={busy} disabled={twoFactor?.required}>{tr("Disable")}</Button>
          </form>
        ) : (
          <div className="mt-5">
            <Button onClick={begin} loading={busy}>
              <KeyRound className="h-4 w-4" aria-hidden="true" /> {tr("Set up two-factor")} </Button>
          </div>
        )}

        {twoFactor?.required && !user?.twoFactorEnabled ? (
          <p className="mt-3 text-xs text-warning">{tr("Your company requires two-factor authentication for your role. Set it up to keep using the workspace.")}</p>
        ) : null}
        <p className="mt-3 text-xs text-muted"> {tr("You can change your password at")} <Link to={CHANGE_PASSWORD_PATH} className="text-link underline underline-offset-4">{tr("Change password")}</Link>.
        </p>
        <p className="mt-1 text-xs text-muted"> {tr("Read the")} <Link to="/consent" className="text-link underline underline-offset-4">{tr("privacy notice and acceptable use")}</Link> {tr("you accepted.")} </p>
      </Card>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <Laptop className="h-4 w-4 text-primary" aria-hidden="true" /> {tr("Active sessions")} </h2>
            <p className="mt-1 text-sm text-muted">{tr("Signing a session out ends its access immediately.")}</p>
          </div>
          <Button variant="secondary" onClick={signOutAll}>{tr("Sign out all devices")}</Button>
        </div>

        {sessions.loading ? (
          <div className="mt-4 skeleton h-20 w-full" aria-busy="true" />
        ) : sessions.error ? (
          <p className="mt-4 text-sm text-muted">{sessions.error.message}</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {(sessions.data?.sessions || []).map((session, index) => (
              // Rotating a refresh token can leave two rows carrying the same
              // session id (and older tokens carry none), so the position is
              // part of the key: React needs it unique, not just stable.
              <li
                key={`${session.id || "session"}-${index}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{session.userAgent || tr("Unknown device")}{session.current ? ` · ${tr("This device")}` : ""}</p>
                  <p className="text-xs text-muted">{formatDateTime(session.lastUsedAt)} · {session.ip || tr("address hidden")}</p>
                </div>
                {!session.current ? (
                  <Button variant="ghost" size="sm" onClick={() => revoke(session.id)}>{tr("Sign out")}</Button>
                ) : null}
              </li>
            ))}
            {(sessions.data?.sessions || []).length === 0 ? <li className="py-3 text-sm text-muted">{tr("No active sessions.")}</li> : null}
          </ul>
        )}
      </Card>
    </div>
  );
}
