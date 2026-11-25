// Loads @vladmandic/face-api and its models once per page, and only the models a
// screen needs: the tiny detector for a plain check-in, plus the landmark and
// recognition nets when an enrolled face has to be compared.
const MODEL_URL = "/models";
const DETECTOR_OPTIONS = { inputSize: 224, scoreThreshold: 0.5 };

let faceApiPromise = null;
let detectorPromise = null;
let recognitionPromise = null;

const chooseBackend = async (tf) => {
  try {
    await tf.setBackend("webgl");
    await tf.ready();
    if (tf.getBackend() !== "webgl") await tf.setBackend("cpu");
  } catch {
    await tf.setBackend("cpu");
  }
  await tf.ready();
};

const loadFaceApi = () => {
  if (!faceApiPromise) {
    faceApiPromise = import("@vladmandic/face-api")
      .then(async (faceapi) => {
        await chooseBackend(faceapi.tf);
        return faceapi;
      })
      .catch((error) => {
        faceApiPromise = null;
        throw error;
      });
  }

  return faceApiPromise;
};

export const loadDetector = () => {
  if (!detectorPromise) {
    detectorPromise = loadFaceApi()
      .then(async (faceapi) => {
        await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
        return faceapi;
      })
      .catch((error) => {
        detectorPromise = null;
        throw error;
      });
  }

  return detectorPromise;
};

export const loadRecognition = () => {
  if (!recognitionPromise) {
    recognitionPromise = loadDetector()
      .then(async (faceapi) => {
        await Promise.all([
          faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        return faceapi;
      })
      .catch((error) => {
        recognitionPromise = null;
        throw error;
      });
  }

  return recognitionPromise;
};

export const detectorOptions = (faceapi) =>
  new faceapi.TinyFaceDetectorOptions(DETECTOR_OPTIONS);
