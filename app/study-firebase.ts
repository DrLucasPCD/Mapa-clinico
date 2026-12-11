import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserPopupRedirectResolver, browserSessionPersistence, connectAuthEmulator, createUserWithEmailAndPassword, getIdToken, GoogleAuthProvider, initializeAuth,
  onIdTokenChanged, reload, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut,
} from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore';
import { installStudySync, studyActivityKey } from './study-profiles';
import { studyFirebaseConfig, useStudyFirebaseEmulators } from './study-firebase-config';

if (!studyFirebaseConfig) throw new Error('Firebase de estudos ainda não configurado.');
const appName = 'mapa-clinico-estudos';
const app = getApps().some(item => item.name === appName) ? getApp(appName) : initializeApp(studyFirebaseConfig, appName);
const auth = initializeAuth(app, { persistence: browserSessionPersistence });
auth.languageCode = 'pt';
const firestore = getFirestore(app);
if (useStudyFirebaseEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9299', { disableWarnings: true });
  connectFirestoreEmulator(firestore, '127.0.0.1', 8180);
}

export type StudyUser = { uid: string; email: string | null; emailVerified: boolean };
export const watchStudyAuth = (observer: (user: StudyUser | null) => void) => onIdTokenChanged(auth, user => {
  observer(user ? { uid: user.uid, email: user.email, emailVerified: user.emailVerified } : null);
});

export async function enterStudyAccount(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email, password);
}
export async function enterStudyAccountWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  // Opt in to the popup resolver only here. Password login remains unchanged.
  await signInWithPopup(auth, provider, browserPopupRedirectResolver);
}
export async function createStudyAccount(email: string, password: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await sendEmailVerification(user);
}
export async function resendStudyVerification() {
  if (auth.currentUser && !auth.currentUser.emailVerified) await sendEmailVerification(auth.currentUser);
}
export async function refreshStudyVerification() {
  const user = auth.currentUser;
  if (!user) return false;
  await reload(user);
  await getIdToken(user, true);
  return user.emailVerified;
}
export const sendStudyPasswordReset = (email: string) => sendPasswordResetEmail(auth, email);
export const signOutStudyAccount = () => signOut(auth);

export function startStudyFirebaseSync(uid: string) {
  const progress = collection(firestore, 'studyAccounts', uid, 'activity');
  return installStudySync(
    uid,
    row => setDoc(doc(progress, studyActivityKey(row)), row),
    (onRows, onError) => onSnapshot(progress, { includeMetadataChanges: true }, snapshot => {
      // A cache/offline response does not certify a successful cloud load.
      if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites)
        onRows(snapshot.docs.map(row => row.data()));
    }, onError),
  );
}
