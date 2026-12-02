import { Check, Circle } from "lucide-react";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { getOnboarding } from "@/demo/opsApi.js";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const STEP_LABELS = {
  contract: "Contract signed",
  emirates_id: "Emirates ID copied",
  visa: "Visa stamped",
  medical: "Medical check",
  uniform: "Uniform issued",
  site_induction: "Site induction",
  bank_details: "Bank details",
};

export default function DemoOnboarding() {
  useDocumentTitle("Onboarding");
  const { data, loading, error } = useResource(() => getOnboarding(), []);
  const entries = data?.entries ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title={tr("Onboarding")}
        description={tr(
          "New joiners, their site and the checks still to finish."
        )}
      />

      {loading ? <p className="text-[13.5px] text-muted">…</p> : null}
      {error ? (
        <p className="rounded-card border border-line bg-surface p-4 text-[13.5px] text-muted">
          {error}
        </p>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-2">
        {entries.map((entry) => {
          const percent = entry.total
            ? Math.round((entry.completed / entry.total) * 100)
            : 0;
          return (
            <Card key={entry.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-text">
                    {entry.employeeName}
                  </p>
                  <p className="text-[12.5px] text-muted">
                    {entry.employeeCode} · {entry.siteName}
                  </p>
                </div>
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11.5px] font-semibold text-link">
                  {tr("Completed {done} of {total}", {
                    done: entry.completed,
                    total: entry.total,
                  })}
                </span>
              </div>

              <p className="mt-2 text-[12.5px] text-muted">
                {tr("Started {date}", { date: formatDate(entry.startDate) })}
                {" · "}
                {tr("Onboarding checklist")}
              </p>

              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-track">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${percent}%` }}
                />
              </div>

              <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {entry.items.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center gap-1.5 text-[13px]"
                  >
                    {item.done ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-success"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-4 w-4 shrink-0 text-muted"
                        aria-hidden="true"
                      />
                    )}
                    <span className={item.done ? "text-text" : "text-muted"}>
                      {tr(STEP_LABELS[item.key] ?? item.key)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
