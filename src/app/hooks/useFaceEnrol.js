import { useCallback, useEffect, useRef, useState } from "react";
import { enrollFace } from "@/api/attendance.api";
import cssColor from "@/lib/cssColor";
import { getErrorMessage } from "@/lib/errors";
import {
  ENROL_FRAME_COUNT,
  ENROL_FRAME_INTERVAL_MS,
  averageDescriptors,
  judgeFrame,
} from "@/lib/faceCapture";
import { detectorOptions, loadRecognition } from "@/lib/faceModels";
import { fakeFaceDetections, readFaceTestHook } from "@/lib/faceTest";
import { explainMediaError, hasMediaApi, isInsecureMediaContext, mediaErrorReason } from "@/lib/mediaErrors";

const CAMERA_CONSTRAINTS = {
  facingMode: "user",
  width: { ideal: 640 },
  height: { ideal: 480 },
};
const DETECTION_INTERVAL_MS = 200;

export const useFaceEnrol = ({ open, onEnrolled, consent = false, started = false }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(0);
  const runningRef = useRef(false);
  const lastRunRef = useRef(0);
  const lastCaptureRef = useRef(0);
  const capturedRef = useRef([]);
  const stoppedRef = useRef(true);
  const phaseRef = useRef("idle");

  const [phase, setPhase] = useState("idle");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [statusText, setStatusText] = useState("Starting the camera");
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);

  const goToPhase = useCallback((next) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    stream?.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const stopLoop = useCallback(() => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    runningRef.current = false;
  }, []);

  const stopAll = useCallback(() => {
    stoppedRef.current = true;
    stopLoop();
    stopStream();
  }, [stopLoop, stopStream]);

  useEffect(() => () => stopAll(), [stopAll]);

  const fail = useCallback(
    (nextReason, nextMessage) => {
      stopAll();
      setReason(nextReason);
      setMessage(nextMessage);
      setStatusText("");
      goToPhase("error");
    },
    [goToPhase, stopAll]
  );

  const drawBox = useCallback((detections) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const width = video.videoWidth || 0;
    const height = video.videoHeight || 0;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.lineWidth = 3;
    context.strokeStyle = cssColor("--camera-box", "transparent");

    for (const detection of detections) {
      const box = detection.box ?? detection;
      context.strokeRect(box.x, box.y, box.width, box.height);
    }
  }, []);

  const submit = useCallback(
    async (descriptors) => {
      const template = averageDescriptors(descriptors);
      if (!template) {
        fail("capture", "The captures could not be combined. Try again in better light.");
        return;
      }

      stopAll();
      goToPhase("submitting");

      try {
        await enrollFace(template, true);
        goToPhase("done");
        onEnrolled?.();
      } catch (error) {
        setReason("server");
        setMessage(getErrorMessage(error));
        goToPhase("error");
      }
    },
    [fail, goToPhase, onEnrolled, stopAll]
  );

  useEffect(() => {
    if (!open) {
      goToPhase("idle");
      return undefined;
    }

    // Nothing is captured, and no model is downloaded, before the consent box
    // is ticked and the Enrol button is pressed.
    if (!consent || !started) {
      stopAll();
      goToPhase("consent");
      return undefined;
    }

    let cancelled = false;
    const isCancelled = () => cancelled || stoppedRef.current;

    stoppedRef.current = false;
    capturedRef.current = [];
    lastCaptureRef.current = 0;
    setReason("");
    setMessage("");
    setProgress(0);
    setStatusText("Starting the camera");
    goToPhase("starting");

    const openCamera = async () => {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: CAMERA_CONSTRAINTS,
          audio: false,
        });
      } catch (error) {
        if (error?.name !== "OverconstrainedError") throw error;
        return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
    };

    const readFrame = async (faceapi, video) => {
      const hook = readFaceTestHook();
      if (hook) {
        return {
          detections: fakeFaceDetections(hook.faces, video),
          descriptor: hook.descriptor,
        };
      }

      const single = await faceapi
        .detectSingleFace(video, detectorOptions(faceapi))
        .withFaceLandmarks(true)
        .withFaceDescriptor();

      return {
        detections: single ? [single.detection] : [],
        descriptor: single?.descriptor ? Array.from(single.descriptor) : null,
      };
    };

    const startLoop = (faceapi) => {
      const tick = () => {
        if (isCancelled()) return;
        frameRef.current = requestAnimationFrame(tick);

        if (runningRef.current) return;
        if (performance.now() - lastRunRef.current < DETECTION_INTERVAL_MS) return;
        lastRunRef.current = performance.now();
        runningRef.current = true;

        const video = videoRef.current;
        if (!video || video.readyState < 2) {
          runningRef.current = false;
          return;
        }

        readFrame(faceapi, video)
          .then((frame) => {
            if (isCancelled()) return;

            drawBox(frame.detections);
            const verdict = judgeFrame(frame.detections, video);
            setStatusText(verdict.text);

            if (!verdict.good) {
              if (capturedRef.current.length > 0) {
                capturedRef.current = [];
                setProgress(0);
              }
              return;
            }

            const due =
              performance.now() - lastCaptureRef.current >= ENROL_FRAME_INTERVAL_MS;
            if (!due || !frame.descriptor) return;

            lastCaptureRef.current = performance.now();
            capturedRef.current = [...capturedRef.current, frame.descriptor];
            setProgress(capturedRef.current.length);

            if (capturedRef.current.length >= ENROL_FRAME_COUNT) {
              submit(capturedRef.current);
            }
          })
          .catch(() => {})
          .finally(() => {
            runningRef.current = false;
          });
      };

      frameRef.current = requestAnimationFrame(tick);
    };

    const start = async () => {
      if (isInsecureMediaContext()) {
        fail("insecure", explainMediaError(null, "camera"));
        return;
      }
      if (!hasMediaApi("camera")) {
        fail(mediaErrorReason(null, "camera"), explainMediaError(null, "camera"));
        return;
      }

      const [media, model] = await Promise.allSettled([openCamera(), loadRecognition()]);

      if (isCancelled()) {
        if (media.status === "fulfilled") {
          media.value.getTracks().forEach((track) => track.stop());
        }
        return;
      }

      if (model.status === "rejected") {
        // The demo stubs face enrolment; this is the friendly demo sentence.
        fail("unsupported", getErrorMessage(model.reason));
        return;
      }
      if (media.status === "rejected") {
        fail(mediaErrorReason(media.reason, "camera"), explainMediaError(media.reason, "camera"));
        return;
      }

      streamRef.current = media.value;
      const video = videoRef.current;
      if (video) {
        video.srcObject = media.value;
        video.play?.().catch(() => {});
      }

      goToPhase("capturing");
      setStatusText("Looking for your face");
      startLoop(model.value);
    };

    start();

    const onVisibilityChange = () => {
      if (document.visibilityState !== "hidden") return;
      fail("hidden", "The camera stopped because the tab was hidden. Try again.");
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stopAll();
    };
  }, [open, consent, started, attempt, drawBox, fail, goToPhase, stopAll, submit]);

  const retry = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  return {
    phase,
    reason,
    message,
    statusText,
    progress,
    total: ENROL_FRAME_COUNT,
    videoRef,
    canvasRef,
    retry,
    stop: stopAll,
  };
};

