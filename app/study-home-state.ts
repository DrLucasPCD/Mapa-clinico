import type { BrainScenarioId } from './brain-function';

export const integratedProgressKey = 'mapa-integrated-avc-v1';

export type IntegratedReviewStep = 1 | 2;
export type IntegratedProgress = 'new' | 'in-progress' | 'complete';

export function integratedProgress(raw: string | null): IntegratedProgress {
  if (!raw) return 'new';
  try {
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || !('step' in saved)) return 'new';
    if (saved.step === 3) return 'complete';
    if (saved.step === 1 || saved.step === 2) return 'in-progress';
  } catch {
    // A stale or damaged browser save should not prevent opening the app.
  }
  return 'new';
}

export function initialStudyRoute(hash: string): {
  workspace: 'case' | 'semester5' | 'home' | 'plantao' | 'integrated' | 'lab';
  hand?: boolean;
  leg?: boolean;
  guidedMotion?: boolean;
  brainPreset?: BrainScenarioId;
  reviewStep?: IntegratedReviewStep;
  ecgExercise?: string;
  semesterId?: string;
} {
  if (hash === '#atlas-doencas' || hash === '#atlas')
    return { workspace: 'case' };
  if (hash === '#plantao') return { workspace: 'plantao' };
  const [route, query] = hash.split('?', 2);
  if (route === '#estudo-5')
    return {
      workspace: 'semester5',
      semesterId: new URLSearchParams(query).get('topico') ?? undefined,
    };
  if ((route === '#perna' || route === '#mao') && new URLSearchParams(query).get('modo') === 'guiado')
    return route === '#perna' ? { workspace: 'lab', leg: true, guidedMotion: true } : { workspace: 'lab', hand: true, guidedMotion: true };
  if (route === '#perna') return {workspace:'lab',leg:true};
  if (route === '#mao') return {workspace:'lab',hand:true};
  if (route === '#ecg-holter')
    return {
      workspace: 'lab',
      ecgExercise: new URLSearchParams(query).get('exercicio') ?? undefined,
    };
  if (route === '#encefalo-funcional') {
    const requested = new URLSearchParams(query).get('cenario');
    const brainPreset =
      requested === 'seizure' ||
      requested === 'stroke' ||
      requested === 'delirium'
        ? requested
        : 'normal';
    return { workspace: 'lab', brainPreset };
  }
  if (route !== '#avc-integrado') return { workspace: 'home' };
  const review = new URLSearchParams(query).get('review');
  if (review === 'image') return { workspace: 'integrated', reviewStep: 1 };
  if (review === 'localization')
    return { workspace: 'integrated', reviewStep: 2 };
  return { workspace: 'integrated' };
}
