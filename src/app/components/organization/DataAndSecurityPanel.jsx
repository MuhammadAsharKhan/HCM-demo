import { useEffect, useState } from "react";
import { formatDate } from "@/lib/format";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import {
  getDataHosting,
  previewRetention,
  runRetention,
  updateSettings,
} from "@/api/settings.api";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { tr } from "@/i18n/translate";

const RETENTION_FIELDS = [
  ["attendanceMonths", "Attendance"],
  ["leaveAttachmentMonths", "Leave attachments"],
  ["faceMonths", "Face templates"],
  ["auditMonths", "Audit log"],
  ["reportMonths", "Problem reports"],
];

// A sub-processor's purpose arrives from the server, so the provider name is
// part of the sentence and needs the same treatment as other server text.
const purposeLabel = (purpose) => {
  const match = /^AI provider:\s*(.+)$/.exec(purpose || "");
  return match
    ? tr("AI provider: {provider}", { provider: match[1] })
    : tr(purpose);
};

const fromSettings = (settings) => ({
  faceRecognitionEnabled: settings.faceRecognitionEnabled === true,
  aiEnabled: settings.aiEnabled === true,
  aiConsentAcknowledged: false,
  privacyVersion: String(settings.privacyVersion ?? 1),
  passwordMinLength: String(settings.passwordMinLength ?? 12),
  passwordBreachCheck: settings.passwordBreachCheck === true,
  passwordExpiryDays: String(settings.passwordExpiryDays ?? 0),
  idleTimeoutMinutes: String(settings.idleTimeoutMinutes ?? 0),
  twoFactorPolicy: settings.twoFactorPolicy || "optional",
  retention: Object.fromEntries(
    RETENTION_FIELDS.map(([key]) => [key, String(settings.retention?.[key] ?? 0)])
  ),
});

export default function DataAndSecurityPanel({ settings, onUpdated }) {
  const [form, setForm] = useState(() => fromSettings(settings));
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const hosting = useResource(() => getDataHosting(), []);
  const preview = useResource(() => previewRetention(), []);

  useEffect(() => setForm(fromSettings(settings)), [settings]);

  const update = (field) => (event) => {
    const { value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      [field]: type === "checkbox" ? checked : value,
    }));
  };

  const updateRetention = (field) => (event) => {
    setForm((previous) => ({
      ...previous,
      retention: { ...previous.retention, [field]: event.target.value },
    }));
  };

  const save = async () => {
    if (saving) return;
    if (form.aiEnabled && !settings.aiConsentAt && !form.aiConsentAcknowledged) {
      toast.error(tr("Acknowledge the AI provider transfer before enabling AI"));
      return;
    }

    setSaving(true);
    try {
      const result = await updateSettings({
        faceRecognitionEnabled: form.faceRecognitionEnabled,
        aiEnabled: form.aiEnabled,
        aiConsentAcknowledged: form.aiConsentAcknowledged,
        privacyVersion: Number(form.privacyVersion),
        passwordMinLength: Number(form.passwordMinLength),
        passwordBreachCheck: form.passwordBreachCheck,
        passwordExpiryDays: Number(form.passwordExpiryDays),
        idleTimeoutMinutes: Number(form.idleTimeoutMinutes),
        twoFactorPolicy: form.twoFactorPolicy,
        retention: Object.fromEntries(
          RETENTION_FIELDS.map(([key]) => [key, Number(form.retention[key])])
        ),
      });
      onUpdated?.(result.settings);
      hosting.reload();
      preview.reload();
      toast.success(tr("Data and security settings saved"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const runNow = async () => {
    if (running) return;
    setRunning(true);
    try {
      const result = await runRetention();
      toast.success(`Retention run: ${result.result.reduce((sum, row) => sum + row.removed, 0)} records removed`);
      preview.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setRunning(false);
    }
  };

  const bumpPrivacyVersion = () => {
    setForm((previous) => ({
      ...previous,
      privacyVersion: String(Number(previous.privacyVersion || 1) + 1),
    }));
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Privacy, AI and face recognition")}</h2>
        <p className="mt-1 text-sm text-muted"> {tr("AI prompts leave this deployment for the configured provider. Face recognition is off unless you enable it.")} </p>

        <div className="mt-4 space-y-4">
          <Checkbox
            label={tr("Enable face recognition and camera check-in")}
            checked={form.faceRecognitionEnabled}
            onChange={update("faceRecognitionEnabled")}
            hint={tr("When off, face routes answer 404 and camera check-in is hidden. Templates already stored are not deleted by this switch.")}
          />

          <div className="rounded-control border border-line p-3">
            <Checkbox
              label={tr("Enable the AI assistant for this company")}
              checked={form.aiEnabled}
              onChange={update("aiEnabled")}
            />
            {settings.aiConsentAt ? (
              <p className="mt-1 text-xs text-muted"> {tr("Provider transfer acknowledged")} {formatDate(settings.aiConsentAt)}.
              </p>
            ) : (
              <Checkbox
                className="mt-2"
                label={tr("I understand that prompts and the records needed to answer them are sent to the AI provider.")}
                checked={form.aiConsentAcknowledged}
                onChange={update("aiConsentAcknowledged")}
              />
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <Input
              label={tr("Privacy notice version")}
              type="number"
              min={1}
              value={form.privacyVersion}
              onChange={update("privacyVersion")}
              hint={tr("Publishing a new version asks every signed-in person to accept again.")}
            />
            <Button type="button" variant="secondary" onClick={bumpPrivacyVersion}> {tr("New version")} </Button>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Authentication policy")}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Select label={tr("Two-factor policy")} value={form.twoFactorPolicy} onChange={update("twoFactorPolicy")}>
            <option value="off">{tr("Off")}</option>
            <option value="optional">{tr("Optional")}</option>
            <option value="required_admin_hr">{tr("Required for Admin and HR")}</option>
            <option value="required_all">{tr("Required for everyone")}</option>
          </Select>
          <Input label={tr("Minimum password length")} type="number" min={8} max={72} value={form.passwordMinLength} onChange={update("passwordMinLength")} />
          <Input label={tr("Password expiry in days (0 = no forced rotation)")} type="number" min={0} max={3650} value={form.passwordExpiryDays} onChange={update("passwordExpiryDays")} />
          <Input label={tr("Idle timeout in minutes (0 = off)")} type="number" min={0} max={1440} value={form.idleTimeoutMinutes} onChange={update("idleTimeoutMinutes")} />
        </div>
        <Checkbox
          className="mt-4"
          label={tr("Check new passwords against an offline list of common passwords")}
          checked={form.passwordBreachCheck}
          onChange={update("passwordBreachCheck")}
        />
      </Card>

      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">{tr("Data retention")}</h2>
            <p className="mt-1 text-sm text-muted">{tr("A zero value means keep. Preview counts before running.")}</p>
          </div>
          <Button type="button" variant="secondary" onClick={runNow} loading={running}> {tr("Run retention")} </Button>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {RETENTION_FIELDS.map(([key, label]) => {
            const item = preview.data?.classes?.find((entry) => entry.key === key);
            return (
              <Input
                key={key}
                label={tr("{label} (months)", { label: tr(label) })}
                type="number"
                min={0}
                max={240}
                value={form.retention[key]}
                onChange={updateRetention(key)}
                hint={item ? `${item.count} record${item.count === 1 ? "" : "s"} would be affected` : undefined}
              />
            );
          })}
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Data and hosting")}</h2>
        <p className="mt-1 text-sm text-muted"> {tr("Hosting region is set by the platform operator. Only configured sub-processors are listed.")} </p>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">{tr("Hosting region")}</dt>
            <dd className="mt-0.5 text-sm font-medium">{hosting.data?.hostingRegion || tr("Not specified")}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{tr("Privacy version")}</dt>
            <dd className="mt-0.5 text-sm font-medium">{settings.privacyVersion}</dd>
          </div>
        </dl>
        <ul className="mt-4 divide-y divide-line text-sm">
          {(hosting.data?.subprocessors || []).map((processor) => (
            <li key={processor.name} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="font-medium">{tr(processor.name)}</span>
              <span className="text-muted">{purposeLabel(processor.purpose)}</span>
            </li>
          ))}
          {(hosting.data?.subprocessors || []).length === 0 ? (
            <li className="py-2 text-muted">{tr("No external sub-processors are configured.")}</li>
          ) : null}
        </ul>
      </Card>

      <div className="flex justify-end">
        <Button type="button" onClick={save} loading={saving}>{tr("Save data and security")}</Button>
      </div>
    </div>
  );
}
