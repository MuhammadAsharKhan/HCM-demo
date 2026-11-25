import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarPlus, Clock, Users } from "lucide-react";
import toast from "react-hot-toast";
import ScheduleMeetingModal from "@/components/meetings/ScheduleMeetingModal";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ErrorState from "@/components/ui/ErrorState";
import Modal from "@/components/ui/Modal";
import PageLoading from "@/components/ui/PageLoading";
import StatusPill from "@/components/ui/StatusBadge";
import Textarea from "@/components/ui/Textarea";
import {
  cancelMeeting,
  downloadMeetingCalendar,
  endMeeting,
  getMeeting,
  rsvpMeeting,
} from "@/api/meetings.api";
import { useAuth } from "@/hooks/useAuth";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatTime } from "@/lib/format";
import { countdownText, joinLabel, minutesInRoom } from "@/lib/meetingTime";
import { meetingTimeLabels } from "@/lib/meetingTime";
import { tr } from "@/i18n/translate";

const GROUPS = [
  { key: "accepted", label: "Accepted" },
  { key: "pending", label: "Pending" },
  { key: "declined", label: "Declined" },
  { key: "observer", label: "Observers" },
];

const groupOf = (participant) =>
  participant.kind === "observer" ? "observer" : participant.rsvp;

export default function MeetingDetail() {
  useDocumentTitle("Meeting");
  const { id } = useParams();
  const { user } = useAuth();
  const timeZone = useCompanyTimeZone();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useResource(
    () => getMeeting(id),
    [id]
  );
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data?.meeting || data.meeting.canJoin) return undefined;
    const timer = window.setInterval(() => reload(), 30000);
    return () => window.clearInterval(timer);
  }, [data?.meeting?.canJoin, reload]);

  const meeting = data?.meeting;
  const meetingTimes = meeting ? meetingTimeLabels(meeting, timeZone) : null;

  const respond = async (response) => {
    try {
      await rsvpMeeting(id, response);
      toast.success(
        tr(response === "accepted" ? "Invitation accepted" : "Invitation declined")
      );
      reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  const addToCalendar = async () => {
    try {
      const response = await downloadMeetingCalendar(id);
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "meeting.ics";
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await cancelMeeting(id, reason);
      toast.success(tr("Meeting cancelled"));
      setCancelOpen(false);
      reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const end = async () => {
    try {
      await endMeeting(id);
      toast.success(tr("Meeting ended"));
      reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  if (loading && !meeting) return <PageLoading />;
  if (error) {
    return (
      <ErrorState
        title={tr("Meeting did not load")}
        message={error}
        onRetry={reload}
      />
    );
  }
  if (!meeting) return null;

  const grouped = GROUPS.map((group) => ({
    ...group,
    people: meeting.participants.filter((person) => groupOf(person) === group.key),
  }));

  return (
    <div className="space-y-6">
      <Link
        to="/meetings"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-link"
      >
        <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {tr("All meetings")} </Link>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold">{meeting.title}</h1>
              <StatusPill status={meeting.effectiveStatus} />
            </div>
            <p className="mt-2 flex items-center gap-2 text-sm text-text-2">
              <Clock className="h-4 w-4" aria-hidden="true" /> {tr("Your time:")} {meetingTimes.viewer} - {meeting.durationMinutes} {tr("min")} <span className="text-muted">({countdownText(meeting)})</span>
            </p>
            <p className="mt-1 text-sm text-muted"> {tr("Company time:")} {meetingTimes.company}
            </p>
            <div className="mt-2 flex items-center gap-2 text-sm text-muted">
              <Avatar user={{ name: meeting.organizerName }} size="sm" />
              {meeting.organizerName || "Organizer"}
            </div>
            {meeting.description ? (
              <p className="mt-3 whitespace-pre-line text-sm text-text-2">
                {meeting.description}
              </p>
            ) : null}
            {meeting.cancelReason ? (
              <p className="mt-3 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger"> {tr("Cancelled:")} {meeting.cancelReason}
              </p>
            ) : null}
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            {meeting.canJoin ? (
              <Button onClick={() => navigate(`/meetings/${id}/room`)}> {tr("Join meeting")} </Button>
            ) : (
              <span className="self-center text-xs text-muted">
                {joinLabel(meeting, new Date(), timeZone)}
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={addToCalendar}>
              <CalendarPlus className="h-4 w-4" aria-hidden="true" /> {tr("Add to calendar")} </Button>
            {meeting.canManage ? (
              <>
                <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}> {tr("Edit")} </Button>
                <Button variant="danger" size="sm" onClick={() => setCancelOpen(true)}> {tr("Cancel")} </Button>
                <Button variant="secondary" size="sm" onClick={end}> {tr("End")} </Button>
              </>
            ) : null}
          </div>
        </div>

        {meeting.canRsvp ? (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-line-soft pt-4">
            <Button size="sm" onClick={() => respond("accepted")}> {tr("Accept")} </Button>
            <Button size="sm" variant="secondary" onClick={() => respond("declined")}> {tr("Decline")} </Button>
            <span className="self-center text-xs text-muted"> {tr("Your response:")} {tr(meeting.viewerRsvp || "pending")}
            </span>
          </div>
        ) : null}
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="font-display text-base font-bold">{tr("Who is coming")}</h2>
        </div>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {grouped.map((group) => (
            <div key={group.key}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                {tr(group.label)} ({group.people.length})
              </p>
              <ul className="mt-2 space-y-2">
                {group.people.map((person) => (
                  <li key={person.userId} className="flex items-center gap-2 text-sm">
                    <Avatar user={person} size="sm" />
                    <span className="min-w-0 flex-1 truncate">{person.name}</span>
                    {person.inRoom ? (
                      <span className="text-xs text-success">{tr("In the room")}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      {meeting.canManage &&
      ["ended", "cancelled"].includes(meeting.effectiveStatus) ? (
        <Card className="p-5">
          <h2 className="font-display text-base font-bold">{tr("Attendance")}</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-line-soft text-xs text-muted">
                  <th className="py-2">{tr("Name")}</th>
                  <th className="py-2">{tr("Joined")}</th>
                  <th className="py-2 text-end">{tr("Minutes")}</th>
                </tr>
              </thead>
              <tbody>
                {meeting.participants.map((person) => (
                  <tr key={person.userId} className="border-b border-line-soft">
                    <td className="py-2">{person.name}</td>
                    <td className="py-2">
                      {person.joinedAt ? formatTime(person.joinedAt, timeZone) : "-"}
                    </td>
                    <td className="py-2 text-end">
                      {minutesInRoom(person.totalSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <ScheduleMeetingModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={reload}
        role={user?.role}
        meeting={meeting}
      />

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={tr("Cancel meeting")}
        intent="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelOpen(false)}> {tr("Back")} </Button>
            <Button variant="danger" onClick={cancel} loading={busy}> {tr("Cancel meeting")} </Button>
          </>
        }
      >
        <Textarea
          label={tr("Reason")}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          hint="Everyone invited receives this reason."
        />
      </Modal>
    </div>
  );
}
