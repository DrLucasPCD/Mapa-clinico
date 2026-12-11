import { readAccountReviews, recordAccountReview, readStudyValue, writeStudyValue, type ReviewKind } from './study-profiles';
const storageKey = 'mapa-training-review-v1';
export type TrainingReviewKind = ReviewKind;
export type TrainingReviewEntry = { kind: TrainingReviewKind; id: string };

export function getTrainingReview(): TrainingReviewEntry[] {
  const account = readAccountReviews();
  if (account) return account;
  try {
    const items: unknown = JSON.parse(readStudyValue(storageKey) ?? '[]');
    if (!Array.isArray(items)) return [];
    return items.filter((item): item is TrainingReviewEntry =>
      item && ['curriculum', 'visual', 'plantao', 'integrated', 'ecg', 'semester5'].includes(item.kind) && typeof item.id === 'string');
  } catch { return []; }
}

export function recordTrainingReview(kind: TrainingReviewKind, id: string, correct: boolean) {
  if (recordAccountReview(kind, id, correct)) return;
  try {
    const pending = getTrainingReview().filter(item => item.kind !== kind || item.id !== id);
    if (!correct) pending.push({ kind, id });
    writeStudyValue(storageKey, JSON.stringify(pending));
  } catch { /* A sessão continua disponível sem armazenamento local. */ }
}
