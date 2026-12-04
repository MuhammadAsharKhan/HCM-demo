import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import DateInput from "@/components/ui/DateInput";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import {
  createDocument,
  getDocument,
  updateDocument,
} from "@/api/documents.api";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { useMountedRef } from "@/hooks/useMountedRef";
import { tr } from "@/i18n/translate";

// "other" carries a free label; every other type has its own name.
const TYPES = [
  { value: "passport", label: "Passport" },
  { value: "emirates_id", label: "Emirates ID" },
  { value: "residence_visa", label: "Residence visa" },
  { value: "labour_card", label: "Labour card" },
  { value: "other", label: "Other document" },
];

const emptyForm = {
  type: "passport",
  label: "",
  expiryDate: "",
  issueDate: "",
  referenceNumber: "",
  notes: "",
};

export default function DocumentFormModal({
  open,
  document,
  employeeId,
  onClose,
  onSaved,
}) {
  const mountedRef = useMountedRef();
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setFormError("");

    if (!document) {
      setForm(emptyForm);
      return;
    }

    setForm({
      type: document.type || "passport",
      label: document.label || "",
      expiryDate: document.expiryDate || "",
      issueDate: document.issueDate || "",
      referenceNumber: "",
      notes: document.notes || "",
    });

    // The list only carries the masked reference; the full value is fetched
    // for the edit form and never kept in list state.
    getDocument(document.id)
      .then((result) => {
        if (!mountedRef.current) return;
        const full = result.document;
        setForm((previous) => ({
          ...previous,
          referenceNumber: full.referenceNumber || "",
        }));
      })
      .catch(() => {});
  }, [open, document, mountedRef]);

  const set = (field) => (event) => {
    const value = event?.target ? event.target.value : event;
    setForm((previous) => ({ ...previous, [field]: value ?? "" }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const close = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = async (event) => {
    event?.preventDefault?.();
    if (saving) return;

    const errors = {};
    if (!form.expiryDate) errors.expiryDate = tr("Choose an expiry date");
    if (form.type === "other" && !form.label.trim()) {
      errors.label = tr("A label is required for an other document");
    }
    if (form.issueDate && form.expiryDate && form.issueDate > form.expiryDate) {
      errors.issueDate = tr("The issue date cannot be after the expiry date");
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setFormError("");
    setFieldErrors({});

    const payload = {
      type: form.type,
      label: form.type === "other" ? form.label.trim() : "",
      expiryDate: form.expiryDate,
      issueDate: form.issueDate || null,
      referenceNumber: form.referenceNumber.trim(),
      notes: form.notes.trim(),
    };

    try {
      const result = document
        ? await updateDocument(document.id, payload)
        : await createDocument({ ...payload, employeeId });
      if (!mountedRef.current) return;
      toast.success(document ? tr("Document updated") : tr("Document added"));
      onSaved(result.document);
    } catch (failure) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(failure));
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={document ? tr("Edit document") : tr("Add document")}
      description={tr(
        "Dates only. Keep the paper or scan in your own storage."
      )}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>
            {tr("Cancel")}
          </Button>
          <Button onClick={handleSubmit} loading={saving}>
            {tr("Save")}
          </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <Select label={tr("Document type")} value={form.type} onChange={set("type")}>
          {TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {tr(type.label)}
            </option>
          ))}
        </Select>

        {form.type === "other" ? (
          <Input
            label={tr("Label")}
            value={form.label}
            onChange={set("label")}
            error={fieldErrors.label}
            maxLength={60}
            hint={tr("For example: driving licence")}
          />
        ) : null}

        <DateInput
          label={tr("Expiry date")}
          value={form.expiryDate}
          onChange={set("expiryDate")}
          error={fieldErrors.expiryDate}
        />

        <DateInput
          label={tr("Issue date (optional)")}
          value={form.issueDate}
          max={form.expiryDate || undefined}
          onChange={set("issueDate")}
          error={fieldErrors.issueDate}
        />

        <Input
          label={tr("Reference number (optional)")}
          value={form.referenceNumber}
          onChange={set("referenceNumber")}
          maxLength={64}
          autoComplete="off"
          error={fieldErrors.referenceNumber}
          hint={tr("Lists show only the last four characters. It is never written to the audit log.")}
        />

        <Textarea
          label={tr("Notes (optional)")}
          value={form.notes}
          onChange={set("notes")}
          maxLength={200}
          rows={3}
          error={fieldErrors.notes}
        />

        <FormError>{formError}</FormError>
      </form>
    </Modal>
  );
}
