import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import Button from "@/components/ui/Button";
import StatusPill from "@/components/ui/StatusBadge";
import { dashboardSummary } from "@/api/ai.api";
import { useAiAvailability } from "@/hooks/useAiAvailability";
import { SUMMARY_FALLBACK_NOTE } from "@/lib/aiCopy";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

export default function SummaryCard({ filters }) {
  const available = useAiAvailability();
  const unavailable = available === false;
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const filterKey = `${filters.from}|${filters.to}|${filters.departmentId || ""}`;

  // A summary describes one set of filters, so a change drops the old text
  // instead of showing numbers that no longer match the page.
  useEffect(() => {
    setSummary(null);
    setError("");
  }, [filterKey]);

  const run = async () => {
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      const result = await dashboardSummary({
        from: filters.from,
        to: filters.to,
        departmentId: filters.departmentId || undefined,
      });
      setSummary(result);
    } catch {
      // The server already returns the deterministic summary. A failed request
      // leaves the card quiet rather than showing a technical error.
      setError("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-card p-px">
      {/* 1px gradient border; the conic sweep only turns while loading */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-[-45%] dark:opacity-70",
          loading && "animate-spin-slow"
        )}
        style={{ background: "var(--summary-gradient)" }}
      />

      <div className="relative rounded-[19px] bg-surface p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-primary-soft text-link"
              aria-hidden="true"
            >
              <Sparkles className="h-[18px] w-[18px]" />
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-[17px] font-bold text-text"> {tr("Summary")} </h2>
                {summary?.aiGenerated && !unavailable ? (
                  <StatusPill tone="blue" size="sm"> {tr("AI-generated")} </StatusPill>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted"> {tr("Three to five plain lines about the range on this page.")} </p>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={run} loading={loading}>
            <Sparkles className="h-4 w-4" aria-hidden="true" /> {tr("Summarize")} </Button>
        </div>

        {error ? (
          <p className="mt-4 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        {loading && !summary ? (
          <div className="mt-4 space-y-2.5" aria-busy="true">
            <div className="skeleton h-3.5 w-11/12" />
            <div className="skeleton h-3.5 w-9/12" />
            <div className="skeleton h-3.5 w-10/12" />
          </div>
        ) : null}

        {summary && !loading ? (
          <div className="mt-4 space-y-3">
            <ul className="space-y-2.5">
              {(summary.bullets || []).map((bullet) => (
                <li key={bullet} className="flex items-start gap-2.5">
                  <span
                    className="mt-[7px] h-2 w-2 shrink-0 rounded-[2px] bg-primary"
                    aria-hidden="true"
                  />
                  <span className="text-sm text-text">{bullet}</span>
                </li>
              ))}
            </ul>

            {summary.fallback ? (
              <p className="text-xs text-muted">{SUMMARY_FALLBACK_NOTE}</p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
