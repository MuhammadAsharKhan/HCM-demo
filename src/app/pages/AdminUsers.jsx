import { useState } from "react";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import FilterBar from "@/components/data/FilterBar";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import CreateHrModal from "@/components/users/CreateHrModal";
import TemporaryPasswordModal from "@/components/users/TemporaryPasswordModal";
import {
  listUsers,
  resetUserPassword,
  resetUserTwoFactor,
  setUserActive,
} from "@/api/users.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDateTime } from "@/lib/format";
import { tr } from "@/i18n/translate";

const PAGE_SIZE = 10;

export default function AdminUsers() {
  useDocumentTitle("Users");

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [temporary, setTemporary] = useState(null);
  const { ask, dialogProps } = useConfirm();

  const { data, loading, error, reload } = useResource(
    () =>
      listUsers({
        role: "hr",
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
      }),
    [page, search]
  );

  const users = data?.users || [];
  const pagination = data?.pagination;

  const handleCreated = (result) => {
    setCreateOpen(false);
    if (result.invitationSent) {
      toast.success(`Invitation sent to ${result.user.email}`);
    } else {
      setTemporary({
        title: "HR account created",
        accountName: `${result.user.name} (${result.user.email})`,
        password: result.temporaryPassword,
        phone: result.employee?.phone ?? "",
      });
    }
    setPage(1);
    reload();
  };

  const toggleActive = (user) => {
    const nextActive = !user.isActive;

    ask({
      title: tr(nextActive ? "Activate account" : "Deactivate account"),
      description: nextActive
        ? tr("{name} can sign in again.", { name: user.name })
        : tr("{name} is signed out and cannot sign in until the account is activated.", {
            name: user.name,
          }),
      confirmLabel: tr(nextActive ? "Activate" : "Deactivate"),
      run: async () => {
        await setUserActive(user.id, nextActive);
        toast.success(tr(nextActive ? "Account activated" : "Account deactivated"));
        reload();
      },
    });
  };

  const resetPassword = (user) => {
    ask({
      title: "Reset password",
      description: `A new temporary password is created for ${user.name}.`,
      confirmLabel: "Reset password",
      run: async () => {
        const result = await resetUserPassword(user.id);
        setTemporary({
          title: "Password reset",
          accountName: user.name,
          password: result.temporaryPassword,
        });
        reload();
      },
    });
  };

  const resetTwoFactor = (user) => {
    ask({
      title: "Reset two-factor authentication",
      description: `${user.name} will need to enrol an authenticator again at the next sign-in.`,
      confirmLabel: "Reset 2FA",
      run: async () => {
        await resetUserTwoFactor(user.id);
        toast.success(tr("Two-factor authentication reset"));
        reload();
      },
    });
  };

  const columns = [
    {
      key: "name",
      header: "Name",
      priority: 1,
      className: "font-medium",
      render: (user) => user.name,
    },
    {
      key: "email",
      header: "Email",
      priority: 1,
      className: "text-muted",
      render: (user) => user.email,
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      render: (user) => (
        <StatusBadge
          kind="account"
          status={user.isActive ? "active" : "inactive"}
        />
      ),
    },
    {
      key: "lastLogin",
      header: tr("Last sign-in"),
      priority: 2,
      className: "whitespace-nowrap text-muted",
      render: (user) =>
        user.lastLoginAt ? formatDateTime(user.lastLoginAt) : tr("Never"),
    },
    {
      key: "actions",
      header: "Actions",
      render: (user) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => resetPassword(user)}> {tr("Reset password")} </Button>
          {user.twoFactorEnabled ? (
            <Button variant="ghost" size="sm" onClick={() => resetTwoFactor(user)}> {tr("Reset 2FA")} </Button>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            className={user.isActive ? "text-danger hover:text-danger" : undefined}
            onClick={() => toggleActive(user)}
          >
            {tr(user.isActive ? "Deactivate" : "Activate")}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Users")}
        description={tr("HR sign-in accounts. Every HR account has one employee record.")}
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" /> {tr("New HR account")} </Button>
        }
      />

      <FilterBar
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: "Search by name or email",
          label: "Search HR accounts",
        }}
      />

      <DataTable
        columns={columns}
        rows={users}
        loading={loading}
        error={error}
        errorTitle="Accounts did not load"
        onRetry={reload}
        empty={{
          title: search ? "No account matches this search" : "No HR accounts yet",
          description: search
            ? "Try a different name or email."
            : "Create the first HR account to hand over people management.",
        }}
        pagination={
          pagination
            ? {
                page: pagination.page,
                pages: pagination.pages,
                total: pagination.total,
                onChange: setPage,
                itemLabel: "accounts",
                itemLabelSingular: "account",
                disabled: loading,
              }
            : undefined
        }
      />

      {createOpen ? (
        <CreateHrModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      ) : null}

      <TemporaryPasswordModal
        open={Boolean(temporary)}
        onClose={() => setTemporary(null)}
        title={temporary?.title}
        accountName={temporary?.accountName}
        password={temporary?.password}
        phone={temporary?.phone}
      />

      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
