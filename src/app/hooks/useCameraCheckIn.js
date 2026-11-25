import { useCallback, useEffect, useRef, useState } from "react";
import { checkIn, getFaceStatus } from "@/api/attendance.api";
import cssColor from "@/lib/cssColor";
import { getErrorMessage } from "@/lib/errors";
import {
  createBlinkDetector,
  judgeFrame,
  averageEyeAspectRatio,
} from "@/lib/faceCapture";
import { detectorOptions, loadDetector, loadRecognition } from "@/lib/faceModels";
import { fakeFaceDetections, readFaceTestHook } from "@/lib/faceTest";
import {
  LOCATION_BLOCKED_MESSAGE,
  explainMediaError,
  hasMediaApi,
  isInsecureMediaContext,
  mediaErrorReason,
} from "@/lib/mediaErrors";

const CAMERA_CONSTRAINTS = {
  facingMode: "user",
  width: { ideal: 640 },
  height: { ideal: 480 },
};
const DETECTION_INTERVAL_MS = 200;
const GOOD_FRAMES_NEEDED = 5;
const MAX_ACCURACY_METERS = 100;
const MAX_LOCATION_TRIES = 3;

export const useCameraCheckIn = ({ open, onChecked }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(0);
  const runningRef = useRef(false);
  const lastRunRef = useRef(0);
  const goodFramesRef = useRef(0);
  const stoppedRef = useRef(true);
  const fixedRef = useRef(null);
  const submittingRef = useRef(false);
  const phaseRef = useRef("idle");
  const enrolledRef = useRef(false);
  const descriptorRef = useRef(null);
  const descriptorReadyRef = useRef(false);
  const blinkRef = useRef(null);
  const blinkDoneRef = useRef(false);

  const [phase, setPhase] = useState("idle");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [statusText, setStatusText] = useState("Starting the camera");
  const [location, setLocation] = useState(null);
  const [locationNote, setLocationNote] = useState("");
  const [tries, setTries] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [enrolled, setEnrolled] = useState(false);
  const [enrolmentUnknown, setEnrolmentUnknown] = useState(false);
  const [blinkDone, setBlinkDone] = useState(false);
  const [blinkHint, setBlinkHint] = useState("");
  const [descriptorReady, setDescriptorReady] = useState(false);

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

  const settlePhase = useCallback(() => {
    if (["starting", "submitting", "done", "error", "idle"].includes(phaseRef.current)) {
      return;
    }

    const steady = goodFramesRef.current >= GOOD_FRAMES_NEEDED;
    const fixed = fixedRef.current;
    const located = Boolean(fixed) && fixed.accuracy <= MAX_ACCURACY_METERS;
    const next = steady ? (located ? "confirmable" : "locating") : "detecting";

    if (phaseRef.current !== next) goToPhase(next);
  }, [goToPhase]);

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

  const readFix = useCallback(
    (position) => {
      const fix = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: Math.round(position.coords.accuracy),
      };

      fixedRef.current = fix;
      setLocation(fix);
      setLocationNote(
        fix.accuracy > MAX_ACCURACY_METERS
          ? `Location accuracy is ${fix.accuracy} m. Camera check-in needs 100 m or better.`
          : ""
      );
      settlePhase();
    },
    [settlePhase]
  );

  const handleLocationFailure = useCallback(
    (error) => {
      if (stoppedRef.current) return;

      if (error?.code === 1) {
        fail("location-denied", LOCATION_BLOCKED_MESSAGE);
        return;
      }
      if (error?.code === 2) {
        fail(
          "location-unavailable",
          "Your location is not available right now. Try again, or use the normal Check in button."
        );
        return;
      }
      if (error?.code === 3) {
        fail(
          "location-timeout",
          "Reading the location took too long. Try again, or use the normal Check in button."
        );
        return;
      }

      fail(
        "location-unknown",
        "The location could not be read. Try again, or use the normal Check in button."
      );
    },
    [fail]
  );

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      fail(
        "location-unsupported",
        "This browser cannot read a location, so camera check-in cannot work. Use the normal Check in button instead."
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(readFix, handleLocationFailure, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    });
  }, [fail, handleLocationFailure, readFix]);

  const retryLocation = useCallback(() => {
    if (tries >= MAX_LOCATION_TRIES - 1) return;
    setTries((current) => current + 1);
    setLocationNote("");
    requestLocation();
  }, [requestLocation, tries]);

  const drawBoxes = useCallback((detections) => {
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

  // The steady frame, the blink and the descriptor all belong to one face, so
  // an enrolled check-in reads them together.
  const readFrame = useCallback(async (faceapi, video) => {
    const hook = readFaceTestHook();
    if (hook) {
      return {
        detections: fakeFaceDetections(hook.faces, video),
        eyeRatio: hook.eyeRatio,
        descriptor: hook.descriptor,
        live: false,
      };
    }

    if (!enrolledRef.current) {
      const detections = await faceapi.detectAllFaces(video, detectorOptions(faceapi));
      return { detections, eyeRatio: null, descriptor: null, live: false };
    }

    const single = await faceapi
      .detectSingleFace(video, detectorOptions(faceapi))
      .withFaceLandmarks(true);

    return {
      detections: single ? [single.detection] : [],
      eyeRatio: single?.landmarks ? averageEyeAspectRatio(single.landmarks.positions) : null,
      descriptor: null,
      live: true,
    };
  }, []);

  const readDescriptor = useCallback(async (faceapi, video) => {
    const hook = readFaceTestHook();
    if (hook?.descriptor) return hook.descriptor;
    if (hook) return null;

    const described = await faceapi
      .detectSingleFace(video, detectorOptions(faceapi))
      .withFaceLandmarks(true)
      .withFaceDescriptor();

    return described?.descriptor ? Array.from(described.descriptor) : null;
  }, []);

  useEffect(() => {
    if (!open) {
      goToPhase("idle");
      return undefined;
    }

    let cancelled = false;
    const isCancelled = () => cancelled || stoppedRef.current;

    stoppedRef.current = false;
    goodFramesRef.current = 0;
    fixedRef.current = null;
    submittingRef.current = false;
    enrolledRef.current = false;
    descriptorRef.current = null;
    descriptorReadyRef.current = false;
    blinkRef.current = null;
    blinkDoneRef.current = false;
    setReason("");
    setMessage("");
    setLocation(null);
    setLocationNote("");
    setStatusText("Starting the camera");
    setEnrolled(false);
    setEnrolmentUnknown(false);
    setBlinkDone(false);
    setBlinkHint("");
    setDescriptorReady(false);
    goToPhase("starting");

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
          .then(async (frame) => {
            if (isCancelled()) return;

            drawBoxes(frame.detections);
            const verdict = judgeFrame(frame.detections, video);
            setStatusText(verdict.text);
            goodFramesRef.current = verdict.good ? goodFramesRef.current + 1 : 0;
            settlePhase();

            if (!verdict.good || goodFramesRef.current < GOOD_FRAMES_NEEDED) return;

            if (enrolledRef.current) {
              if (!blinkRef.current) blinkRef.current = createBlinkDetector();
              const blink = blinkRef.current.push(frame.eyeRatio);

              if (blink.state === "expired") {
                blinkRef.current = createBlinkDetector();
                setBlinkHint("The blink timed out. Blink once to confirm.");
              } else if (blink.blink && !blinkDoneRef.current) {
                blinkDoneRef.current = true;
                setBlinkDone(true);
                setBlinkHint("Blink detected.");
              }

              if (!descriptorRef.current) {
                descriptorRef.current = await readDescriptor(faceapi, video);
                if (descriptorRef.current && !isCancelled()) {
                  descriptorReadyRef.current = true;
                  setDescriptorReady(true);
                }
              }
            }
          })
          .catch(() => {})
          .finally(() => {
            runningRef.current = false;
          });
      };

      frameRef.current = requestAnimationFrame(tick);
    };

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

    const start = async () => {
      if (isInsecureMediaContext()) {
        fail("insecure", explainMediaError(null, "camera"));
        return;
      }
      if (!hasMediaApi("camera")) {
        fail(mediaErrorReason(null, "camera"), explainMediaError(null, "camera"));
        return;
      }

      requestLocation();

      const [media, model, status] = await Promise.allSettled([
        openCamera(),
        loadDetector(),
        getFaceStatus(),
      ]);

      if (isCancelled()) {
        if (media.status === "fulfilled") {
          media.value.getTracks().forEach((track) => track.stop());
        }
        return;
      }

      if (model.status === "rejected") {
        fail(
          "model",
          "The face model did not load. Check the connection and try again, or use the normal Check in button."
        );
        return;
      }
      if (media.status === "rejected") {
        fail(mediaErrorReason(media.reason, "camera"), explainMediaError(media.reason, "camera"));
        return;
      }

      // An enrolment check that fails lets a normal camera check-in through,
      // without the comparison, and the dialog says so.
      const enrolmentKnown = status.status === "fulfilled";
      const enrolledNow = enrolmentKnown && status.value?.enrolled === true;
      enrolledRef.current = enrolledNow;
      setEnrolled(enrolledNow);
      setEnrolmentUnknown(!enrolmentKnown);

      const stream = media.value;
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.play?.().catch(() => {});
      }

      if (enrolledNow) {
        setStatusText("Loading the face check");
        const recognition = await loadRecognition().catch(() => null);
        if (isCancelled()) return;
        if (!recognition) {
          fail(
            "model",
            "The face check did not load. Try again, or use the normal Check in button."
          );
          return;
        }
      }

      goToPhase("detecting");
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
  }, [
    open,
    attempt,
    drawBoxes,
    fail,
    goToPhase,
    readDescriptor,
    readFrame,
    requestLocation,
    settlePhase,
    stopAll,
  ]);

  const confirm = useCallback(async () => {
    const fix = fixedRef.current;
    if (submittingRef.current) return;
    if (phaseRef.current !== "confirmable" || !fix) return;
    if (enrolledRef.current && (!blinkDoneRef.current || !descriptorRef.current)) return;

    submittingRef.current = true;
    goToPhase("submitting");
    setMessage("");

    try {
      await checkIn({
        source: "camera",
        faceCount: 1,
        lat: fix.lat,
        lng: fix.lng,
        accuracy: fix.accuracy,
        ...(enrolledRef.current && descriptorRef.current
          ? { descriptor: descriptorRef.current }
          : {}),
      });
      stopAll();
      setStatusText("Checked in.");
      goToPhase("done");
      onChecked?.();
    } catch (error) {
      const status = error?.response?.status;
      const serverMessage = getErrorMessage(error);
      const mismatch = status === 422 && /face does not match/i.test(serverMessage);

      stopAll();
      setReason(mismatch ? "mismatch" : status === 409 ? "duplicate" : "server");
      setMessage(serverMessage);
      goToPhase("error");
      if (status === 409) onChecked?.();
    } finally {
      submittingRef.current = false;
    }
  }, [goToPhase, onChecked, stopAll]);

  const retry = useCallback(() => {
    setTries(0);
    setAttempt((current) => current + 1);
  }, []);

  return {
    phase,
    reason,
    message,
    statusText,
    location,
    locationNote,
    tries,
    triesLeft: Math.max(0, MAX_LOCATION_TRIES - 1 - tries),
    enrolled,
    enrolmentUnknown,
    blinkDone,
    blinkHint,
    descriptorReady,
    videoRef,
    canvasRef,
    confirm,
    retry,
    retryLocation,
    stop: stopAll,
  };
};

