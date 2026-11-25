import { tr } from "@/i18n/translate";
const readableJson = (value) => {
  if (value === null || value === undefined) return "None";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Not readable";
  }
};

function JsonBlock({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted">{label}</p>
      <pre
        data-allow-scroll="audit json"
        className="mt-1 max-h-64 overflow-auto rounded-control border border-line bg-background p-3 text-xs leading-relaxed"
      >
        {readableJson(value)}
      </pre>
    </div>
  );
}

export default function AuditDetails({ log }) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted"> {tr("Entity id:")} <span className="font-mono">{log.entityId || "-"}</span>
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        <JsonBlock label={tr("Before")} value={log.before} />
        <JsonBlock label={tr("After")} value={log.after} />
      </div>
    </div>
  );
}
