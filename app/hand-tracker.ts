/// <reference types="vite/client" />
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';
import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import binary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import simpleLoader from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.js?url';
import simpleBinary from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.wasm?url';
async function visionFiles(){
  const simd=await FilesetResolver.isSimdSupported();
  return {wasmLoaderPath:simd?loader:simpleLoader,wasmBinaryPath:simd?binary:simpleBinary};
}
export async function tracker() {
  return HandLandmarker.createFromOptions(
    await visionFiles(),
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


// Anatomical landmarks only. No identification, recording, or remote frame upload.
export async function faceTracker(){
  return FaceLandmarker.createFromOptions(await visionFiles(),{
    baseOptions:{modelAssetPath:'/tracking/face_landmarker.task',delegate:'CPU'},
    runningMode:'VIDEO', numFaces:1, minFaceDetectionConfidence:.6,
    minFacePresenceConfidence:.60, minTrackingConfidence:.55,
    outputFaceBlendshapes:false, outputFacialTransformationMatrixes:false,
  });
}
