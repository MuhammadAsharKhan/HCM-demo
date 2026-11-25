import { Link } from "react-router-dom";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { meetingTimeLabels } from "@/lib/meetingTime";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

export function LiveMeetingBanner({ summary, className }) {
  const meeting = summary?.nextMeeting;
  if (!meeting || meeting.effectiveStatus !== "live") return null;

  return (
    <div
      role="status"
      className={cn(
        "mb-5 flex items-center gap-3 rounded-[12px] bg-success-soft py-2.5 ps-4 pe-3 text-text",
        className
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-success animate-dot-pulse motion-reduce:animate-none" />
        <span className="relative h-2 w-2 rounded-full bg-success" />
      </span>
      <span className="min-w-0 flex-1 text-[14.5px] font-[550]">
        <strong>{meeting.title}</strong> {tr("is live now")} </span>
      <Button as={Link} to={`/meetings/${meeting.id}/room`} size="sm"> {tr("Join")} </Button>
    </div>
  );
}

export default function NextMeetingCard({
  summary,
  loading = false,
  error = "",
  onRetry,
}) {
  const timeZone = useCompanyTimeZone();
  const meeting = summary?.nextMeeting;

  return (
    <Card className="flex flex-col gap-1 p-5">
      <p className="text-[13.5px] text-muted">{tr("Next meeting")}</p>

      {loading ? (
        <div className="mt-1 space-y-2" aria-busy="true">
          <div className="skeleton h-6 w-3/4" />
          <div className="skeleton h-3.5 w-full" />
        </div>
      ) : null}

      {!loading && error ? (
        <div role="alert">
          <p className="mt-1 text-sm text-danger">{error.message}</p>
          {onRetry ? (
            <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}> {tr("Try again")} </Button>
          ) : null}
        </div>
      ) : null}

      {!loading && !error && meeting ? (
        <>
          <Link
            to={`/meetings/${meeting.id}`}
            className="mt-1 inline-flex min-h-11 items-center text-[20px] font-[650] leading-tight tracking-[-0.02em] text-text no-underline hover:text-primary lg:min-h-0"
          >
            {meeting.title}
          </Link>
          <p className="text-[13.5px] text-muted">
            {meetingTimeLabels(meeting, timeZone).viewer}{tr(", hosted by")}{" "}
            {meeting.organizerName || "the organizer"}
          </p>
          <p className="text-xs text-muted"> {tr("Company time:")} {meetingTimeLabels(meeting, timeZone).company}
          </p>
          <Button as={Link} to="/meetings" variant="secondary" className="mt-3.5 self-start"> {tr("All meetings")} </Button>
        </>
      ) : null}

      {!loading && !error && !meeting ? (
        <p className="mt-1 text-sm text-muted">{tr("No meeting is scheduled.")}</p>
      ) : null}
    </Card>
  );
}
