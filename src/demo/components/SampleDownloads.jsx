import { useState } from "react";
import { Download } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { saveBlob } from "@/lib/download";
import { getErrorMessage } from "@/lib/errors";
import { tr } from "@/i18n/translate";

// Shown only in the demo build. Every button builds its file in the browser from
// the mock data, and the card says so, so nobody mistakes a sample for a record.
export default function SampleDownloads({ title, description, downloads = [] }) {
  const [busy, setBusy] = useState("");

  const run = async (item) => {
    if (busy) return;
    setBusy(item.label);
    try {
      const file = await item.load();
      if (!file) {
        toast(tr("There is nothing to export for this selection."));
        return;
      }
      saveBlob(file.blob, file.filename);
      toast.success(tr("File downloaded"));
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy("");
    }
  };

  return (
    <Card className="border-dashed p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium">{title ?? tr("Sample downloads")}</p>
        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
          {tr("Sample data")}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">
        {description ?? tr("Files built in your browser from the demo data. Nothing is sent anywhere.")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {downloads.map((item) => (
          <Button
            key={item.label}
            variant="secondary"
            size="sm"
            loading={busy === item.label}
            onClick={() => run(item)}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> {item.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
