import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import DateInput from "@/components/ui/DateInput";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Switch from "@/components/ui/Switch";
import Textarea from "@/components/ui/Textarea";
import { createMeetingRequest } from "@/api/meetingRequests.api";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { getErrorMessage } from "@/lib/errors";
import { todayIso } from "@/lib/format";
import {
  validatePreferredSlots,
  zonedDateTimeToIso,
} from "@/lib/meetingTime";
import { tr } from "@/i18n/translate";

const TOPICS = [
  { value: "leave", label: "Leave" },
  { value: "payroll", label: "Payroll" },
  { value: "attendance", label: "Attendance" },
  { value: "personal", label: "Personal" },
  { value: "other", label: "Other" },
];

const newSlot = (timeZone) => ({
  date: todayIso(timeZone),
  time: "10:00",
  durationMinutes: 30,
});

export default function RequestMeetingModal({ open, onClose, onCreated }) {
  const timeZone = useCompanyTimeZone();
  const [topic, setTopic] = useState("personal");
  const [details, setDetails] = useState("");
  const [slots, setSlots] = useState([newSlot(timeZone)]);
  const [urgent, setUrgent] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTopic("personal");
    setDetails("");
    setSlots([newSlot(timeZone)]);
    setUrgent(false);
    setError("");
  }, [open, timeZone]);

  const updateSlot = (index, key, value) => {
    setSlots((current) =>
      current.map((slot, position) =>
        position === index ? { ...slot, [key]: value } : slot
      )
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    const preferredSlots = slots.map((slot) => ({
      startsAt: zonedDateTimeToIso(slot.date, slot.time, timeZone),
      durationMinutes: Number(slot.durationMinutes),
    }));
    const validation = validatePreferredSlots(preferredSlots);
    if (validation) {
      setError(validation);
      return;
    }
    if (details.trim().length < 5) {
      setError("Add a few details so HR can prepare.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const result = await createMeetingRequest({
        topic,
        details: details.trim(),
        preferredSlots,
        urgent,
      });
      toast.success(tr("Meeting request sent"));
      onCreated?.(result.request);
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
      title={tr("Request a meeting with HR")}
      description={tr("HR will confirm a time. You can add up to three preferred slots.")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}> {tr("Cancel")} </Button>
          <Button onClick={submit} loading={saving}> {tr("Send request")} </Button>
        </>
      }
    >
      <form className="space-y-5" onSubmit={submit}>
        <Select
          label={tr("Topic")}
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
        >
          {TOPICS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>

        <Textarea
          label={tr("Details")}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
          rows={4}
          maxLength={1000}
          hint={`${details.length} of 1000 characters`}
        />

        <div className="space-y-3">
          <p className="font-display text-sm font-semibold">{tr("Preferred slots")}</p>
          {slots.map((slot, index) => (
            <div
              key={index}
              className="grid gap-3 rounded-control bg-surface-sunken p-3 sm:grid-cols-3"
            >
              <DateInput
                label={tr("Date")}
                value={slot.date}
                min={todayIso(timeZone)}
                onChange={(event) => updateSlot(index, "date", event.target.value)}
              />
              <Input
                label={tr("Time")}
                type="time"
                value={slot.time}
                onChange={(event) => updateSlot(index, "time", event.target.value)}
              />
              <Select
                label={tr("Duration")}
                value={slot.durationMinutes}
                onChange={(event) =>
                  updateSlot(index, "durationMinutes", Number(event.target.value))
                }
              >
                {[15, 30, 45, 60].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} {tr("min")} </option>
                ))}
              </Select>
              {slots.length > 1 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-danger sm:col-span-3"
                  onClick={() =>
                    setSlots((current) =>
                      current.filter((_, position) => position !== index)
                    )
                  }
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" /> {tr("Remove slot")} </Button>
              ) : null}
            </div>
          ))}

          {slots.length < 3 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSlots((current) => [...current, newSlot(timeZone)])}
            >
              <Plus className="h-4 w-4" aria-hidden="true" /> {tr("Add another slot")} </Button>
          ) : null}
        </div>

        <Switch
          label={tr("Urgent")}
          hint="HR sees this first."
          checked={urgent}
          onChange={(event) => setUrgent(event.target.checked)}
        />

        {error ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
