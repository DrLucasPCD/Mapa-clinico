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

// Discrete teaching scenarios. No conversion from time or ST amplitude to infarct size.
export type PerfusionStage =
  | 'normal'
  | 'early'
  | 'late'
  | 'rescued'
  | 'residual';
export function perfusion(stage: PerfusionStage, collaterals: boolean) {
  const blocked = stage === 'early' || stage === 'late';
  const injury = stage === 'late' || stage === 'residual';
  const reopened = stage === 'rescued' || stage === 'residual';
  const indirect = blocked && collaterals;
  return {
    blocked,
    injury,
    reopened,
    indirect,
    title: {
      normal: 'Perfusão preservada',
      early: 'Isquemia inicial',
      late: 'Isquemia prolongada',
      rescued: 'Reperfusão precoce',
      residual: 'Reperfusão após necrose',
    }[stage],
    oxygen: blocked
      ? indirect
        ? 'Parcial'
        : 'Muito baixo'
      : reopened
        ? 'Restabelecido'
        : 'Preservado',
    contraction: injury
      ? 'Perda regional'
      : reopened
        ? 'Atordoamento'
        : blocked
          ? 'Reduzida'
          : 'Preservada',
    // These factors only drive graphics in a sample ECG, never clinical measurements.
    stExample:
      stage === 'normal'
        ? 0
        : reopened
          ? injury
            ? 0.45
            : 0.15
          : indirect
            ? 0.68
            : 1,
    wallColor: blocked
      ? indirect
        ? '#a887ee'
        : '#8362d8'
      : reopened
        ? '#2cbdaa'
        : '#de7564',
    text: {
      normal:
        'O sangue chega ao miocárdio pelas coronárias. No ventrículo esquerdo, a perfusão predomina na diástole, quando o músculo relaxa.',
      early:
        'Com menos oxigênio, cai a produção de ATP nas mitocôndrias. A glicólise anaeróbia sustenta parte da demanda, o meio se acidifica e o músculo perde força. A lesão ainda pode ser reversível.',
      late: 'Se a isquemia grave persiste, falham as bombas iônicas, há sobrecarga de cálcio e dano às membranas. Neste exemplo, a necrose começa junto à cavidade e avança em direção ao epicárdio.',
      rescued:
        'O oxigênio volta a chegar ao tecido viável. Mesmo com a artéria aberta, a contração pode continuar reduzida por algum tempo. É o chamado atordoamento miocárdico.',
      residual:
        'O fluxo retorna à artéria e pode preservar a borda viável. As células já necrosadas não voltam a contrair. A microcirculação também pode permanecer comprometida mesmo após a reabertura.',
    }[stage],
  };
}
export function flowSegments(
  level: number,
  blocked: boolean,
  indirect: boolean,
) {
  const end = obstruction[level];
  const direct = { from: 0, to: blocked ? end : 1 };
  return blocked && indirect ? [direct, { from: 1, to: end }] : [direct];
}

// Teaching clock for one complete, sustained occlusion. The illustrative landmark
// is based on PMC6932424, not a cutoff for diagnosing necrosis or deciding care.
export function timeline(
  minutes: number,
  reopened: boolean,
  collaterals: boolean,
) {
  const time = Math.min(240, Math.max(0, minutes));
  const late = time >= 30;
  const stage: PerfusionStage = reopened
    ? late
      ? 'residual'
      : 'rescued'
    : late
      ? 'late'
      : 'early';
  const damage = late
    ? (0.12 + (0.88 * (time - 30)) / 210) * (collaterals ? 0.55 : 1)
    : 0;
  const mixing = (a: string, b: string, k: number) =>
    '#' +
    [1, 3, 5]
      .map((i) => {
        const start = parseInt(a.slice(i, i + 2), 16),
          end = parseInt(b.slice(i, i + 2), 16);
        return Math.round(start + (end - start) * k)
          .toString(16)
          .padStart(2, '0');
      })
      .join('');
  const violet = perfusion(stage, collaterals).wallColor;
  const color = reopened
    ? violet
    : mixing(
        mixing('#bc6456', violet, Math.min(1, time / 30)),
        '#423653',
        damage,
      );
  return { stage, damage, color };
}
