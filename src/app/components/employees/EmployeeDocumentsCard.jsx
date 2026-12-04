import { useState } from "react";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import DocumentFormModal from "@/components/employees/DocumentFormModal";
import ExpiryStatusChip from "@/components/expiry/ExpiryStatusChip";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import FormError from "@/components/ui/FormError";
import { deleteDocument, listDocuments } from "@/api/documents.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const Detail = ({ label, value }) => (
  <div>
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="mt-0.5 break-words text-sm">{value || "-"}</dd>
  </div>
);

// The employee sees their own items with a status and no reference number;
// Admin and HR can add, edit and delete from the same card.
export default function EmployeeDocumentsCard({
  employeeId,
  canManage = false,
  includeReference = true,
  title = "Documents and dates",
  description = "Expiry dates for the documents kept on file, and the contract and probation end dates.",
}) {
  const { data, loading, error, reload } = useResource(
    () => (employeeId ? listDocuments(employeeId) : Promise.resolve({ documents: [] })),
    [employeeId]
  );
  const { ask, dialogProps } = useConfirm();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const documents = data?.documents || [];

  const openAdd = () => {
    setEditing(null);
    setOpen(true);
  };

  const openEdit = (document) => {
    setEditing(document);
    setOpen(true);
  };

  const remove = (document) => {
    ask({
      title: tr("Delete this document?"),
      description: tr("The expiry date and its reminders are removed. This cannot be undone."),
      confirmLabel: tr("Delete"),
      run: async () => {
        await deleteDocument(document.id);
        toast.success(tr("Document deleted"));
        reload();
      },
    });
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{tr(title)}</h2>
          <p className="mt-1 text-sm text-muted">{tr(description)}</p>
        </div>
        {canManage ? (
          <Button size="sm" onClick={openAdd} disabled={!employeeId}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tr("Add document")}
          </Button>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4 space-y-3">
          <FormError>{error}</FormError>
          <Button variant="secondary" size="sm" onClick={reload}>
            {tr("Try again")}
          </Button>
        </div>
      ) : loading && documents.length === 0 ? (
        <div className="mt-4 skeleton h-16 rounded-card" aria-busy="true" />
      ) : documents.length === 0 ? (
        <EmptyState
          className="mt-4"
          title={tr("No documents yet")}
          description={
            canManage
              ? tr("Add passport, identity, visa or other dates so reminders can start.")
              : tr("HR has not recorded any expiry dates for you yet.")
          }
        />
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {documents.map((document) => (
            <li
              key={document.id}
              className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">
                    {document.label ? tr(document.label) : tr("Document")}
                  </p>
                  <ExpiryStatusChip item={document} />
                </div>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label={tr("Expires on")} value={formatDate(document.expiryDate)} />
                  <Detail
                    label={tr("Issued on")}
                    value={document.issueDate ? formatDate(document.issueDate) : "-"}
                  />
                  {includeReference ? (
                    <Detail
                      label={tr("Reference number")}
                      value={document.referenceNumber || "-"}
                    />
                  ) : null}
                  <Detail label={tr("Notes")} value={document.notes || "-"} />
                </dl>
              </div>

              {canManage ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => openEdit(document)}>
                    {tr("Edit")}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => remove(document)}>
                    {tr("Delete")}
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {canManage ? (
        <DocumentFormModal
          open={open}
          document={editing}
          employeeId={employeeId}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            reload();
          }}
        />
      ) : null}

      <ConfirmDialog {...dialogProps} />
    </Card>
  );
}
