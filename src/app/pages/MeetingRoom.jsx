import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Copy, Video } from "lucide-react";
import toast from "react-hot-toast";
import BarsLoader from "@/components/brand/BarsLoader";
import DemoBanner from "@/demo/components/DemoBanner.jsx";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ErrorState from "@/components/ui/ErrorState";
import Switch from "@/components/ui/Switch";
import { joinMeeting, leaveMeeting } from "@/api/meetings.api";
import { getErrorMessage } from "@/lib/errors";
import {
  MEETING_UNAVAILABLE,
  installJitsiStub,
  loadMeetingProvider,
} from "@/lib/meetingProvider";
import { tr } from "@/i18n/translate";

const readFlag = (key, fallback) => {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value === "true";
  } catch {
    return fallback;
  }
};

export default function MeetingRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [joinedSignal, setJoinedSignal] = useState(false);
  const [mic, setMic] = useState(() => readFlag("app.meeting.mic", false));
  const [camera, setCamera] = useState(() => readFlag("app.meeting.camera", true));
  const [data, setData] = useState(null);
  const [meeting, setMeeting] = useState(null);
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const leftRef = useRef(false);

  useEffect(() => {
    installJitsiStub();
    try {
      if (sessionStorage.getItem(`app.room.${id}`)) {
        toast(tr("This meeting is already open in another tab."));
      }
      sessionStorage.setItem(`app.room.${id}`, "1");
    } catch {
      // A blocked session store only skips the duplicate-tab hint.
    }
    return () => {
      try {
        sessionStorage.removeItem(`app.room.${id}`);
      } catch {
        // Ignore.
      }
    };
  }, [id]);

  const leaveAndReturn = useCallback(async () => {
    if (leftRef.current) return;
    leftRef.current = true;
    try {
      await leaveMeeting(id);
    } catch {
      // Leaving is best effort.
    }
    apiRef.current?.dispose();
    navigate(`/meetings/${id}`, { replace: true });
  }, [id, navigate]);

  useEffect(() => {
    return () => {
      if (!leftRef.current && data) {
        leaveMeeting(id).catch(() => {});
      }
    };
  }, [data, id]);

  const enter = async () => {
    setLoading(true);
    setError("");
    try {
      const payload = await joinMeeting(id);
      setData(payload);
      setMeeting(payload);
      setReady(true);
      try {
        window.localStorage.setItem("app.meeting.mic", String(mic));
        window.localStorage.setItem("app.meeting.camera", String(camera));
      } catch {
        // A blocked store only skips remembering the choices.
      }
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!ready || !data || !containerRef.current) return undefined;
    let disposed = false;

    loadMeetingProvider(data.appId)
      .then((Provider) => {
        if (disposed) return;
        // The demo provider rejects before this line; no real domain is used.
        const api = new Provider("demo.invalid", {
          roomName: data.roomName,
          jwt: data.jwt,
          parentNode: containerRef.current,
          width: "100%",
          height: "100%",
          userInfo: { displayName: data.displayName, email: "" },
          configOverwrite: {
            prejoinPageEnabled: true,
            disableDeepLinking: true,
            subject: meeting?.title || "Meeting",
            startWithAudioMuted: mic,
            startWithVideoMuted: !camera,
            disableInviteFunctions: true,
            toolbarButtons: [
              "microphone",
              "camera",
              "desktop",
              "chat",
              "raisehand",
              "tileview",
              "participants-pane",
              "settings",
              "fullscreen",
              "hangup",
            ],
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_BRAND_WATERMARK: false,
            SHOW_POWERED_BY: false,
            MOBILE_APP_PROMO: false,
          },
        });
        apiRef.current = api;
        api.addListener("videoConferenceJoined", () => setJoinedSignal(true));
        api.addListener("videoConferenceLeft", leaveAndReturn);
        api.addListener("readyToClose", leaveAndReturn);
        api.addListener("errorOccurred", () => {
          setError(MEETING_UNAVAILABLE);
        });
      })
      .catch((failure) => setError(getErrorMessage(failure)));

    return () => {
      disposed = true;
    };
  }, [ready, data, meeting?.title, mic, camera, leaveAndReturn]);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(
        `${meeting?.title || "Meeting"}: ${window.location.origin}/meetings/${id}`
      );
      toast.success(tr("Invite text copied"));
    } catch {
      toast.error(tr("Could not copy the invite text"));
    }
  };

  if (error) {
    return (
      <>
      <DemoBanner />
      <main className="mx-auto flex min-h-dvh max-w-lg items-center px-4">
        <Card className="w-full p-6">
          <ErrorState
            title={tr("The room did not open")}
            message={error}
            onRetry={() => setError("")}
          />
          <Button className="mt-4" variant="secondary" onClick={() => navigate(`/meetings/${id}`)}> {tr("Back to the meeting")} </Button>
        </Card>
      </main>
      </>
    );
  }

  if (!ready) {
    return (
      <>
      <DemoBanner />
      <main className="flex min-h-dvh items-center justify-center bg-mist px-4">
        <Card className="w-full max-w-md p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-control bg-primary-soft text-primary">
            <Video className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-display text-xl font-extrabold">{tr("Join the meeting")}</h1>
          <p className="mt-1 text-sm text-muted"> {tr("Your microphone and camera choices are remembered on this device.")} </p>
          <div className="mt-5 space-y-3">
            <Switch
              label={tr("Join with microphone on")}
              checked={mic}
              onChange={(event) => setMic(event.target.checked)}
            />
            <Switch
              label={tr("Join with camera on")}
              checked={camera}
              onChange={(event) => setCamera(event.target.checked)}
            />
          </div>
          <p className="mt-4 text-xs text-muted"> {tr("The browser asks for permission inside the meeting. Use https or localhost.")} </p>
          <Button className="mt-5 w-full" onClick={enter} loading={loading}> {tr("Join meeting")} </Button>
          <Button
            className="mt-2 w-full"
            variant="ghost"
            onClick={() => navigate(`/meetings/${id}`)}
          >
            <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {tr("Back")} </Button>
        </Card>
      </main>
      </>
    );
  }

  return (
    <main className="flex h-dvh flex-col bg-ink text-on-primary">
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line px-3">
        <button
          type="button"
          onClick={leaveAndReturn}
          className="flex h-10 w-10 items-center justify-center rounded-control hover:bg-on-ink/10"
          aria-label={tr("Leave meeting")}
        >
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        </button>
        <p className="min-w-0 flex-1 truncate text-center font-display text-sm font-semibold">
          {meeting?.title || "Meeting"}
        </p>
        <button
          type="button"
          onClick={copyInvite}
          className="flex h-9 items-center gap-1.5 rounded-control px-2 text-xs hover:bg-on-ink/10"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Copy invite")} </button>
        {!joinedSignal ? <BarsLoader size={16} /> : null}
      </header>
      <div ref={containerRef} className="min-h-0 flex-1" />
    </main>
  );
}
