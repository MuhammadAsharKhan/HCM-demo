import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import Input from "@/components/ui/Input";
import PageSection from "@/components/ui/PageSection";
import Select from "@/components/ui/Select";
import {
  getOnboardingTemplate,
  saveOnboardingTemplate,
} from "@/api/onboarding.api";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { tr } from "@/i18n/translate";

const MAX_ITEMS = 15;

const AUTOMATIC_OPTIONS = [
  { value: "none", label: "Completed by HR" },
  { value: "privacy_accepted", label: "Privacy accepted" },
  { value: "first_attendance", label: "First attendance recorded" },
];

const blankItem = () => ({
  id: null,
  title: "",
  automatic: "none",
  isActive: true,
});

export default function OnboardingPanel() {
  const mountedRef = useMountedRef();
  const { data, loading, error, reload } = useResource(
    () => getOnboardingTemplate(),
    []
  );
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data?.items) return;
    setItems(
      data.items.map((item) => ({
        id: item.id,
        title: item.title,
        automatic: item.automatic ?? "none",
        isActive: item.isActive !== false,
      }))
    );
  }, [data]);

  const update = (index, field, value) => {
    setItems((previous) =>
      previous.map((item, position) =>
        position === index ? { ...item, [field]: value } : item
      )
    );
  };

  const move = (index, delta) => {
    setItems((previous) => {
      const next = [...previous];
      const target = index + delta;
      if (target < 0 || target >= next.length) return previous;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const remove = (index) => {
    setItems((previous) => previous.filter((_, position) => position !== index));
  };

  const add = () => {
    if (items.length >= MAX_ITEMS) {
      toast.error(tr("The checklist can hold at most 15 items"));
      return;
    }
    setItems((previous) => [...previous, blankItem()]);
  };

  const save = async () => {
    if (saving) return;

    const cleaned = items.map((item) => ({
      ...item,
      title: item.title.trim(),
    }));
    if (cleaned.some((item) => !item.title)) {
      toast.error(tr("Every item needs a title"));
      return;
    }
    if (cleaned.some((item) => item.title.length > 80)) {
      toast.error(tr("An item title is at most 80 characters"));
      return;
    }

    setSaving(true);
    try {
      await saveOnboardingTemplate(
        cleaned.map((item) => ({
          ...(item.id ? { id: item.id } : {}),
          title: item.title,
          automatic: item.automatic,
          isActive: item.isActive,
        }))
      );
      toast.success(tr("Onboarding checklist saved"));
      if (mountedRef.current) reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  return (
    <PageSection
      title={tr("Onboarding checklist")}
      description={tr(
        "The ordered list copied onto a new employee's checklist. Renaming or removing an item never changes a checklist that already exists."
      )}
      actions={
        <Button onClick={save} loading={saving} disabled={loading}>
          {tr("Save template")}
        </Button>
      }
    >
      {data?.isDefault ? (
        <p className="rounded-control border border-dashed border-line px-3 py-2 text-xs text-muted">
          {tr(
            "The default list is in use. Saving replaces it with your own template."
          )}
        </p>
      ) : null}

      {error ? (
        <Card className="p-6">
          <p className="text-sm font-medium">{tr("The template did not load")}</p>
          <p className="mt-1 text-sm text-muted">{error.message}</p>
          <Button variant="secondary" className="mt-4" onClick={reload}>
            {tr("Try again")}
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => (
            <Card key={item.id || `new-${index}`} className="p-3 sm:p-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end">
                <Input
                  aria-label={tr("Item title")}
                  value={item.title}
                  maxLength={80}
                  onChange={(event) =>
                    update(index, "title", event.target.value)
                  }
                />
                <Select
                  aria-label={tr("How this item completes")}
                  value={item.automatic}
                  onChange={(event) =>
                    update(index, "automatic", event.target.value)
                  }
                >
                  {AUTOMATIC_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {tr(option.label)}
                    </option>
                  ))}
                </Select>

                <div className="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={tr("Move up")}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={tr("Move down")}
                    disabled={index === items.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-danger hover:text-danger"
                    aria-label={tr("Remove item")}
                    onClick={() => remove(index)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              <Checkbox
                className="mt-2"
                label={tr("Active")}
                checked={item.isActive}
                onChange={(event) =>
                  update(index, "isActive", event.target.checked)
                }
              />
            </Card>
          ))}

          <Button
            variant="secondary"
            onClick={add}
            disabled={items.length >= MAX_ITEMS}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tr("Add item")}
          </Button>

          <p className="text-xs text-muted">
            {tr("At most 15 items, each with a title of up to 80 characters.")}
          </p>
        </div>
      )}
    </PageSection>
  );
}
