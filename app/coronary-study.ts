export const arteries = {
  DA: {
    id: 'anterior_interventricular_artery',
    name: 'Descendente anterior',
    wall: 'Anterior e septal',
    lead: 'V3',
  },
  Cx: {
    id: 'circumflex_artery_of_heart',
    name: 'Circunflexa',
    wall: 'Lateral e posterior',
    lead: 'V6',
  },
  CD: {
    id: 'right_coronary_artery',
    name: 'Coronária direita',
    wall: 'Inferior e ventricular direita',
    lead: 'III',
  },
} as const;
export type Artery = keyof typeof arteries;
export const levels = ['Proximal', 'Médio', 'Distal'];
export const obstruction = [0.16, 0.49, 0.79];
// Synthetic ST offsets (mm at 10 mm/mV). Limb leads share a single frontal vector.
export function coronaryCase(artery: Artery, level: number, left: boolean) {
  const proximal = level === 0,
    scale = [1, 0.78, 0.55][level];
  const inferior = artery === 'CD' ? !left : artery === 'Cx' && left;
  const st: Record<string, number> = {};
  function limbs(i: number, ii: number) {
    Object.assign(st, {
      I: i,
      II: ii,
      III: ii - i,
      aVR: -(i + ii) / 2,
      aVL: i - ii / 2,
      aVF: ii - i / 2,
    });
  }
  let note = '';
  if (artery === 'DA') {
    limbs(proximal ? 1 : 0.2, proximal ? -1 : 0);
    Object.assign(st, {
      V1: proximal ? 1.5 : 0.3,
      V2: proximal ? 3 : 1.7,
      V3: 3.4,
      V4: 3,
      V5: 1.6,
      V6: 0.6,
    });
    note = proximal
      ? 'Compare o supra anterior com I e aVL e procure a imagem recíproca nas inferiores.'
      : 'Observe V3 e V4. O exemplo distal concentra a alteração perto do ápice.';
  } else if (artery === 'Cx') {
    limbs(1.6, inferior ? 2.6 : 0.3);
    Object.assign(st, {
      V1: -1,
      V2: -1.7,
      V3: -1,
      V5: 1.7,
      V6: 2.2,
      V7: 1.6,
      V8: 1.4,
      V9: 1,
    });
    note =
      'Compare o infra em V1–V3 com o supra posterior em V7–V9. ' +
      (left
        ? 'Aqui a Cx também irriga a parede inferior.'
        : 'Neste exemplo predominam os achados laterais e posteriores.');
  } else {
    limbs(inferior ? -1 : -0.2, inferior ? 1.7 : 0.1);
    Object.assign(st, {
      V1: proximal ? 1 : 0.1,
      V3R: proximal ? 1.6 : 0.3,
      V4R: proximal ? 2.2 : 0.2,
      V7: inferior ? 0.8 : 0,
      V8: inferior ? 0.6 : 0,
    });
    note =
      (inferior
        ? 'Compare III e aVF com aVL. '
        : 'Na dominância esquerda, a descendente posterior vem da Cx. ') +
      (proximal
        ? 'Observe V4R para explorar o envolvimento do ventrículo direito.'
        : 'Neste cenário, a obstrução poupa os principais ramos do ventrículo direito.');
  }
  for (const id in st) st[id] *= scale;
  return { st, note, inferior };
}
