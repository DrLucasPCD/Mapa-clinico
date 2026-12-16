/// <reference types="vite/client" />
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import binary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import simpleLoader from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.js?url';
import simpleBinary from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.wasm?url';
export async function legTracker() {
  const simd = await FilesetResolver.isSimdSupported();
  return PoseLandmarker.createFromOptions(
    {
      wasmLoaderPath: simd ? loader : simpleLoader,
      wasmBinaryPath: simd ? binary : simpleBinary,
    },
    {
      baseOptions: {
        modelAssetPath: '/tracking/pose_lite.task',
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.6,
      minTrackingConfidence: 0.55,
    },
  );
}
