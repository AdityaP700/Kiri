import type { FaceDetector } from '@mediapipe/tasks-vision';
import type { FaceBox } from './pixelize';

const WASM_BASE = '/mp/wasm';
const SHORT_RANGE_MODEL = '/mp/blaze_face_short_range.tflite';

let detectorPromise: Promise<FaceDetector | null> | null = null;

async function createDetector(): Promise<FaceDetector | null> {
  try {
    const { FilesetResolver, FaceDetector: MPFaceDetector } = await import('@mediapipe/tasks-vision');
    const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
    try {
      return await MPFaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SHORT_RANGE_MODEL, delegate: 'GPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.5,
      });
    } catch {
      return await MPFaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SHORT_RANGE_MODEL, delegate: 'CPU' },
        runningMode: 'IMAGE',
        minDetectionConfidence: 0.5,
      });
    }
  } catch {
    return null;
  }
}

function getDetector(): Promise<FaceDetector | null> {
  if (!detectorPromise) detectorPromise = createDetector();
  return detectorPromise;
}

/**
 * Detects faces in a bitmap or canvas using self-hosted MediaPipe BlazeFace.
 * Returns bounding boxes in source pixels, sorted by area ascending (smallest first).
 * Never throws; returns [] on any failure so photo conversion always succeeds.
 */
export async function detectFaces(bitmap: ImageBitmap | HTMLCanvasElement): Promise<FaceBox[]> {
  if (typeof window === 'undefined') return [];
  try {
    const detector = await getDetector();
    if (!detector) return [];
    const result = detector.detect(bitmap);
    const boxes: FaceBox[] = [];
    for (const det of result.detections) {
      const b = det.boundingBox;
      if (!b || b.width <= 0 || b.height <= 0) continue;
      boxes.push({ x: b.originX, y: b.originY, w: b.width, h: b.height });
    }
    boxes.sort((a, b) => (a.w * a.h) - (b.w * b.h));
    return boxes;
  } catch {
    return [];
  }
}
