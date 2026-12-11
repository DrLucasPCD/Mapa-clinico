/** No arbitrary browser values, patient notes, uploaded files or media go to Firebase. */
export type CompletionKind = 'integrated' | 'plantao' | 'semester5' | 'case';
export type ReviewKind = 'integrated' | 'plantao' | 'semester5' | 'ecg' | 'visual' | 'curriculum';
export type StudyActivity =
  | { type: 'completion'; kind: CompletionKind; id: string; at: number }
  | { type: 'review'; kind: ReviewKind; id: string; at: number; needsReview: boolean };

const completionKinds: readonly string[] = ['integrated', 'plantao', 'semester5', 'case'];
const reviewKinds: readonly string[] = ['integrated', 'plantao', 'semester5', 'ecg', 'visual', 'curriculum'];
const activityIdPattern = /^[a-z0-9][a-z0-9_~/-]{0,119}$/;
const guestCompletions = 'mapa-completed-v1';
const guestReviews = 'mapa-training-review-v1';
const guestIntegrated = 'mapa-integrated-avc-v1';

function read(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function save(key: string, value: string) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
function array(key: string): unknown[] {
  try {
    const data: unknown = JSON.parse(read(key) ?? '[]');
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export function isStudyActivity(raw: unknown): raw is StudyActivity {
  if (!raw || typeof raw !== 'object') return false;
  const data = raw as Record<string, unknown>;
  if (typeof data.id !== 'string' || !activityIdPattern.test(data.id)
    || typeof data.at !== 'number' || !Number.isSafeInteger(data.at) || data.at < 0 || data.at > 20_000_000_000_000
    || typeof data.kind !== 'string') return false;
  if (data.type === 'completion') return Object.keys(data).length === 4 && completionKinds.includes(data.kind);
  return data.type === 'review' && Object.keys(data).length === 5
    && reviewKinds.includes(data.kind) && typeof data.needsReview === 'boolean';
}

export const studyActivityKey = (entry: StudyActivity) =>
  `${entry.type}:${entry.kind}:${entry.id.replaceAll('/', '!')}`;
function entryMap(items: readonly unknown[]) {
  return new Map(items.filter(isStudyActivity).map(item => [studyActivityKey(item), item]));
}
type Transport = (entry: StudyActivity) => Promise<void>;
type AccountScope = {
  uid: string;
  rows: Map<string, StudyActivity>;
  pending: Map<string, StudyActivity>;
  running: Set<string>;
  transport?: Transport;
  error: boolean;
  awaitingServer: boolean;
  unsubscribe?: () => void;
};
let active: AccountScope | undefined;
let revision = 0;
const listeners = new Set<() => void>();
export function subscribeStudyActivity(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export const studyActivityRevision = () => revision;
const publish = () => { revision++; listeners.forEach(listener => listener()); };
const accountKey = (uid: string, key: string) => `mapa-auth:${encodeURIComponent(uid)}:${key}`;
const cacheKey = (uid: string) => accountKey(uid, 'activity-cache-v1');
const queueKey = (uid: string) => accountKey(uid, 'activity-pending-v1');
const persistRows = (scope: AccountScope) => save(cacheKey(scope.uid), JSON.stringify([...scope.rows.values()]));
const persistPending = (scope: AccountScope) => save(queueKey(scope.uid), JSON.stringify([...scope.pending.values()]));

export function readStudyValue(key: string) { return read(active ? accountKey(active.uid, key) : key); }
export function writeStudyValue(key: string, value: string) { return save(active ? accountKey(active.uid, key) : key, value); }

export function setStudyAccountScope(uid?: string) {
  if (active?.uid === uid) return;
  active?.unsubscribe?.();
  active = uid ? {
    uid,
    rows: entryMap(array(cacheKey(uid))),
    pending: entryMap(array(queueKey(uid))),
    running: new Set(),
    error: false,
    awaitingServer: true,
  } : undefined;
  publish();
}

export function getStudySyncStatus() {
  return { pending: active?.pending.size ?? 0, error: active?.error ?? false, awaitingServer: active?.awaitingServer ?? false };
}

function flush(scope: AccountScope) {
  if (!scope.transport || active !== scope) return;
  for (const [id, row] of scope.pending) {
    if (scope.running.has(id)) continue;
    scope.running.add(id);
    void scope.transport(row).then(() => {
      scope.running.delete(id);
      if (active !== scope) return;
      // A newer response can replace an in-flight review; send it after this one.
      if (scope.pending.get(id) === row) scope.pending.delete(id);
      scope.rows.set(id, row);
      persistRows(scope);
      persistPending(scope);
      publish();
      flush(scope);
    }).catch(() => {
      scope.running.delete(id);
      if (active !== scope) return;
      scope.error = true;
      publish(); // Keep the pending entry queued; retry only on request/reconnection.
    });
  }
}

export function installStudySync(uid: string, transport: Transport, listen: (
  onRows: (rows: unknown[]) => void, onError: () => void,
) => () => void) {
  const scope = active;
  if (!scope || scope.uid !== uid) return () => {};
  scope.unsubscribe?.();
  scope.transport = transport;
  scope.error = false;
  scope.awaitingServer = true;
  const unsubscribe = listen(rows => {
    if (active !== scope) return;
    scope.rows = entryMap(rows);
    scope.awaitingServer = false;
    persistRows(scope);
    publish();
  }, () => {
    if (active !== scope) return;
    scope.error = true;
    scope.awaitingServer = false;
    publish();
  });
  scope.unsubscribe = unsubscribe;
  publish();
  flush(scope);
  return () => {
    unsubscribe();
    if (scope.unsubscribe === unsubscribe) { scope.unsubscribe = undefined; scope.transport = undefined; }
  };
}

function localCompletions() {
  const items = entryMap(array(guestCompletions));
  // Preserve the pre-account AVC completion in the visitor profile.
  try {
    const legacy = JSON.parse(read(guestIntegrated) ?? '{}');
    const stroke: StudyActivity = { type: 'completion', kind: 'integrated', id: 'avc', at: 0 };
    if (legacy?.step === 3 && !items.has(studyActivityKey(stroke))) items.set(studyActivityKey(stroke), stroke);
  } catch { /* ignore malformed previous value */ }
  try {
    const prior = JSON.parse(read('mapa-case-journey-v1') ?? '{}');
    for (const [id, item] of Object.entries(prior)) {
      if (!/^\d+$/.test(id) || !(item as {completed?: boolean})?.completed) continue;
      const row: StudyActivity = { type: 'completion', kind: 'case', id, at: 0 };
      if (!items.has(studyActivityKey(row))) items.set(studyActivityKey(row), row);
    }
  } catch { /* do not import notes or raw records */ }
  return items;
}

function currentRows() {
  return active ? new Map([...active.rows, ...active.pending]) : localCompletions();
}

function append(entry: StudyActivity) {
  if (!isStudyActivity(entry)) return;
  const id = studyActivityKey(entry);
  if (active) {
    active.pending.set(id, entry);
    persistPending(active);
    flush(active);
  } else if (entry.type === 'completion') {
    const items = localCompletions();
    items.set(id, entry);
    save(guestCompletions, JSON.stringify([...items.values()]));
  }
  publish();
}

export function recordCompletedCase(kind: CompletionKind, id: string) {
  const row: StudyActivity = {
    type: 'completion', kind, id: kind === 'plantao' ? id.split('~')[0] : id, at: Date.now(),
  };
  if (!currentRows().has(studyActivityKey(row))) append(row);
}

export function getCompletedCases() {
  return [...currentRows().values()]
    .filter((row): row is Extract<StudyActivity, { type: 'completion' }> => row.type === 'completion')
    .sort((a, b) => b.at - a.at);
}

export function readAccountReviews() {
  if (!active) return undefined;
  return [...currentRows().values()]
    .filter((row): row is Extract<StudyActivity, { type: 'review' }> => row.type === 'review' && row.needsReview)
    .map(row => ({ kind: row.kind, id: row.id }));
}

export function recordAccountReview(kind: ReviewKind, id: string, correct: boolean) {
  if (!active) return false;
  append({ type: 'review', kind, id, at: Date.now(), needsReview: !correct });
  return true;
}

export function importGuestCompletions() {
  if (!active) return 0;
  const existing = currentRows();
  let added = 0;
  for (const [key, entry] of localCompletions()) {
    if (existing.has(key)) continue;
    append(entry); added++;
  }
  for (const item of array(guestReviews)) {
    if (!item || typeof item !== 'object') continue;
    const { kind, id } = item as { kind: ReviewKind; id: string };
    const row: StudyActivity = { type: 'review', kind, id, at: Date.now(), needsReview: true };
    if (!isStudyActivity(row) || existing.has(studyActivityKey(row))) continue;
    append(row); added++;
  }
  return added;
}
