import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import PageHeader from "@/components/ui/PageHeader";
import Textarea from "@/components/ui/Textarea";
import {
  getCompanyData,
  getPlatformLegalPages,
  publishPlatformLegalPage,
  saveHostingRegion,
  savePlatformLegalPage,
} from "@/api/legal.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const SLUGS = ["privacy", "terms", "security"];
const LABELS = { privacy: tr("Privacy"), terms: tr("Terms"), security: tr("Security") };

export default function PlatformLegal() {
  useDocumentTitle("Legal and hosting");
  const legal = useResource(() => getPlatformLegalPages(), []);
  const company = useResource(() => getCompanyData(), []);
  const [active, setActive] = useState("privacy");
  const [draft, setDraft] = useState({ title: "", body: "" });
  const [region, setRegion] = useState("");
  const [saving, setSaving] = useState(false);

  const page = legal.data?.pages?.find((item) => item.slug === active);

  useEffect(() => {
    if (page) setDraft({ title: page.title, body: page.body });
  }, [page, active]);

  useEffect(() => {
    if (company.data?.hostingRegion !== undefined) {
      setRegion(company.data.hostingRegion || "");
    }
  }, [company.data?.hostingRegion]);

  const save = async () => {
    setSaving(true);
    try {
      await savePlatformLegalPage(active, {
        title: draft.title.trim(),
        body: draft.body.trim(),
      });
      legal.reload();
      toast.success(tr("Draft saved"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    setSaving(true);
    try {
      await savePlatformLegalPage(active, {
        title: draft.title.trim(),
        body: draft.body.trim(),
      });
      await publishPlatformLegalPage(active);
      legal.reload();
      toast.success(tr("Published"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const saveRegion = async () => {
    setSaving(true);
    try {
      await saveHostingRegion(region.trim());
      company.reload();
      toast.success(tr("Hosting region saved"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Legal and hosting")}
        description={tr("Edit the public privacy, terms and security pages, and state where company data is hosted.")}
      />

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Hosting region")}</h2>
        <p className="mt-1 text-sm text-muted">{tr("Shown in the Admin data block and the public pages.")}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input
            label={tr("Region")}
            value={region}
            onChange={(event) => setRegion(event.target.value)}
            placeholder={tr("For example: Karachi, Pakistan / EU West")}
            className="sm:max-w-md"
          />
          <Button type="button" variant="secondary" onClick={saveRegion} loading={saving}> {tr("Save region")} </Button>
        </div>
      </Card>

      <Card className="p-6">
        <div className="flex flex-wrap gap-2">
          {SLUGS.map((slug) => (
            <button
              key={slug}
              type="button"
              onClick={() => setActive(slug)}
              className={cn(
                "min-h-10 rounded-control px-3 text-sm font-semibold",
                active === slug ? "bg-primary-soft text-link" : "text-muted hover:bg-hover"
              )}
            >
              {LABELS[slug]}
            </button>
          ))}
        </div>

        {page && !page.published ? (
          <p className="mt-4 rounded-control border border-warning bg-warning-soft px-3 py-2 text-xs text-warning"> {tr("This page is unpublished. The public sees the template until you publish it. Have your lawyer review the text.")} </p>
        ) : null}

        <div className="mt-4 space-y-4">
          <Input
            label={tr("Title")}
            value={draft.title}
            onChange={(event) => setDraft((previous) => ({ ...previous, title: event.target.value }))}
          />
          <Textarea
            label={tr("Markdown")}
            rows={18}
            value={draft.body}
            onChange={(event) => setDraft((previous) => ({ ...previous, body: event.target.value }))}
            hint={tr("Placeholders: {{companyName}}, {{hostingRegion}}, {{subprocessors}}, {{privacyVersion}}, {{effectiveDate}}, {{contactEmail}}.")}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={save} loading={saving}> {tr("Save draft")} </Button>
            <Button type="button" onClick={publish} loading={saving}> {tr("Publish")} </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
