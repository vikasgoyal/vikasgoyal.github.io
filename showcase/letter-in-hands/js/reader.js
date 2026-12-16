// Camera + MediaPipe Hand Landmarker. Everything runs in the browser.
// numHands is a parameter so the two-handed (samyuta) stage can reuse this.

const VERSION = '1.4.0';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

function withTimeout(p, ms, what) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} timed out`)), ms))]);
}

/** Load the hand landmarker. Rejects if the library or model cannot be loaded. */
export async function createHandReader({ numHands = 1 } = {}) {
  const vision = await withTimeout(import(`${CDN}/vision_bundle.mjs`), 20000, 'library');
  const fileset = await withTimeout(vision.FilesetResolver.forVisionTasks(`${CDN}/wasm`), 20000, 'runtime');
  const opts = (delegate) => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO',
    numHands,
  });
  let landmarker;
  try {
    landmarker = await withTimeout(vision.HandLandmarker.createFromOptions(fileset, opts('GPU')), 25000, 'model');
  } catch {
    landmarker = await withTimeout(vision.HandLandmarker.createFromOptions(fileset, opts('CPU')), 25000, 'model');
  }
  let last = -1;
  return {
    /** @returns {{image: Array, world: Array}|null} landmarks of the first hand */
    read(video, now) {
      if (video.readyState < 2) return undefined;
      if (video.currentTime === last) return undefined; // no new frame
      last = video.currentTime;
      const r = landmarker.detectForVideo(video, now);
      if (!r.landmarks || !r.landmarks.length) return null;
      return { image: r.landmarks[0], world: (r.worldLandmarks && r.worldLandmarks[0]) || r.landmarks[0], all: r };
    },
    close() { landmarker.close(); },
  };
}

export function hasCamera() {
  return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

export async function openCamera(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
  });
  video.srcObject = stream;
  video.muted = true;
  video.setAttribute('playsinline', '');
  await video.play();
  return stream;
}

export function closeCamera(video) {
  const s = video.srcObject;
  if (s) s.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
}
