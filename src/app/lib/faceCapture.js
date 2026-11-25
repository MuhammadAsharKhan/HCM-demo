// Pure helpers for the face paths: no DOM, no camera, no network, so the blink
// rule and the descriptor maths can be unit tested with node:test.

export const DESCRIPTOR_LENGTH = 128;

// Five frames, half a second apart: about two and a half seconds of a steady
// face before the template is sent once.
export const ENROL_FRAME_COUNT = 5;
export const ENROL_FRAME_INTERVAL_MS = 500;

const MIN_FACE_WIDTH_RATIO = 0.2;
const MAX_OFFSET_X_RATIO = 0.25;
const MAX_OFFSET_Y_RATIO = 0.3;

const isDescriptor = (value) =>
  Array.isArray(value) &&
  value.length === DESCRIPTOR_LENGTH &&
  value.every((entry) => Number.isFinite(entry));

// One template per face: the five captures are averaged so a single odd frame
// does not decide the enrolment.
export const averageDescriptors = (descriptors) => {
  if (!Array.isArray(descriptors) || descriptors.length === 0) return null;
  if (!descriptors.every(isDescriptor)) return null;

  const total = new Array(DESCRIPTOR_LENGTH).fill(0);
  for (const descriptor of descriptors) {
    for (let index = 0; index < DESCRIPTOR_LENGTH; index += 1) {
      total[index] += descriptor[index];
    }
  }

  return total.map((value) => value / descriptors.length);
};

const distanceBetween = (first, second) =>
  Math.hypot(first.x - second.x, first.y - second.y);

// Eye aspect ratio for six points around one eye: the two corner points plus
// four lid points. Closed eyes drop below 0.2, open eyes sit well above 0.25.
export const eyeAspectRatio = (points) => {
  if (!Array.isArray(points) || points.length !== 6) return null;
  if (!points.every((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y))) {
    return null;
  }

  const width = distanceBetween(points[0], points[3]);
  if (width === 0) return null;

  const height =
    distanceBetween(points[1], points[5]) + distanceBetween(points[2], points[4]);
  return height / (2 * width);
};

// The 68-point layout keeps the left eye at 36 to 41 and the right at 42 to 47.
export const averageEyeAspectRatio = (landmarks) => {
  if (!Array.isArray(landmarks) || landmarks.length < 48) return null;

  const left = eyeAspectRatio(landmarks.slice(36, 42));
  const right = eyeAspectRatio(landmarks.slice(42, 48));
  if (left === null || right === null) return null;

  return (left + right) / 2;
};

/**
 * A blink needs at least two closed frames (ratio under 0.2) and the eyes open
 * again (over 0.25) within 3 seconds. The whole check gives up after 10.
 */
export const createBlinkDetector = ({
  closedRatio = 0.2,
  openRatio = 0.25,
  closedFramesNeeded = 2,
  closeToOpenMs = 3000,
  totalMs = 10000,
  now = () => Date.now(),
} = {}) => {
  let startedAt = null;
  let closedAt = null;
  let closedFrames = 0;
  let done = false;
  let expired = false;

  const state = () => {
    if (done) return "done";
    if (expired) return "expired";
    return closedFrames > 0 ? "closed" : "waiting";
  };

  const reset = () => {
    startedAt = null;
    closedAt = null;
    closedFrames = 0;
    done = false;
    expired = false;
  };

  const push = (ratio) => {
    const at = now();
    if (startedAt === null) startedAt = at;

    if (done) return { state: "done", blink: true, closedFrames };
    if (expired) return { state: "expired", blink: false, closedFrames };

    if (at - startedAt > totalMs) {
      expired = true;
      return { state: "expired", blink: false, closedFrames };
    }

    if (Number.isFinite(ratio) && ratio < closedRatio) {
      closedFrames += 1;
      if (closedAt === null) closedAt = at;
      return { state: state(), blink: false, closedFrames };
    }

    if (Number.isFinite(ratio) && ratio > openRatio) {
      const reopened = closedAt !== null && at - closedAt <= closeToOpenMs;
      if (closedFrames >= closedFramesNeeded && reopened) {
        done = true;
        return { state: "done", blink: true, closedFrames };
      }

      closedFrames = 0;
      closedAt = null;
    }

    return { state: state(), blink: false, closedFrames };
  };

  return { push, reset, state };
};

// One face, big enough and near the middle. Shared by check-in and enrolment.
export const judgeFrame = (detections, video) => {
  const width = video?.videoWidth || 0;
  const height = video?.videoHeight || 0;

  if (!Array.isArray(detections) || detections.length === 0) {
    return { good: false, text: "No face in view." };
  }
  if (detections.length > 1) {
    return { good: false, text: "More than one face. Only one person can continue." };
  }

  const box = detections[0].box ?? detections[0];
  if (!box || box.width < width * MIN_FACE_WIDTH_RATIO) {
    return { good: false, text: "Move closer to the camera." };
  }

  const centreX = box.x + box.width / 2;
  const centreY = box.y + box.height / 2;
  const offCentre =
    Math.abs(centreX - width / 2) > width * MAX_OFFSET_X_RATIO ||
    Math.abs(centreY - height / 2) > height * MAX_OFFSET_Y_RATIO;

  if (offCentre) return { good: false, text: "Move your face to the middle of the frame." };

  return { good: true, text: "Face detected. Hold still." };
};
