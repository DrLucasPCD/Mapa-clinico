// Start Auth and Firestore emulators using the demo project specified in firebase.json.
// This test is hard-wired to localhost, using only synthetic users.
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { applyActionCode, connectAuthEmulator, createUserWithEmailAndPassword, getAuth, getIdToken,
  sendEmailVerification, signOut } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer,
  getFirestore, setDoc, terminate } from 'firebase/firestore';
const projectId = 'demo-mapa-clinico';
const authOrigin = 'http://127.0.0.1:9299';
const labels = ['one', 'two', 'visitor'];
const clients = labels.map(name => {
  const app = initializeApp({ projectId, apiKey:'demo-local-only-key', appId:'1:0:web:demo' }, name);
  const auth = getAuth(app);
  connectAuthEmulator(auth, authOrigin, { disableWarnings:true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8180);
  return { app, auth, db };
});
const base = { type:'completion', kind:'plantao', id:'pneumo', at:Date.now() };
const probe = (db, uid, id = 'completion:plantao:pneumo') => doc(db, 'studyAccounts', uid, 'activity', id);
const denied = { code: 'permission-denied' };
const stamp = Date.now().toString(36);
async function account(client, suffix) {
  const email = `mapa-${stamp}-${suffix}@example.test`;
  const { user } = await createUserWithEmailAndPassword(client.auth, email, 'not-a-real-password-87');
  return {
    user, async verify() {
      await sendEmailVerification(user);
      const response = await fetch(`${authOrigin}/emulator/v1/projects/${projectId}/oobCodes`);
      assert(response.ok);
      const { oobCodes } = await response.json();
      const code = oobCodes.find(item => item.email === email)?.oobCode;
      assert(code);
      await applyActionCode(client.auth, code);
      await user.reload();
      await getIdToken(user, true);
      assert.equal(user.emailVerified, true);
    },
  };
}
try {
  const [one, two, visitor] = clients;
  const first = await account(one, 'one');
  await assert.rejects(setDoc(probe(one.db, first.user.uid), base), denied);
  await first.verify();
  const second = await account(two, 'two');
  await second.verify();
  await setDoc(probe(one.db, first.user.uid), base);
  const review = {type:'review',kind:'plantao',id:'pneumo~13/clinical/1',at:Date.now(),needsReview:true};
  const reviewDoc = probe(one.db, first.user.uid, 'review:plantao:pneumo~13!clinical!1');
  await setDoc(reviewDoc, review);
  assert.equal((await getDocFromServer(reviewDoc)).data().needsReview, true);
  await setDoc(reviewDoc, {...review, needsReview:false});
  assert.equal((await getDocFromServer(reviewDoc)).data().needsReview, false);
  await assert.rejects(setDoc(probe(one.db, first.user.uid), {...base, note:'not permitted'}), denied);
  await assert.rejects(setDoc(probe(one.db, first.user.uid, 'completion:plantao:other'), base), denied);
  await assert.rejects(getDocFromServer(probe(two.db, first.user.uid)), denied);
  await assert.rejects(getDocsFromServer(collection(two.db, 'studyAccounts', first.user.uid, 'activity')), denied);
  await assert.rejects(setDoc(probe(two.db, first.user.uid), base), denied);
  await assert.rejects(getDocFromServer(probe(visitor.db, first.user.uid)), denied);
  await setDoc(probe(two.db, second.user.uid), {...base, at:base.at+1});
  assert.equal((await getDocFromServer(probe(two.db, second.user.uid))).data().at, base.at+1);
  assert.equal((await getDocFromServer(probe(one.db, first.user.uid))).data().at, base.at);
  console.log('Firebase emulator: verified owners are isolated and arbitrary data are denied.');
} finally {
  for (const { app, auth, db } of clients) {
    await signOut(auth);
    await terminate(db);
    await deleteApp(app);
  }
}
