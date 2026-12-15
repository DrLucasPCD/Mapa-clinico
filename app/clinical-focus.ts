import type { SavedModel } from './disease-model';
export type Focus = SavedModel & { secondary?: string; phase?: string };

const base = { female: false, lateral: false, amount: 72 };
const findings: Record<string, Focus> = {
  '2604': {
    ...base,
    title: 'Isquemia no território da cerebral média direita',
    region: 'Giro pré-central direito',
    kind: 'ischemia',
    target: 'precentral_gyrus_r',
    lateral: true,
    context: [
      'postcentral_gyrus_r',
      'superior_frontal_gyrus_r',
      'middle_frontal_gyrus_r',
      'supramarginal_gyrus_r',
      'parietal_branches_of_middle_cerebral_artery_r',
    ],
  },
  '87566': {
    ...base,
    title: 'Focos de abscesso à esquerda',
    region: 'Regiões parieto-occipital e temporal',
    target: 'superior_occipital_gyri_l',
    secondary: 'middle_temporal_gyrus_l',
    lateral: true,
    kind: 'abscess',
    context: [
      'middle_temporal_gyrus_l',
      'angular_gyrus_l',
      'superior_parietal_lobule_l',
      'occipital_pole_l',
      'inferior_temporal_gyrus_l',
    ],
  },
  '164685': {
    ...base,
    title: 'Fratura do colo do 5º metacarpo',
    region: 'Mão direita',
    target: 'fifth_metacarpal_bone_r',
    context: ['fourth_metacarpal_bone_r', 'third_metacarpal_bone_r'],
    kind: 'fracture',
  },
  biliary: {
    ...base,
    title: 'Cálculos na vesícula',
    region: 'Vesícula biliar',
    target: 'gallbladder',
    kind: 'stones',
    context: ['liver', 'duodenum'],
  },
};
export function clinicalFocus(id: string, index = 0): Focus | undefined {
  const key =
    (
      {
        stroke: '2604',
        'fever-focal': '87566',
        'hand-trauma': '164685',
      } as Record<string, string>
    )[id] ?? id;
  if (!Object.hasOwn(findings, key)) return;
  const model = findings[key];
  if (key !== '2604') return model;
  return {
    ...model,
    amount: index === 1 ? 85 : 42,
    phase: index === 1 ? 'Controle · 1 dia depois' : 'Admissão',
  };
}
