import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";

const nameOf = (message, perspective) => {
  if (message.authorRole === "superadmin") return "Platform team";
  if (perspective === "reporter") return "You";
  return message.authorName || "Reporter";
};

export default function ReportThread({
  messages = [],
  perspective = "reporter",
  timeZone,
  emptyText = "No replies yet.",
}) {
  if (messages.length === 0) {
    return <p className="text-sm text-muted">{emptyText}</p>;
  }

  return (
    <ol className="space-y-3">
      {messages.map((message) => {
        const mine =
          (message.authorRole === "reporter") === (perspective === "reporter");

        return (
          <li
            key={message.id || `${message.authorRole}-${message.createdAt}`}
            className={cn("flex", mine ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[88%] rounded-card px-3.5 py-2.5",
                mine ? "bg-primary-soft" : "bg-mist"
              )}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-[12.5px] font-semibold text-text">
                  {nameOf(message, perspective)}
                </p>
                <time className="text-[11.5px] text-muted">
                  {formatDateTime(message.createdAt, timeZone || undefined)}
                </time>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-text-2">
                {message.text}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
