import { useEffect, useState } from "react";
import { Camera, ScanFace } from "lucide-react";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import Modal from "@/components/ui/Modal";
import Progress from "@/components/ui/Progress";
import Spinner from "@/components/ui/Spinner";
import { useFaceEnrol } from "@/hooks/useFaceEnrol";
import { tr } from "@/i18n/translate";

const RETRYABLE = ["model", "denied", "busy", "constraints", "capture", "hidden", "server"];

const CONSENT_TEXT =
  "I agree to store a numeric face template to verify my check-ins. I can remove it at any time.";

const Preview = ({ videoRef, canvasRef, hidePreview }) => (
  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-card bg-ink">
    <div className="absolute inset-0 -scale-x-100">
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        muted
        playsInline
        autoPlay
        aria-label={tr("Camera preview")}
      />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
    </div>
    {hidePreview ? (
      <div className="absolute inset-0 flex items-center justify-center bg-ink">
        <Camera className="h-8 w-8 text-on-ink/70" aria-hidden="true" />
      </div>
    ) : null}
  </div>
);

export default function FaceEnrolModal({ open, onClose, onEnrolled }) {
  const [consent, setConsent] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConsent(false);
    setStarted(false);
  }, [open]);

  const { phase, reason, message, statusText, progress, total, videoRef, canvasRef, retry, stop } =
    useFaceEnrol({ open, onEnrolled, consent, started });

  const handleClose = () => {
    stop();
    onClose?.();
  };

  const busy = phase === "starting";
  const error = phase === "error";
  const retryable = error && RETRYABLE.includes(reason);
  const showPreview = phase === "starting" || phase === "capturing";
  const waiting = phase === "consent";

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={tr("Face enrolment")}
      description={tr("Five steady frames are combined into one numeric template.")}
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" className="w-full sm:w-auto" onClick={handleClose}> {tr("Cancel")} </Button>
          {retryable ? (
            <Button className="w-full sm:w-auto" onClick={retry}> {tr("Try again")} </Button>
          ) : waiting ? (
            <Button
              className="w-full sm:w-auto"
              onClick={() => setStarted(true)}
              disabled={!consent}
            > {tr("Enrol")} </Button>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4">
        <Preview videoRef={videoRef} canvasRef={canvasRef} hidePreview={!showPreview} />

        {waiting ? (
          <p className="text-sm text-text-2" role="status">
            {consent
              ? "Ready. Press Enrol to start the five captures."
              : "The camera starts after you agree below."}
          </p>
        ) : null}

        {busy ? (
          <p className="flex items-center gap-2 text-sm text-text-2" role="status">
            <Spinner /> {tr("Starting the camera and the face models")} </p>
        ) : null}

        {phase === "capturing" ? (
          <>
            <p className="text-sm text-text-2" role="status" aria-live="polite">
              {statusText}
            </p>
            <Progress
              value={progress}
              max={total}
              label={tr("Captures")}
              hint={`${progress} of ${total}`}
            />
          </>
        ) : null}

        {phase === "submitting" ? (
          <p className="flex items-center gap-2 text-sm text-text-2" role="status">
            <Spinner /> {tr("Sending the template")} </p>
        ) : null}

        {error ? (
          <p className="text-sm text-danger" role="alert">
            {message}
          </p>
        ) : null}

        {phase === "done" ? (
          <p className="text-sm text-success" role="status"> {tr("Enrolled. Your template is stored.")} </p>
        ) : null}

        <Checkbox
          label={CONSENT_TEXT}
          checked={consent}
          onChange={(event) => {
            setConsent(event.target.checked);
            if (!event.target.checked) setStarted(false);
          }}
          disabled={phase === "submitting" || phase === "done"}
        />

        <p className="flex items-start gap-2 text-xs text-muted">
          <ScanFace className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {tr("Only a numeric face template is averaged and sent. No photo or frame leaves this device.")} </p>
      </div>
    </Modal>
  );
}
