import { useEffect, useState } from "react";
import { KeyRound, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ErrorState from "@/components/ui/ErrorState";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import PageHeader from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import StatusPill from "@/components/ui/StatusBadge";
import Switch from "@/components/ui/Switch";
import {
  getPlatformAiSettings,
  removeProviderKey,
  saveProviderKey,
  testAiConnection,
  updatePlatformAiSettings,
} from "@/api/platform.api";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const PROVIDERS = ["gemini", "groq", "xai"];
const PROVIDER_LABELS = { gemini: tr("Gemini"), groq: tr("Groq"), xai: "xAI" };

const STATUS_TONE = {
  valid: "success",
  rate_limited: "warning",
  cooling_down: "warning",
  invalid: "danger",
  not_set: "neutral",
};

const STATUS_LABEL = {
  valid: tr("Valid"),
  rate_limited: tr("Rate limited"),
  cooling_down: tr("Cooling down"),
  invalid: tr("Invalid"),
  not_set: tr("Not set"),
};

const limitsOf = (settings) => ({
  perHour: String(settings.limits.perHour),
  perDay: String(settings.limits.perDay),
  maxModelCalls: String(settings.limits.maxModelCalls),
});

export default function PlatformAiSettings() {
  const { data, loading, error, reload, setData } = useResource(
    getPlatformAiSettings,
    []
  );
  const mountedRef = useMountedRef();
  const [form, setForm] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [keyBusy, setKeyBusy] = useState("");
  const [testing, setTesting] = useState("");
  const [removeTarget, setRemoveTarget] = useState(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!data) return;
    setForm({
      enabled: data.enabled,
      disabledReason: data.disabledReason ?? "",
      defaultProvider: data.defaultProvider,
      models: { ...data.models },
      limits: limitsOf(data),
    });
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-48" />
        <div className="skeleton h-64" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title={tr("AI settings did not load")}
        message={error}
        onRetry={reload}
      />
    );
  }

  if (!form) return null;

  const update = (field) => (event) => {
    const { value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      [field]: type === "checkbox" ? checked : value,
    }));
  };

  const updateModel = (provider) => (event) => {
    const { value } = event.target;
    setForm((previous) => ({
      ...previous,
      models: { ...previous.models, [provider]: value },
    }));
  };

  const updateLimit = (field) => (event) => {
    const { value } = event.target;
    setForm((previous) => ({
      ...previous,
      limits: { ...previous.limits, [field]: value },
    }));
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError("");
    setSaving(true);

    try {
      const saved = await updatePlatformAiSettings({
        enabled: form.enabled,
        disabledReason: form.disabledReason,
        defaultProvider: form.defaultProvider,
        models: form.models,
        limits: {
          perHour: Number(form.limits.perHour),
          perDay: Number(form.limits.perDay),
          maxModelCalls: Number(form.limits.maxModelCalls),
        },
      });
      if (!mountedRef.current) return;
      setData(saved);
      toast.success(tr("AI settings saved"));
    } catch (failure) {
      if (mountedRef.current) setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const saveKey = async (provider) => {
    const key = (drafts[provider] ?? "").trim();
    if (key.length < 8) {
      toast.error(tr("Paste the full provider key."));
      return;
    }

    setKeyBusy(provider);
    try {
      const saved = await saveProviderKey(provider, key);
      if (!mountedRef.current) return;
      setData(saved);
      setDrafts((previous) => ({ ...previous, [provider]: "" }));
      toast.success(tr("Provider key saved"));
    } catch (failure) {
      if (mountedRef.current) toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setKeyBusy("");
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    const provider = removeTarget;
    setRemoveTarget(null);
    setKeyBusy(provider);
    try {
      const saved = await removeProviderKey(provider);
      if (!mountedRef.current) return;
      setData(saved);
      toast.success(tr("Provider key removed"));
    } catch (failure) {
      if (mountedRef.current) toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setKeyBusy("");
    }
  };

  const testConnection = async (provider) => {
    setTesting(provider);
    try {
      const result = await testAiConnection(provider);
      if (!mountedRef.current) return;
      if (result.ok) {
        toast.success(`Connection OK · ${result.latencyMs} ms`);
      } else {
        toast.error(
          result.message ||
            "The connection test failed. Check the key and try again."
        );
      }
    } catch (failure) {
      if (mountedRef.current) toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setTesting("");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("AI settings")}
        description={tr("Provider, model, limits and keys for every company workspace. Changes apply immediately.")}
      />

      {data.encryptionAvailable ? null : (
        <FormError bordered> {tr("Secure key storage is not enabled on this server, so provider keys cannot be saved. The rest of the assistant settings still work.")} </FormError>
      )}

      <form className="space-y-6" onSubmit={saveSettings} noValidate>
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold tracking-tight"> {tr("Master switch")} </h2>
              <p className="mt-1 text-sm text-muted"> {tr("When off, every company role keeps working without the assistant. Nobody but you sees the reason.")} </p>
            </div>
            <Switch
              label={form.enabled ? tr("Assistant on") : tr("Assistant off")}
              checked={form.enabled}
              onChange={update("enabled")}
            />
          </div>

          <div className="mt-4 max-w-xl">
            <Input
              label={tr("Reason shown only to you")}
              value={form.disabledReason}
              onChange={update("disabledReason")}
              hint={tr("Optional. Stored with the setting and never returned to a company role.")}
              maxLength={200}
              disabled={form.enabled}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-base font-semibold tracking-tight"> {tr("Provider and models")} </h2>
          <p className="mt-1 text-sm text-muted"> {tr("One default provider answers a request. A model name outside the list is allowed when it matches the provider's naming rules.")} </p>

          <div className="mt-4 max-w-sm">
            <Select
              label={tr("Default provider")}
              value={form.defaultProvider}
              onChange={update("defaultProvider")}
            >
              {PROVIDERS.map((provider) => (
                <option key={provider} value={provider}>
                  {PROVIDER_LABELS[provider]}
                </option>
              ))}
            </Select>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            {PROVIDERS.map((provider) => (
              <div key={provider}>
                <Input
                  label={tr("{provider} model", {
                    provider: tr(PROVIDER_LABELS[provider]),
                  })}
                  value={form.models[provider] ?? ""}
                  onChange={updateModel(provider)}
                  list={`models-${provider}`}
                  spellCheck={false}
                  autoComplete="off"
                />
                <datalist id={`models-${provider}`}>
                  {(data.modelAllowlist?.[provider] ?? []).map((model) => (
                    <option key={model} value={model} />
                  ))}
                </datalist>
                <p className="mt-1 text-xs text-muted">
                  {(data.modelAllowlist?.[provider] ?? []).slice(0, 3).join(", ")}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Input
              label={tr("Requests per user per hour")}
              type="number"
              min={1}
              max={500}
              value={form.limits.perHour}
              onChange={updateLimit("perHour")}
            />
            <Input
              label={tr("Requests per user per day")}
              type="number"
              min={1}
              max={5000}
              value={form.limits.perDay}
              onChange={updateLimit("perDay")}
            />
            <Input
              label={tr("Model calls per request")}
              type="number"
              min={1}
              max={12}
              value={form.limits.maxModelCalls}
              onChange={updateLimit("maxModelCalls")}
            />
          </div>

          <FormError>{formError}</FormError>

          <Button type="submit" className="mt-4" loading={saving}> {tr("Save settings")} </Button>
        </Card>
      </form>

      <Card className="p-6">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-link" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight"> {tr("Provider keys")} </h2>
        </div>
        <p className="mt-1 text-sm text-muted"> {tr("Keys are write-only. This page shows a masked label, the source and the health. A full key is never returned, logged or audited.")} </p>

        <div className="mt-5 space-y-4">
          {data.providers.map((provider) => (
            <div
              key={provider.name}
              className="rounded-card border border-line bg-surface-sunken p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">
                    {PROVIDER_LABELS[provider.name]}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {provider.source === "none"
                      ? tr("No key configured")
                      : `${provider.maskedKey || "Environment key"} · ${provider.source}`}
                    {provider.addedAt
                      ? ` · added ${formatDate(provider.addedAt)}`
                      : ""}
                  </p>
                </div>
                <StatusPill
                  tone={STATUS_TONE[provider.status] ?? "neutral"}
                >
                  {STATUS_LABEL[provider.status] ?? provider.status}
                </StatusPill>
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <Input
                    label={tr("New {provider} key", {
                      provider: tr(PROVIDER_LABELS[provider.name]),
                    })}
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={drafts[provider.name] ?? ""}
                    onChange={(event) =>
                      setDrafts((previous) => ({
                        ...previous,
                        [provider.name]: event.target.value,
                      }))
                    }
                    placeholder={tr("Paste the key")}
                    disabled={!data.encryptionAvailable}
                  />
                </div>
                <Button
                  variant="secondary"
                  loading={keyBusy === provider.name}
                  disabled={!data.encryptionAvailable}
                  onClick={() => saveKey(provider.name)}
                >
                  {provider.source === "database" ? tr("Replace") : tr("Save key")}
                </Button>
                <Button
                  variant="ghost"
                  loading={testing === provider.name}
                  onClick={() => testConnection(provider.name)}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" /> {tr("Test")} </Button>
                {provider.source === "database" ? (
                  <Button
                    variant="ghost"
                    disabled={!data.encryptionAvailable}
                    onClick={() => setRemoveTarget(provider.name)}
                  > {tr("Remove")} </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
        title={tr("Remove this provider key?")}
        description={tr("The workspace falls back to an environment key when one exists, then the assistant becomes unavailable.")}
        confirmLabel={tr("Remove key")}
      />
    </div>
  );
}
