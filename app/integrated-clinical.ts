import { readStudyValue } from './study-profiles';
import { cases } from './content';
import { visualTasks } from './visual-localization';

export const INTEGRATED_RESUME_KEY = 'mapa-integrated-avc-v1';
export const strokeCase = cases.find(item => item.id === '2604')!;
export const strokeImage = visualTasks.find(item => item.id === 'ct-mca')!;
export const strokeAtlas = [
  { id: 'middle_cerebral_artery_m1_segment_r', label: 'Artéria cerebral média direita · M1' },
  { id: 'precentral_gyrus_r', label: 'Giro pré-central direito' },
  { id: 'insular_branches_of_middle_cerebral_artery_m2_r', label: 'Ramos insulares direitos · M2' },
  { id: 'precentral_gyrus_l', label: 'Giro pré-central esquerdo · comparação' },
] as const;
export const strokeOrganIds: string[] = [
  ...strokeAtlas.map(item => item.id),
  'postcentral_gyrus_r', 'superior_frontal_gyrus_r', 'central_sulcus_r',
  'opercular_part_of_inferior_frontal_gyrus_r', 'triangular_part_of_inferior_frontal_gyrus_r',
];
export const canonicalId = (id: string) => id.replace(/_l$/, '_left').replace(/_r$/, '_right').replace(/_/g, '-');
export const territoryAnswers = [
  'Hemisfério esquerdo · território da cerebral média',
  'Hemisfério direito · território da cerebral média',
  'Cerebelo direito · circulação posterior',
];
export const correctTerritory = 1;
export type StudyMark = { x: number; y: number };
export type SessionStep = 0 | 1 | 2 | 3;
export type StudyState = { step: SessionStep; mark?: StudyMark; imageChecked?: boolean; choice?: number; choiceChecked?: boolean };
export const withinStrokeTarget = (mark: StudyMark) =>
  ((mark.x - strokeImage.target.x) / strokeImage.target.rx) ** 2 +
  ((mark.y - strokeImage.target.y) / strokeImage.target.ry) ** 2 <= 1;
export function getIntegratedStudy(): StudyState {
  try {
    const raw = JSON.parse(readStudyValue(INTEGRATED_RESUME_KEY) ?? '{}');
    const step: SessionStep = [0, 1, 2, 3].includes(raw.step) ? raw.step : 0;
    const mark = raw.mark && [raw.mark.x, raw.mark.y].every(v => typeof v === 'number' && v >= 0 && v <= 1) ? raw.mark as StudyMark : undefined;
    const choice = Number.isInteger(raw.choice) && raw.choice >= 0 && raw.choice < territoryAnswers.length ? raw.choice as number : undefined;
    return { step, mark, choice, imageChecked: Boolean(mark && raw.imageChecked === true), choiceChecked: Boolean(choice !== undefined && raw.choiceChecked === true) };
  } catch { return { step: 0 }; }
}
