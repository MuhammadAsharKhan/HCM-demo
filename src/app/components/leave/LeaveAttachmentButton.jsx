import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import { downloadLeaveAttachment } from "@/api/leave.api";
import { tr } from "@/i18n/translate";

const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

export default function LeaveAttachmentButton({ request }) {
  if (!request?.hasAttachment) return null;

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        try {
          const file = await downloadLeaveAttachment(request.id);
          saveBlob(file.blob, file.filename);
        } catch (failure) {
          toast.error(failure.response?.data?.message || "Attachment could not be downloaded");
        }
      }}
    > {tr("Attachment")} </Button>
  );
}
