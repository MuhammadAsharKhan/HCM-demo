// Development only. A page can report faces, eye ratios and a descriptor
// without a camera, so the blink rule and the enrolment can be exercised in a
// browser. Every export returns null in a production build, and the build check
// greps the bundle for these names.

export const readFaceTestHook = () => {
  if (!import.meta.env.DEV) return null;
  if (typeof window === "undefined") return null;

  const hook = window.__faceTest;
  if (!hook) return null;
  if (typeof hook === "number") return { faces: hook, eyeRatio: null, descriptor: null };
  if (typeof hook.faces !== "number") return null;

  return {
    faces: hook.faces,
    eyeRatio: Number.isFinite(hook.eyeRatio) ? hook.eyeRatio : null,
    descriptor:
      Array.isArray(hook.descriptor) && hook.descriptor.length === 128
        ? hook.descriptor
        : null,
  };
};

export const fakeFaceDetections = (count, video) => {
  const width = video?.videoWidth || 640;
  const height = video?.videoHeight || 480;
  const box = {
    x: width * 0.3,
    y: height * 0.25,
    width: width * 0.4,
    height: height * 0.5,
  };

  return Array.from({ length: Math.max(0, count) }, () => ({ box }));
};

