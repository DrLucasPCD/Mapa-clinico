/// <reference types="vite/client" />
const env = import.meta.env;

export const useStudyFirebaseEmulators = env.DEV && env.VITE_STUDY_FIREBASE_EMULATORS === '1';
export const studyGoogleEnabled = useStudyFirebaseEmulators || env.VITE_STUDY_GOOGLE_ENABLED === '1';
export const studyFirebaseConfig = useStudyFirebaseEmulators ? {
  apiKey: 'demo-local-only-key',
  authDomain: 'demo-mapa-clinico.firebaseapp.com',
  projectId: 'demo-mapa-clinico',
  appId: '1:0:web:demo',
} : env.VITE_STUDY_FIREBASE_API_KEY && env.VITE_STUDY_FIREBASE_AUTH_DOMAIN
  && env.VITE_STUDY_FIREBASE_PROJECT_ID && env.VITE_STUDY_FIREBASE_APP_ID ? {
    apiKey: env.VITE_STUDY_FIREBASE_API_KEY as string,
    authDomain: env.VITE_STUDY_FIREBASE_AUTH_DOMAIN as string,
    projectId: env.VITE_STUDY_FIREBASE_PROJECT_ID as string,
    appId: env.VITE_STUDY_FIREBASE_APP_ID as string,
  } : null;
