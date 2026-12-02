import { useState } from "react";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import PageSection from "@/components/ui/PageSection";
import StatusBadge from "@/components/ui/StatusBadge";
import {
  createSite,
  deleteSite,
  listSites,
  updateSite,
} from "@/api/organization.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const EMPTY_FORM = {
  name: "",
  code: "",
  city: "",
  address: "",
  isActive: true,
};

const validate = (form) => {
  const errors = {};
  if (form.name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters";
  }
  if (form.code.trim().length > 20) errors.code = "Use 20 characters or fewer";
  if (form.city.trim().length > 100) errors.city = "Use 100 characters or fewer";
  if (form.address.trim().length > 300) {
    errors.address = "Use 300 characters or fewer";
  }
  return errors;
};

export default function SitesPanel() {
  const { data, loading, error, reload } = useResource(() => listSites(), []);
  const { ask, dialogProps } = useConfirm();
  const mountedRef = useMountedRef();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const sites = data?.sites || [];

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (site) => {
    setEditing(site);
    setForm({
      name: site.name,
      code: site.code || "",
      city: site.city || "",
      address: site.address || "",
      isActive: site.isActive,
    });
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
  };

  const update = (field) => (event) => {
    const { value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      [field]: type === "checkbox" ? checked : value,
    }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validate(form);
    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      name: form.name.trim(),
      code: form.code.trim(),
      city: form.city.trim(),
      address: form.address.trim(),
      isActive: form.isActive,
    };

    setSaving(true);

    try {
      if (editing) {
        await updateSite(editing.id, payload);
        toast.success(tr("Site updated"));
      } else {
        await createSite(payload);
        toast.success(tr("Site created"));
      }

      if (!mountedRef.current) return;
      setFormOpen(false);
      reload();
    } catch (failure) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(failure));
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const toggleActive = async (site) => {
    if (togglingId) return;
    setTogglingId(site.id);

    try {
      await updateSite(site.id, { isActive: !site.isActive });
      toast.success(site.isActive ? tr("Site deactivated") : tr("Site activated"));
      reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setTogglingId(null);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Name",
      className: "font-medium",
      render: (site) => site.name,
    },
    {
      key: "code",
      header: "Code",
      priority: 2,
      className: "tabular-nums text-muted",
      render: (site) => site.code || "-",
    },
    {
      key: "city",
      header: "City",
      priority: 2,
      className: "text-muted",
      render: (site) => site.city || "-",
    },
    {
      key: "address",
      header: "Address",
      priority: 3,
      className: "text-muted",
      render: (site) => site.address || "-",
    },
    {
      key: "status",
      header: "Status",
      render: (site) => (
        <StatusBadge
          kind="account"
          status={site.isActive ? "active" : "inactive"}
        />
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      priority: 3,
      className: "whitespace-nowrap text-muted",
      render: (site) => formatDate(site.createdAt),
    },
    {
      key: "actions",
      header: "Actions",
      render: (site) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEdit(site)}>
            {tr("Edit")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            loading={togglingId === site.id}
            onClick={() => toggleActive(site)}
          >
            {site.isActive ? tr("Deactivate") : tr("Activate")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-danger hover:text-danger"
            onClick={() =>
              ask({
                title: "Delete site",
                description: `"${site.name}" will be removed. A site still assigned to employees can be deactivated instead.`,
                run: async () => {
                  await deleteSite(site.id);
                  toast.success(tr("Site deleted"));
                  reload();
                },
              })
            }
          >
            {tr("Delete")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <PageSection
      title={tr("Sites")}
      description={tr("The client locations your employees work at.")}
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" /> {tr("New site")}
        </Button>
      }
    >
      <DataTable
        columns={columns}
        rows={sites}
        loading={loading}
        error={error}
        errorTitle={tr("Sites did not load")}
        onRetry={reload}
        empty={{
          title: "No sites yet",
          description:
            "Add the first client site, then assign employees to it.",
        }}
      />

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? "Edit site" : "New site"}
        description={tr("The name must be unique. Only the name is required.")}
        footer={
          <>
            <Button variant="secondary" onClick={closeForm} disabled={saving}>
              {tr("Cancel")}
            </Button>
            <Button onClick={handleSubmit} loading={saving}>
              {editing ? tr("Save changes") : tr("Create site")}
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <Input
            label={tr("Name")}
            value={form.name}
            onChange={update("name")}
            error={fieldErrors.name}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={tr("Code (optional)")}
              value={form.code}
              onChange={update("code")}
              error={fieldErrors.code}
              hint={tr("Used by CSV import to match this site.")}
            />
            <Input
              label={tr("City or emirate (optional)")}
              value={form.city}
              onChange={update("city")}
              error={fieldErrors.city}
            />
          </div>
          <Input
            label={tr("Address (optional)")}
            value={form.address}
            onChange={update("address")}
            error={fieldErrors.address}
          />
          <Checkbox
            label={tr("Active")}
            hint={tr("A deactivated site is hidden from new assignments and kept in history.")}
            checked={form.isActive}
            onChange={update("isActive")}
          />

          <FormError>{formError}</FormError>
        </form>
      </Modal>

      <ConfirmDialog {...dialogProps} />
    </PageSection>
  );
}
