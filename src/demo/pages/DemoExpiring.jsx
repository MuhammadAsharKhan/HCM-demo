import { useState } from "react";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import DemoTable from "@/demo/components/DemoTable.jsx";
import WhatsAppShare from "@/demo/components/WhatsAppShare.jsx";
import { getExpiringDocuments, getSites } from "@/demo/opsApi.js";
import { documentShareText } from "@/demo/opsShare.js";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const selectClass =
  "h-11 w-full rounded-control border border-line bg-surface px-3 text-[14px] text-text sm:h-10 sm:w-auto";

const stateOf = (document) => {
  if (document.expired) return tr("Expired");
  if (document.daysLeft === 0) return tr("Expires today");
  return tr("In {days} days", { days: document.daysLeft });
};

const Stat = ({ label, value, tone = "text-text" }) => (
  <Card className="p-3.5">
    <p className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted">
      {tr(label)}
    </p>
    <p className={`mt-1 font-display text-[22px] font-semibold ${tone}`}>
      {value}
    </p>
  </Card>
);

export default function DemoExpiring() {
  useDocumentTitle("Expiring soon");
  const [within, setWithin] = useState(30);
  const [siteId, setSiteId] = useState("");

  const documents = useResource(
    () =>
      getExpiringDocuments({
        within,
        siteId: siteId || undefined,
      }),
    [within, siteId]
  );
  const sites = useResource(() => getSites(), []);

  const rows = documents.data?.documents ?? [];
  const summary = documents.data?.summary;

  const columns = [
    {
      key: "employee",
      label: "Employee",
      render: (document) => (
        <span className="block">
          <span className="block font-semibold">{document.employeeName}</span>
          <span className="block text-[12px] text-muted">
            {document.employeeCode}
          </span>
        </span>
      ),
    },
    {
      key: "label",
      label: "Document",
      render: (document) => tr(document.label),
    },
    {
      key: "site",
      label: "Site",
      render: (document) => document.siteName,
    },
    {
      key: "expiresAt",
      label: "Expiry date",
      render: (document) => formatDate(document.expiresAt),
    },
    {
      key: "daysLeft",
      label: "Status",
      render: (document) => (
        <span
          className={
            document.expired
              ? "font-semibold text-danger"
              : document.daysLeft <= 7
                ? "font-semibold text-warning"
                : "text-text-2"
          }
        >
          {stateOf(document)}
        </span>
      ),
    },
    {
      key: "share",
      label: "Share",
      render: (document) => (
        <WhatsAppShare
          text={documentShareText({
            employeeName: document.employeeName,
            label: tr(document.label),
            expiresAt: formatDate(document.expiresAt),
          })}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={tr("Expiring soon")}
        description={tr(
          "Passports, Emirates IDs, visas and labour cards, soonest first."
        )}
      />

      {summary ? (
        <div className="grid grid-cols-3 gap-2.5">
          <Stat label="Expired" value={summary.expired} tone="text-danger" />
          <Stat label="Within 7 days" value={summary.within7} tone="text-warning" />
          <Stat label="Within 30 days" value={summary.within30} />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 print:hidden">
        <select
          aria-label={tr("Days left")}
          className={selectClass}
          value={within}
          onChange={(event) => setWithin(Number(event.target.value))}
        >
          <option value={7}>{tr("Within 7 days")}</option>
          <option value={30}>{tr("Within 30 days")}</option>
        </select>
        <select
          aria-label={tr("Site")}
          className={selectClass}
          value={siteId}
          onChange={(event) => setSiteId(event.target.value)}
        >
          <option value="">{tr("All sites")}</option>
          {(sites.data?.sites ?? []).map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
      </div>

      {documents.loading ? (
        <p className="text-[13.5px] text-muted">…</p>
      ) : null}
      {documents.error ? (
        <p className="rounded-card border border-line bg-surface p-4 text-[13.5px] text-muted">
          {documents.error}
        </p>
      ) : null}

      <Card className="p-4">
        <DemoTable
          columns={columns}
          rows={rows}
          empty="No documents expire in this window"
        />
      </Card>
    </div>
  );
}
