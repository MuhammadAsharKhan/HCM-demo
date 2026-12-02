import { useState } from "react";
import Button from "@/components/ui/Button";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { updateEmployeeCode } from "@/api/employees.api";
import { useMountedRef } from "@/hooks/useMountedRef";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { tr } from "@/i18n/translate";

// An Admin may rewrite a code on purpose. The server owns format and
// uniqueness rules, so this form only normalises what was typed.
export default function EmployeeCodeModal({ open, onClose, employee, onSaved }) {
  const mountedRef = useMountedRef();
  const [code, setCode] = useState(employee?.code || "");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const close = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setFormError("");
    setFieldErrors({});

    try {
      const result = await updateEmployeeCode(employee.id, code.trim().toUpperCase());
      if (!mountedRef.current) return;
      onSaved(result.employee);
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
      title={tr("Employee code")}
      description={tr("The code is used in lists, search and CSV files. Changing it is recorded in the audit log.")}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}> {tr("Cancel")} </Button>
          <Button onClick={handleSubmit} loading={saving}> {tr("Save")} </Button>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <Input
          label={tr("Employee code")}
          value={code}
          onChange={(event) => {
            setCode(event.target.value.toUpperCase());
            setFieldErrors((previous) => ({ ...previous, code: undefined }));
          }}
          error={fieldErrors.code}
          autoComplete="off"
          hint={tr("Letters, numbers, dash and underscore. Up to 32 characters.")}
        />
        <FormError>{formError}</FormError>
      </form>
    </Modal>
  );
}
