import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarClock, Plus, Video } from "lucide-react";
import toast from "react-hot-toast";
import RequestMeetingModal from "@/components/meetings/RequestMeetingModal";
import ScheduleMeetingModal from "@/components/meetings/ScheduleMeetingModal";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import Modal from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import Pagination from "@/components/ui/Pagination";
import StatusPill from "@/components/ui/StatusBadge";
import Tabs from "@/components/ui/Tabs";
import Textarea from "@/components/ui/Textarea";
import { getMeetingSummary, listMeetings } from "@/api/meetings.api";
import {
  acceptMeetingRequest,
  cancelMeetingRequest,
  declineMeetingRequest,
  listMeetingRequests,
} from "@/api/meetingRequests.api";
import { useAuth } from "@/hooks/useAuth";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { countdownText, joinLabel } from "@/lib/meetingTime";
import { meetingTimeLabels } from "@/lib/meetingTime";
import { tr } from "@/i18n/translate";

const TABS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "live", label: "Live now" },
  { id: "past", label: "Past" },
  { id: "requests", label: "Requests" },
];

const statusOf = (meeting) => {
  if (meeting.effectiveStatus === "cancelled") return "cancelled";
  if (meeting.effectiveStatus === "ended") return "ended";
  if (meeting.effectiveStatus === "live") return "live";
  return "scheduled";
};

function RequestActions({ request, onChanged }) {
  const [accepting, setAccepting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [comment, setComment] = useState("");
  const [title, setTitle] = useState(`Meeting with ${request.requesterName}`);
  const [busy, setBusy] = useState(false);
  const slot = request.preferredSlots?.[0];

  const accept = async () => {
    if (!slot) return;
    setBusy(true);
    try {
      await acceptMeetingRequest(request.id, {
        startsAt: slot.startsAt,
        durationMinutes: slot.durationMinutes,
        title,
        comment,
      });
      toast.success(tr("Meeting scheduled"));
      setAccepting(false);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    setBusy(true);
    try {
      await declineMeetingRequest(request.id, comment);
      toast.success(tr("Request declined"));
      setDeclining(false);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button size="sm" onClick={() => setAccepting(true)}> {tr("Accept and schedule")} </Button>
      <Button size="sm" variant="secondary" onClick={() => setDeclining(true)}> {tr("Decline")} </Button>

      <Modal
        open={accepting}
        onClose={() => setAccepting(false)}
        title={tr("Accept and schedule")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAccepting(false)}> {tr("Back")} </Button>
            <Button onClick={accept} loading={busy}> {tr("Schedule meeting")} </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-muted"> {tr("Proposed slot:")} {formatDateTime(slot?.startsAt)} {tr("for")}{" "}
            {slot?.durationMinutes} {tr("minutes.")} </p>
          <input
            className="h-12 w-full rounded-control bg-surface-sunken px-3.5 text-[16px]"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label={tr("Meeting title")}
          />
          <Textarea
            label={tr("Message to the employee")}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
          />
        </div>
      </Modal>

      <Modal
        open={declining}
        onClose={() => setDeclining(false)}
        title={tr("Decline request")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeclining(false)}> {tr("Back")} </Button>
            <Button variant="danger" onClick={decline} loading={busy}> {tr("Decline request")} </Button>
          </>
        }
      >
        <Textarea
          label={tr("Reason")}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={3}
          hint="The employee receives this message."
        />
      </Modal>
    </div>
  );
}

export default function Meetings() {
  useDocumentTitle("Meetings");
  const { user } = useAuth();
  const timeZone = useCompanyTimeZone();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "upcoming";
  const [page, setPage] = useState(1);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);

  const summaryResource = useResource(() => getMeetingSummary(), []);
  const listResource = useResource(
    () =>
      tab === "requests"
        ? Promise.resolve(null)
        : listMeetings({ scope: tab, page, limit: 12 }),
    [tab, page]
  );
  const requestResource = useResource(
    () =>
      tab === "requests"
        ? listMeetingRequests({ page, limit: 12 })
        : Promise.resolve(null),
    [tab, page]
  );

  const summary = summaryResource.data;
  const meetings = listResource.data?.meetings || [];
  const requests = requestResource.data?.requests || [];
  const canSchedule = user?.role === "admin" || user?.role === "hr";
  const reload = () => {
    listResource.reload();
    requestResource.reload();
    summaryResource.reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Meetings")}
        description={tr("Schedules, invitations and video rooms in one place.")}
        actions={
          canSchedule ? (
            <Button onClick={() => setScheduleOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" /> {tr("Schedule meeting")} </Button>
          ) : (
            <Button onClick={() => setRequestOpen(true)}>
              <CalendarClock className="h-4 w-4" aria-hidden="true" /> {tr("Request meeting with HR")} </Button>
          )
        }
      />

      <Tabs
        tabs={TABS.map((item) =>
          item.id === "live" && summary?.liveCount
            ? { ...item, label: `${tr("Live now")} (${summary.liveCount})` }
            : { ...item, label: tr(item.label) }
        )}
        value={tab}
        onChange={(next) => {
          setPage(1);
          setParams(next === "upcoming" ? {} : { tab: next });
        }}
      />

      {tab === "requests" ? (
        <RequestList
          requests={requests}
          loading={requestResource.loading}
          error={requestResource.error}
          role={user?.role}
          onRetry={requestResource.reload}
          onChanged={reload}
          onRequest={() => setRequestOpen(true)}
          pagination={requestResource.data?.pagination}
          page={page}
          setPage={setPage}
        />
      ) : listResource.error ? (
        <ErrorState
          title={tr("Meetings did not load")}
          message={listResource.error}
          onRetry={listResource.reload}
        />
      ) : listResource.loading && !listResource.data ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index} className="h-28 p-5">
              <div className="skeleton h-4 w-1/3" />
            </Card>
          ))}
        </div>
      ) : meetings.length === 0 ? (
        <Card>
          <EmptyState
            icon={Video}
            title={tab === "live" ? "No meeting is live" : "No meetings yet"}
            description={
              canSchedule
                ? "Schedule the first meeting and everyone invited is notified."
                : "Request a meeting with HR and it will appear here."
            }
            action={
              canSchedule ? (
                <Button onClick={() => setScheduleOpen(true)}>{tr("Schedule meeting")}</Button>
              ) : (
                <Button onClick={() => setRequestOpen(true)}>{tr("Request a meeting")}</Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {meetings.map((meeting) => (
            <Card key={meeting.id} className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/meetings/${meeting.id}`}
                      className="inline-flex min-h-11 items-center font-display text-base font-bold text-text hover:text-link lg:min-h-0"
                    >
                      {meeting.title}
                    </Link>
                    <StatusPill status={statusOf(meeting)} />
                  </div>
                  <p className="mt-1 text-sm text-text-2"> {tr("Your time:")} {meetingTimeLabels(meeting, timeZone).viewer} -{" "}
                    {meeting.durationMinutes} {tr("min")} <span className="text-muted"> ({countdownText(meeting)})</span>
                  </p>
                  <p className="mt-1 text-xs text-muted"> {tr("Company time:")} {meetingTimeLabels(meeting, timeZone).company}
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                    <Avatar user={{ name: meeting.organizerName }} size="sm" />
                    {meeting.organizerName || "Organizer"} - {meeting.participantCount}{" "} {tr("invited")} {meeting.viewerRsvp
                      ? ` - ${tr(
                          { accepted: "you accepted", declined: "you declined" }[
                            meeting.viewerRsvp
                          ] || "you have not replied"
                        )}`
                      : ""}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {meeting.canJoin ? (
                    <Button size="sm" onClick={() => navigate(`/meetings/${meeting.id}/room`)}> {tr("Join meeting")} </Button>
                  ) : (
                    <span className="text-xs text-muted">
                      {joinLabel(meeting, new Date(), timeZone)}
                    </span>
                  )}
                  <Button
                    as={Link}
                    to={`/meetings/${meeting.id}`}
                    variant="secondary"
                    size="sm"
                  > {tr("Details")} </Button>
                </div>
              </div>
            </Card>
          ))}
          <Pagination
            page={listResource.data?.pagination?.page || 1}
            pages={listResource.data?.pagination?.pages || 0}
            total={listResource.data?.pagination?.total || 0}
            onChange={setPage}
            itemLabel="meetings"
            itemLabelSingular="meeting"
          />
        </div>
      )}

      <ScheduleMeetingModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onSaved={reload}
        role={user?.role}
      />
      <RequestMeetingModal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        onCreated={reload}
      />
    </div>
  );
}

function RequestList({
  requests,
  loading,
  error,
  role,
  onRetry,
  onChanged,
  onRequest,
  pagination,
  page,
  setPage,
}) {
  if (error) {
    return (
      <ErrorState
        title={tr("Requests did not load")}
        message={error}
        onRetry={onRetry}
      />
    );
  }
  if (loading && requests.length === 0) {
    return <Card className="h-32 p-5 skeleton" />;
  }
  if (requests.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={CalendarClock}
          title={role === "employee" ? "No requests yet" : "No requests waiting"}
          description={
            role === "employee"
              ? "Ask HR for a conversation and add a few preferred times."
              : "Employee requests appear here for review."
          }
          action={
            role === "employee" ? (
              <Button onClick={onRequest}>{tr("Request a meeting")}</Button>
            ) : null
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {requests.map((request) => (
        <Card key={request.id} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-display font-bold">
                {request.requesterName} - {request.topic}
              </p>
              <p className="mt-1 text-sm text-text-2">{request.details}</p>
              <p className="mt-2 text-xs text-muted">
                {request.preferredSlots
                  .map((slot) => formatDateTime(slot.startsAt))
                  .join(" or ")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {request.urgent ? <StatusPill status="pending" tone="amber">{tr("Urgent")}</StatusPill> : null}
              <StatusPill status={request.status} />
            </div>
          </div>

          {role === "hr" && request.status === "pending" ? (
            <RequestActions request={request} onChanged={onChanged} />
          ) : null}

          {request.status === "accepted" && request.meetingId ? (
            <Link
              to={`/meetings/${request.meetingId}`}
              className="mt-3 inline-flex text-sm text-link"
            > {tr("Open the meeting")} </Link>
          ) : null}

          {request.status === "pending" && role === "employee" ? (
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 text-danger"
              onClick={async () => {
                try {
                  await cancelMeetingRequest(request.id);
                  toast.success(tr("Request cancelled"));
                  onChanged();
                } catch (failure) {
                  toast.error(getErrorMessage(failure));
                }
              }}
            > {tr("Cancel request")} </Button>
          ) : null}
        </Card>
      ))}
      <Pagination
        page={pagination?.page || 1}
        pages={pagination?.pages || 0}
        total={pagination?.total || 0}
        onChange={setPage}
        itemLabel="requests"
        itemLabelSingular="request"
      />
    </div>
  );
}
