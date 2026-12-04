import Checkbox from "@/components/ui/Checkbox";
import Progress from "@/components/ui/Progress";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const completionNote = (item) => {
  if (!item.completed) {
    return item.automatic !== "none"
      ? tr("Completes from the employee's own records")
      : "";
  }
  if (item.completionSource === "automatic") return tr("Completed automatically");
  if (item.completedByName && item.completedAt) {
    return tr("Completed by {name} on {date}", {
      name: item.completedByName,
      date: formatDate(String(item.completedAt).slice(0, 10)),
    });
  }
  return tr("Completed");
};

export default function OnboardingChecklist({
  checklist,
  canEdit = false,
  onToggle,
  busyId = null,
}) {
  const items = checklist?.items ?? [];
  const progress = checklist?.progress ?? { completed: 0, total: 0 };

  return (
    <div className="space-y-4">
      <Progress
        value={progress.completed}
        max={progress.total}
        label={tr("Onboarding progress")}
        hint={tr("{completed} of {total}", {
          completed: progress.completed,
          total: progress.total,
        })}
      />

      {items.length === 0 ? (
        <p className="text-sm text-muted">
          {tr("No onboarding checklist has been started for this employee.")}
        </p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {items.map((item) => {
            const manual = item.automatic === "none";
            const note = completionNote(item);
            return (
              <li key={item.id} className="py-1.5">
                <Checkbox
                  label={tr(item.title)}
                  checked={item.completed}
                  disabled={!canEdit || !manual || busyId === item.id}
                  onChange={(event) => onToggle?.(item, event.target.checked)}
                />
                {note ? <p className="ps-8 text-xs text-muted">{note}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
