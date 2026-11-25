import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import toast from "react-hot-toast";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import DateInput from "@/components/ui/DateInput";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import SegmentedControl from "@/components/ui/SegmentedControl";
import Select from "@/components/ui/Select";
import Switch from "@/components/ui/Switch";
import Textarea from "@/components/ui/Textarea";
import {
  createMeeting,
  listMeetingInvitees,
  previewMeetingAudience,
  updateMeeting,
} from "@/api/meetings.api";
import { listDepartments } from "@/api/organization.api";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { getErrorMessage } from "@/lib/errors";
import { todayIso } from "@/lib/format";
import { zonedDateTimeToIso } from "@/lib/meetingTime";
import { tr } from "@/i18n/translate";

const DURATIONS = [15, 30, 45, 60, 90, 120];

const modesFor = (role) =>
  role === "admin"
    ? [
        { value: "all", label: "Everyone" },
        { value: "hr", label: "All HR" },
        { value: "departments", label: "Departments" },
        { value: "people", label: "Specific people" },
      ]
    : [
        { value: "all", label: "All employees" },
        { value: "departments", label: "Departments" },
        { value: "people", label: "Specific people" },
      ];

const emptyAudience = (mode = "all") => ({
  mode,
  departmentIds: [],
  userIds: [],
});

export default function ScheduleMeetingModal({
  open,
  onClose,
  onSaved,
  role,
  meeting,
}) {
  const timeZone = useCompanyTimeZone();
  const editing = Boolean(meeting);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startNow, setStartNow] = useState(false);
  const [date, setDate] = useState(todayIso(timeZone));
  const [time, setTime] = useState("10:00");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [audience, setAudience] = useState(emptyAudience());
  const [departments, setDepartments] = useState([]);
  const [invitees, setInvitees] = useState([]);
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setTitle(meeting?.title || "");
    setDescription(meeting?.description || "");
    setStartNow(false);
    setDate(meeting?.startsAtLocal?.date || todayIso(timeZone));
    setTime(meeting?.startsAtLocal?.time || "10:00");
    setDurationMinutes(meeting?.durationMinutes || 30);
    setAudience(
      meeting?.audience
        ? {
            mode: meeting.audience.mode,
            departmentIds: meeting.audience.departmentIds || [],
            userIds: meeting.audience.userIds || [],
          }
        : emptyAudience()
    );
    setSearch("");
    setPreview(null);
  }, [open, meeting, timeZone]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    listDepartments()
      .then((data) => {
        if (active) setDepartments(data.departments || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open || audience.mode !== "people") return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      listMeetingInvitees({ search, page: 1, limit: 50 })
        .then((data) => {
          if (active) setInvitees(data.invitees || []);
        })
        .catch(() => {
          if (active) setInvitees([]);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, audience.mode, search]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      previewMeetingAudience(audience)
        .then((data) => {
          if (active) setPreview(data);
        })
        .catch(() => {
          if (active) setPreview(null);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, audience]);

  const selectedCount = useMemo(
    () => audience.departmentIds.length + audience.userIds.length,
    [audience]
  );

  const toggleId = (key, id) => {
    setAudience((current) => ({
      ...current,
      [key]: current[key].includes(id)
        ? current[key].filter((value) => value !== id)
        : [...current[key], id],
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (title.trim().length < 2) {
      setError("Give the meeting a title.");
      return;
    }
    if (!startNow) {
      const startsAt = zonedDateTimeToIso(date, time, timeZone);
      if (!startsAt) {
        setError("Choose a valid date and time.");
        return;
      }
      if (new Date(startsAt).getTime() < Date.now() - 60000) {
        setError("Choose a start time in the future.");
        return;
      }
    }
    if (audience.mode === "departments" && audience.departmentIds.length === 0) {
      setError("Choose at least one department.");
      return;
    }
    if (audience.mode === "people" && audience.userIds.length === 0) {
      setError("Choose at least one person.");
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      durationMinutes: Number(durationMinutes),
      audience,
      ...(startNow
        ? { startNow: true }
        : { startsAt: zonedDateTimeToIso(date, time, timeZone) }),
    };

    setSaving(true);
    try {
      const result = editing
        ? await updateMeeting(meeting.id, payload)
        : await createMeeting(payload);
      toast.success(editing ? "Meeting updated" : "Meeting scheduled");
      onSaved?.(result.meeting);
      onClose();
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit meeting" : "Schedule meeting"}
      description={tr("Everyone invited gets a notification and can join the room.")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}> {tr("Cancel")} </Button>
          <Button onClick={submit} loading={saving}>
            {editing ? "Save changes" : "Schedule meeting"}
          </Button>
        </>
      }
    >
      <form className="space-y-5" onSubmit={submit}>
        <Input
          label={tr("Title")}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          required
        />
        <Textarea
          label={tr("Description")}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />

        {!editing ? (
          <Switch
            label={tr("Start now")}
            hint="Creates a live room immediately."
            checked={startNow}
            onChange={(event) => setStartNow(event.target.checked)}
          />
        ) : null}

        {!startNow ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <DateInput
              label={tr("Date")}
              value={date}
              min={todayIso(timeZone)}
              onChange={(event) => setDate(event.target.value)}
            />
            <Input
              label={tr("Time")}
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
            />
          </div>
        ) : null}

        <Select
          label={tr("Duration")}
          value={durationMinutes}
          onChange={(event) => setDurationMinutes(Number(event.target.value))}
        >
          {DURATIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} {tr("minutes")} </option>
          ))}
        </Select>

        <div>
          <p className="mb-2 font-display text-sm font-semibold">{tr("Audience")}</p>
          <SegmentedControl
            label={tr("Audience")}
            value={audience.mode}
            options={modesFor(role)}
            onChange={(mode) => setAudience(emptyAudience(mode))}
          />
        </div>

        {audience.mode === "departments" ? (
          <div className="max-h-52 space-y-1 overflow-y-auto rounded-control bg-surface-sunken p-2">
            {departments.map((department) => (
              <Checkbox
                key={department.id}
                label={department.name}
                checked={audience.departmentIds.includes(department.id)}
                onChange={() => toggleId("departmentIds", department.id)}
              />
            ))}
            {departments.length === 0 ? (
              <p className="p-2 text-sm text-muted">{tr("No departments yet.")}</p>
            ) : null}
          </div>
        ) : null}

        {audience.mode === "people" ? (
          <div className="space-y-3">
            <Input
              label={tr("Find people")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={tr("Search by name or email")}
              leadingIcon={Search}
            />
            <div className="max-h-60 space-y-1 overflow-y-auto rounded-control bg-surface-sunken p-2">
              {invitees.map((person) => (
                <label
                  key={person.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[8px] px-2 hover:bg-primary-soft"
                >
                  <input
                    type="checkbox"
                    checked={audience.userIds.includes(person.id)}
                    onChange={() => toggleId("userIds", person.id)}
                  />
                  <Avatar user={person} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{person.name}</span>
                    <span className="block text-xs text-muted">
                      {person.role === "hr" ? "HR" : "Employee"}
                      {person.department ? ` - ${person.department}` : ""}
                    </span>
                  </span>
                </label>
              ))}
              {invitees.length === 0 ? (
                <p className="p-2 text-sm text-muted">{tr("No matches.")}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="rounded-control bg-primary-soft px-4 py-3 text-sm text-link">
          {preview
            ? `This will notify ${preview.count} ${
                preview.count === 1 ? "person" : "people"
              }${preview.sample.length ? `: ${preview.sample.join(", ")}` : ""}.`
            : "Calculating the audience."}
          {preview && !preview.valid
            ? " Choose at least one person who can be invited."
            : ""}
          {preview?.capped
            ? " The audience is above the participant limit. Choose a smaller group."
            : ""}
          {preview && preview.count > 25
            ? " Large meetings work best with cameras off."
            : ""}
        </div>

        {selectedCount === 0 && audience.mode !== "all" && audience.mode !== "hr" ? (
          <p className="text-sm text-danger">{tr("Choose who should be invited.")}</p>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
