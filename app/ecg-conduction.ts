export const conductionSteps = [
  {
    id: 'sinus', label: 'Nó sinoatrial', wave: 'Início da onda P',
    detail: 'O impulso nasce na parte superior do átrio direito, junto à entrada da veia cava superior.',
  },
  {
    id: 'atria', label: 'Átrios', wave: 'Onda P',
    detail: 'A ativação se espalha pelo miocárdio dos dois átrios e chega ao nó atrioventricular.',
  },
  {
    id: 'av', label: 'Nó atrioventricular', wave: 'Segmento PR',
    detail: 'A condução desacelera no nó AV, dando tempo para o enchimento dos ventrículos. Esse atraso contribui para o intervalo PR.',
  },
  {
    id: 'his', label: 'Feixe de His', wave: 'Transição para o QRS',
    detail: 'O feixe atrioventricular conduz o impulso do nó AV até a parte superior do septo interventricular.',
  },
  {
    id: 'branches', label: 'Ramos direito e esquerdo', wave: 'Início do QRS',
    detail: 'A ativação segue pelos dois ramos ao longo do septo, em direção aos ventrículos.',
  },
  {
    id: 'purkinje', label: 'Fibras de Purkinje', wave: 'Complexo QRS',
    detail: 'A rede subendocárdica distribui rapidamente o impulso ao miocárdio ventricular. O QRS registra a despolarização ventricular.',
  },
  {
    id: 'repolarization', label: 'Repolarização ventricular', wave: 'Onda T',
    detail: 'As células ventriculares recuperam seu estado elétrico. A onda T representa essa repolarização.',
  },
] as const;

// Coordenadas esquemáticas em relação ao centro das quatro câmaras do Atlas.
// Os caminhos ramificados representam a ordem de ativação, sem escala de tempo.
// Anchor proportions calibrated to the unexpanded reference chamber bounds.
// The RV lies anterior to the LV, and both apices point toward patient left.
const sa = [-.44, .48, -.1] as const;
const av = [-.21, .025, -.025] as const;
const his = [-.08, -.045, .05] as const;
const rightApex = [.09, -.42, .31] as const;
const leftApex = [.43, -.43, .18] as const;
type Point = readonly [number, number, number];
type Path = { step: number; points: readonly Point[] };

export const conductionPaths: readonly Path[] = [
  { step: 1, points: [sa, [-.27, .39, -.12], [.01, .31, -.23], [.23, .20, -.25]] },
  { step: 1, points: [sa, [-.43, .29, .02], [-.32, .14, .01], av] },
  { step: 3, points: [av, [-.14, -.01, .015], his] },
  { step: 4, points: [his, [-.045, -.19, .23], rightApex] },
  { step: 4, points: [his, [.18, -.24, .11], leftApex] },
  { step: 5, points: [rightApex, [-.13, -.31, .29], [-.27, -.14, .23]] },
  { step: 5, points: [rightApex, [.08, -.28, .38], [.05, -.06, .41]] },
  { step: 5, points: [leftApex, [.51, -.32, .13], [.49, -.16, .01], [.39, .03, -.06]] },
  { step: 5, points: [leftApex, [.37, -.35, -.01], [.28, -.17, -.19]] },
  { step: 5, points: [leftApex, [.39, -.28, .33], [.26, -.13, .31]] },
];

export const conductionNodes = [{ step: 0, point: sa }, { step: 2, point: av }] as const;
