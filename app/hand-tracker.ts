/// <reference types="vite/client" />
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import binary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import simpleLoader from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.js?url';
import simpleBinary from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.wasm?url';
export async function tracker() {
  const simd = await FilesetResolver.isSimdSupported();
  return HandLandmarker.createFromOptions(
    {
      wasmLoaderPath: simd ? loader : simpleLoader,
      wasmBinaryPath: simd ? binary : simpleBinary,
    },
    {
      baseOptions: {
        modelAssetPath: '/tracking/hand_landmarker.task',
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minTrackingConfidence: 0.55,
    },
  );
}
