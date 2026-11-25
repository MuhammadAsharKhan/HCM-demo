import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, Upload } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import PageLoading from "@/components/ui/PageLoading";
import {
  applyPayrollPreset,
  confirmPayrollRules,
  getPayrollRules,
  importPayrollRules,
  replacePayrollRules,
  updatePayrollRuleSettings,
} from "@/api/payroll.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { tr } from "@/i18n/translate";

const NOT_TAX_ADVICE =
  "This is a configurable example, not tax or legal advice. Verify every rate, threshold and effective date with a qualified local adviser before paying anyone.";

const componentRows = (rows) =>
  (rows || []).map((row) => ({
    code: row.code,
    label: row.label,
    kind: row.kind,
    calculation: row.calculation,
    rate: Number(row.rate ?? 0),
    amount: Number(row.amount ?? 0),
    salaryField: row.salaryField === true,
    employeeField: row.employeeField || "",
    taxTableCode: row.taxTableCode || "",
    taxable: row.taxable !== false,
    employerContribution: row.employerContribution === true,
    appliesTo: row.appliesTo || "all",
    appliesToIds: (row.appliesToIds || []).map(String),
    displayOrder: Number(row.displayOrder ?? 100),
    isActive: row.isActive !== false,
  }));

const tableRows = (rows) =>
  (rows || []).map((row) => ({
    code: row.code,
    name: row.name,
    period: row.period,
    effectiveFrom: row.effectiveFrom,
    brackets: (row.brackets || []).map((bracket) => ({
      from: Number(bracket.from),
      to: bracket.to == null ? null : Number(bracket.to),
      rate: Number(bracket.rate ?? 0),
      fixedAmount: Number(bracket.fixedAmount ?? 0),
    })),
    isActive: row.isActive !== false,
  }));

const contributionRows = (rows) =>
  (rows || []).map((row) => ({
    code: row.code,
    label: row.label,
    basis: row.basis || "basic",
    employeeRate: Number(row.employeeRate ?? 0),
    employerRate: Number(row.employerRate ?? 0),
    employeeFixed: Number(row.employeeFixed ?? 0),
    employerFixed: Number(row.employerFixed ?? 0),
    ceiling: row.ceiling == null ? null : Number(row.ceiling),
    floor: Number(row.floor ?? 0),
    taxable: row.taxable === true,
    isActive: row.isActive !== false,
    displayOrder: Number(row.displayOrder ?? 100),
  }));

const editablePayload = (data) => ({
  prorationRule: data.settings?.prorationRule || "working_days",
  unpaidLeaveRule: data.settings?.unpaidLeaveRule || "per_day",
  components: componentRows(data.components),
  taxTables: tableRows(data.taxTables),
  contributionRules: contributionRows(data.contributionRules),
});

export default function PayrollRules() {
  useDocumentTitle("Payroll rules");
  const { data, loading, error, reload } = useResource(() => getPayrollRules(), []);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [importText, setImportText] = useState("");

  const settings = data?.settings;
  const confirmed = settings?.isConfirmed === true;
  const initial = useMemo(() => (data ? JSON.stringify(editablePayload(data), null, 2) : ""), [data]);

  useEffect(() => {
    if (initial) setText(initial);
  }, [initial]);

  const run = async (work, message) => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      toast.success(message);
      reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const saveSettings = (changes) =>
    run(
      () => updatePayrollRuleSettings(changes),
      "Settings saved. Confirm the new version before creating a draft."
    );

  const saveRules = () => {
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      toast.error(tr("The rules JSON is not valid"));
      return;
    }
    run(
      () => replacePayrollRules(body),
      "Rules saved. Confirm the new version before creating a draft."
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <PageLoading />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <p className="text-sm font-medium">{tr("Payroll rules did not load")}</p>
        <p className="mt-1 text-sm text-muted">{error.message}</p>
        <Button variant="secondary" className="mt-4" onClick={reload}> {tr("Try again")} </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Payroll rules")}
        description={tr("Data-driven pay components, tax tables, contributions and proration. A draft is refused until an Admin confirms the current version.")}
      />

      <Card className="border-warning/40 bg-warning-soft p-4 text-text">
        <div className="flex gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-warning">{tr("Not tax advice")}</p>
            <p className="mt-1 text-sm">{tr(NOT_TAX_ADVICE)}</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{tr("Preset")}</p>
          <p className="mt-1 text-lg font-semibold">{tr(settings?.presetName)}</p>
          <p className="mt-1 text-sm text-muted">{tr("Version")} {settings?.ruleVersion}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {(data.presets || []).map((preset) => (
              <Button
                key={preset.code}
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() =>
                  run(
                    () => applyPayrollPreset(preset.code),
                    "Preset applied. Confirm the rule set before creating a draft."
                  )
                }
              >
                {tr(preset.name)}
              </Button>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{tr("Proration")}</p>
          <select
            aria-label={tr("Proration rule")}
            className="mt-2 h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-[16px]"
            value={settings?.prorationRule || "working_days"}
            onChange={(event) => saveSettings({ prorationRule: event.target.value })}
            disabled={busy}
          >
            <option value="working_days">{tr("Working days")}</option>
            <option value="calendar_days">{tr("Calendar days")}</option>
            <option value="none">{tr("No proration")}</option>
          </select>
          <p className="mt-4 text-xs font-medium uppercase tracking-wide text-muted">{tr("Unpaid leave")}</p>
          <select
            aria-label={tr("Unpaid leave rule")}
            className="mt-2 h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-[16px]"
            value={settings?.unpaidLeaveRule || "per_day"}
            onChange={(event) => saveSettings({ unpaidLeaveRule: event.target.value })}
            disabled={busy}
          >
            <option value="per_day">{tr("Deduct per day")}</option>
            <option value="none">{tr("Do not deduct")}</option>
          </select>
        </Card>

        <Card className={`p-5 ${confirmed ? "border-success/40" : "border-warning/40"}`}>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{tr("Confirmation")}</p>
          <p className="mt-2 flex items-center gap-2 text-sm font-medium">
            {confirmed ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" /> {tr("This version is confirmed")} </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4 text-warning" aria-hidden="true" /> {tr("Confirmation required")} </>
            )}
          </p>
          <p className="mt-1 text-sm text-muted"> {tr("Saving a rule, importing a pack or switching preset bumps the version and clears confirmation. No draft can be created until it is confirmed.")} </p>
          <Button
            className="mt-4"
            disabled={busy || confirmed}
            onClick={() =>
              run(() => confirmPayrollRules(), "Payroll rule set confirmed")
            }
          > {tr("Confirm version")} {settings?.ruleVersion}
          </Button>
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">{tr("Editable rule set")}</h2>
            <p className="mt-1 text-sm text-muted"> {tr("Components, tax brackets and contributions are JSON. The Generic preset contains no statutory deductions; the Pakistan preset is the labelled example.")} </p>
          </div>
          <Button onClick={saveRules} loading={busy}> {tr("Save rule set")} </Button>
        </div>
        <textarea
          className="mt-4 min-h-[420px] w-full rounded-control border border-line-strong bg-surface p-3 font-mono text-[16px] leading-5 lg:text-xs"
          value={text}
          onChange={(event) => setText(event.target.value)}
          spellCheck={false}
          aria-label={tr("Payroll rules JSON")}
        />
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold">{tr("Import a country pack")}</h2>
        <p className="mt-1 text-sm text-muted"> {tr("Paste the JSON format documented in docs/ARCHITECTURE.md. Importing replaces the current rule set and requires a fresh confirmation.")} </p>
        <textarea
          className="mt-3 min-h-[180px] w-full rounded-control border border-line-strong bg-surface p-3 font-mono text-[16px] leading-5 lg:text-xs"
          value={importText}
          onChange={(event) => setImportText(event.target.value)}
          placeholder={tr("{ \"name\": \"Example country pack\", \"prorationRule\": \"working_days\", ... }")}
          spellCheck={false}
          aria-label={tr("Country pack JSON")}
        />
        <Button
          variant="secondary"
          className="mt-3"
          disabled={busy || !importText.trim()}
          onClick={() => {
            let body;
            try {
              body = JSON.parse(importText);
            } catch {
              toast.error(tr("The country pack is not valid JSON"));
              return;
            }
            run(
              () => importPayrollRules(body),
              "Preset imported. Confirm the rule set before creating a draft."
            );
          }}
        >
          <Upload className="h-4 w-4" aria-hidden="true" /> {tr("Import preset")} </Button>
      </Card>
    </div>
  );
}
