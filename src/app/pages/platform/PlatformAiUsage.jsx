import { useState } from "react";
import { BarChart3, Download } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DataTable from "@/components/data/DataTable";
import ErrorState from "@/components/ui/ErrorState";
import Input from "@/components/ui/Input";
import PageHeader from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import StatCard from "@/components/ui/StatCard";
import {
  exportAiUsage,
  getAiUsage,
} from "@/api/platform.api";
import { ROLE_LABELS } from "@/config/menus";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatRelative } from "@/lib/format";
import { tr } from "@/i18n/translate";

const FEATURE_LABELS = {
  chat: tr("Chat"),
  summary: tr("Dashboard summary"),
  smart_leave: tr("Smart leave"),
  test: tr("Connection test"),
};

const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (days) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

function BarList({ rows, labelFor }) {
  const max = Math.max(1, ...rows.map((row) => row.count ?? 0));

  if (rows.length === 0) {
    return <p className="text-sm text-muted">{tr("No use in this range.")}</p>;
  }

  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="truncate">{labelFor(row)}</span>
            <span className="shrink-0 tabular-nums text-muted">{row.count}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-pill bg-hover">
            <div
              className="h-full rounded-pill bg-primary"
              style={{ width: `${Math.round(((row.count ?? 0) / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const labelForProvider = (row) => row.provider;
const labelForModel = (row) => row.model;
const labelForFeature = (row) => FEATURE_LABELS[row.feature] ?? row.feature;
const labelForRole = (row) => tr(ROLE_LABELS[row.role] ?? row.role);

const TOP_USER_COLUMNS = [
  { key: "name", header: tr("User") },
  {
    key: "role",
    header: tr("Role"),
    render: (row) => tr(ROLE_LABELS[row.role] ?? row.role),
  },
  { key: "count", header: tr("Requests") },
  { key: "failures", header: tr("Failures") },
  {
    key: "lastUsed",
    header: tr("Last used"),
    render: (row) => (row.lastUsed ? formatRelative(row.lastUsed) : "-"),
    priority: 3,
  },
];

const ERROR_COLUMNS = [
  { key: "code", header: tr("Reason code") },
  { key: "count", header: tr("Requests") },
];

export default function PlatformAiUsage() {
  const [range, setRange] = useState("30d");
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(today());
  const [exporting, setExporting] = useState(false);

  const params = range === "custom" ? { range, from, to } : { range };
  const { data, loading, error, reload } = useResource(
    () => getAiUsage(params),
    [range, from, to]
  );

  const download = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await exportAiUsage(params);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "ai-usage.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setExporting(false);
    }
  };

  const totals = data?.totals;
  const dayMax = Math.max(
    1,
    ...(data?.perDay ?? []).map((row) => row.count ?? 0)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("AI usage")}
        description={tr("Consumption totals only. Prompts, answers, tool arguments and tool results are never stored or shown.")}
        actions={
          <Button
            variant="secondary"
            onClick={download}
            loading={exporting}
            disabled={!data}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> {tr("Export CSV")} </Button>
        }
      />

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:items-end">
          <Select
            label={tr("Date range")}
            value={range}
            onChange={(event) => setRange(event.target.value)}
          >
            <option value="today">{tr("Today")}</option>
            <option value="7d">{tr("Last 7 days")}</option>
            <option value="30d">{tr("Last 30 days")}</option>
            <option value="month">{tr("This month")}</option>
            <option value="custom">{tr("Custom")}</option>
          </Select>

          {range === "custom" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={tr("From")}
                type="date"
                value={from}
                max={to}
                onChange={(event) => setFrom(event.target.value)}
              />
              <Input
                label={tr("To")}
                type="date"
                value={to}
                min={from}
                max={today()}
                onChange={(event) => setTo(event.target.value)}
              />
            </div>
          ) : (
            <p className="pb-2 text-sm text-muted">
              {data
                ? `${tr("{from} to {to}", {
                    from: data.range.from,
                    to: data.range.to,
                  })} · ${tr("{count} days", { count: data.range.days })}`
                : tr("Loading the range")}
            </p>
          )}
        </div>
      </Card>

      {error ? (
        <ErrorState
          title={tr("Usage did not load")}
          message={error}
          onRetry={reload}
        />
      ) : loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="skeleton h-28" />
          ))}
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={tr("Total requests")}
              value={totals.total}
              hint={tr("{count} successful", { count: totals.successful })}
              icon={BarChart3}
            />
            <StatCard
              label={tr("Failed requests")}
              value={totals.failed}
              hint={tr("Sanitized reason codes below")}
            />
            <StatCard
              label={tr("Average latency")}
              value={`${totals.averageLatencyMs} ms`}
              hint={tr("Across every feature")}
            />
            <StatCard
              label={tr("Tokens")}
              value={totals.tokensIn + totals.tokensOut}
              hint={tr("{input} in · {output} out", {
                input: totals.tokensIn,
                output: totals.tokensOut,
              })}
            />
          </section>

          <Card className="p-5">
            <h2 className="text-base font-semibold tracking-tight"> {tr("Requests per day")} </h2>
            <div className="mt-4 flex h-48 items-end gap-1.5 overflow-x-auto">
              {data.perDay.length === 0 ? (
                <p className="text-sm text-muted">{tr("No use in this range.")}</p>
              ) : (
                data.perDay.map((row) => (
                  <div
                    key={row.date}
                    className="flex min-w-[8px] flex-1 flex-col items-center justify-end gap-1"
                    title={`${row.date}: ${row.count} (${row.failed} failed)`}
                  >
                    <span className="text-[10px] tabular-nums text-muted">
                      {row.count}
                    </span>
                    <div
                      className="w-full rounded-t-[3px] bg-primary"
                      style={{
                        height: `${Math.max(4, Math.round((row.count / dayMax) * 150))}px`,
                      }}
                    />
                  </div>
                ))
              )}
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="text-base font-semibold tracking-tight"> {tr("By provider")} </h2>
              <div className="mt-4">
                <BarList rows={data.byProvider} labelFor={labelForProvider} />
              </div>
            </Card>
            <Card className="p-5">
              <h2 className="text-base font-semibold tracking-tight"> {tr("By model")} </h2>
              <div className="mt-4">
                <BarList rows={data.byModel} labelFor={labelForModel} />
              </div>
            </Card>
            <Card className="p-5">
              <h2 className="text-base font-semibold tracking-tight"> {tr("By feature")} </h2>
              <div className="mt-4">
                <BarList rows={data.byFeature} labelFor={labelForFeature} />
              </div>
            </Card>
            <Card className="p-5">
              <h2 className="text-base font-semibold tracking-tight"> {tr("By role")} </h2>
              <div className="mt-4">
                <BarList rows={data.byRole} labelFor={labelForRole} />
              </div>
            </Card>
          </div>

          <section>
            <h2 className="mb-2 text-base font-semibold tracking-tight"> {tr("Top users")} </h2>
            <DataTable
              columns={TOP_USER_COLUMNS}
              rows={data.topUsers}
              getRowId={(row) => String(row.userId)}
              empty={{
                title: tr("No usage yet"),
                description: tr("Requests appear here once the assistant is used."),
              }}
            />
          </section>

          <section>
            <h2 className="mb-2 text-base font-semibold tracking-tight"> {tr("Error breakdown")} </h2>
            <DataTable
              columns={ERROR_COLUMNS}
              rows={data.errors}
              getRowId={(row) => row.code}
              empty={{
                title: tr("No failures"),
                description: tr("Every request in this range succeeded."),
              }}
            />
          </section>
        </>
      )}
    </div>
  );
}
