import { useState } from "react";
import toast from "react-hot-toast";
import OnboardingChecklist from "@/components/onboarding/OnboardingChecklist";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageLoading from "@/components/ui/PageLoading";
import PageSection from "@/components/ui/PageSection";
import {
  getEmployeeOnboarding,
  setOnboardingItem,
  startEmployeeOnboarding,
} from "@/api/onboarding.api";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { tr } from "@/i18n/translate";

export default function OnboardingChecklistCard({
  employeeId,
  readOnly = false,
}) {
  const mountedRef = useMountedRef();
  const [starting, setStarting] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const { data, loading, error, reload } = useResource(
    () =>
      employeeId
        ? getEmployeeOnboarding(employeeId)
        : Promise.resolve(null),
    [employeeId]
  );

  const start = async () => {
    if (starting) return;
    setStarting(true);
    try {
      await startEmployeeOnboarding(employeeId);
      toast.success(tr("Onboarding checklist started"));
      if (mountedRef.current) reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setStarting(false);
    }
  };

  const toggle = async (item, completed) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await setOnboardingItem(item.id, completed);
      if (mountedRef.current) reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setBusyId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-[10rem] items-center justify-center">
        <PageLoading />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <p className="text-sm font-medium">{tr("The checklist did not load")}</p>
        <p className="mt-1 text-sm text-muted">{error.message}</p>
        <Button variant="secondary" className="mt-4" onClick={reload}>
          {tr("Try again")}
        </Button>
      </Card>
    );
  }

  const empty = (data?.items?.length ?? 0) === 0;

  return (
    <PageSection
      title={tr("Onboarding checklist")}
      description={tr(
        "Items are copied from the company template when a checklist starts. Later template edits do not change this list."
      )}
      actions={
        !readOnly && empty ? (
          <Button onClick={start} loading={starting}>
            {tr("Start checklist")}
          </Button>
        ) : null
      }
    >
      <Card className="p-4 sm:p-5">
        <OnboardingChecklist
          checklist={data}
          canEdit={!readOnly}
          onToggle={toggle}
          busyId={busyId}
        />
      </Card>
    </PageSection>
  );
}
