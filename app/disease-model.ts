// Geometric teaching parameters only. No conversion from severity to a diagnosis,
// elapsed time, clinical stage or patient measurements.
export const patterns = {
  abscess: {
    label: 'Abscesso',
    color: '#f8bd5c',
    description: 'O anel marca uma coleção de forma esquemática.',
  },
  fracture: {
    label: 'Fratura',
    color: '#ff7156',
    description:
      'A linha indica o local aproximado da fratura. O desvio real não foi reconstruído.',
  },
  stones: {
    label: 'Cálculos',
    color: '#f5c351',
    description:
      'As marcas indicam a presença de cálculos, sem reproduzir o número e a posição reais.',
  },
  ischemia: {
    label: 'Isquemia focal',
    color: '#8d78ee',
    description:
      'A mancha violeta delimita o foco de perfusão reduzida. O contorno é ilustrativo.',
  },
  bleed: {
    label: 'Hematoma',
    color: '#cf294b',
    description:
      'O volume vinho representa uma coleção de sangue. A pressão e o deslocamento dos tecidos vizinhos não são calculados.',
  },
  mass: {
    label: 'Nódulo sólido',
    color: '#efa548',
    description:
      'O relevo âmbar representa tecido sólido focal. A cor não indica malignidade.',
  },
  cyst: {
    label: 'Cisto',
    color: '#16bcd4',
    description:
      'A esfera azul representa uma cavidade com líquido. A parede e o conteúdo são esquemáticos.',
  },
  swelling: {
    label: 'Edema focal',
    color: '#ef6249',
    description:
      'A região alaranjada aumenta de volume ao redor do ponto selecionado.',
  },
  enlarge: {
    label: 'Aumento difuso',
    color: '#ef845a',
    description:
      'A escala da estrutura aumenta em torno do centro. Os órgãos vizinhos permanecem na posição de referência.',
  },
  atrophy: {
    label: 'Atrofia',
    color: '#839afa',
    description:
      'A escala da estrutura diminui. A simulação preserva as proporções da malha original.',
  },
} as const;
export type Pattern = keyof typeof patterns;
export type Effect = {
  target: string;
  kind: Pattern;
  amount: number;
  anchor?: number;
};
export const diffuse = (kind: Pattern) =>
  kind === 'enlarge' || kind === 'atrophy';
export type Scenario = {
  title: string;
  system: string;
  region: string;
  target: string;
  context: string[];
  kind: Pattern;
  risk?: 'renal';
  female?: boolean;
  lateral?: boolean;
  mechanism: string;
  question: string;
  answer: string;
  url: string;
  reading?: string;
};
export const scenarios: Scenario[] = [
  {
    title: 'AVC isquêmico motor',
    system: 'Neurologia',
    region: 'Giro pré-central direito',
    target: 'precentral_gyrus_r',
    context: [
      'postcentral_gyrus_r',
      'middle_frontal_gyrus_r',
      'superior_frontal_gyrus_r',
      'supramarginal_gyrus_r',
    ],
    kind: 'ischemia',
    lateral: true,
    mechanism:
      'O giro pré-central fica à frente do sulco central e inclui o córtex motor primário. Aqui, o foco ocupa parte da superfície lateral direita.',
    question: 'Em qual lado você procuraria fraqueza?',
    answer:
      'À esquerda. A maior parte das fibras corticoespinais cruza no bulbo. Uma lesão cortical lateral pode comprometer sobretudo a face e o membro superior do lado oposto.',
    url: 'https://www.ncbi.nlm.nih.gov/books/NBK544218/',
    reading: 'Sobotta, vol. 1, 21ª ed., figs. 501–502.',
  },
  {
    title: 'Doença renal crônica',
    system: 'Nefrologia · Estágio e risco',
    region: 'Rim esquerdo',
    target: 'kidney_l',
    context: ['left_renal_artery', 'left_renal_vein', 'abdominal_aorta'],
    kind: 'atrophy',
    risk: 'renal',
    mechanism:
      'A redução de volume é um exemplo de alteração possível. A TFGe e a albuminúria avaliam dimensões diferentes da doença e se referem ao paciente como um todo.',
    question: 'Uma alteração do tamanho muda o estágio?',
    answer:
      'O estágio funcional depende da filtração, e a categoria de albuminúria depende da RAC. Modifique a extensão visual mantendo os exames iguais e depois faça o contrário.',
    url: 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO-2024-CKD-Guideline-Executive-Summary.pdf',
  },
  {
    title: 'AVC parietal com negligência',
    system: 'Neurologia',
    region: 'Giro angular direito',
    target: 'angular_gyrus_r',
    context: [
      'supramarginal_gyrus_r',
      'superior_parietal_lobule_r',
      'middle_temporal_gyrus_r',
      'postcentral_gyrus_r',
    ],
    kind: 'ischemia',
    lateral: true,
    mechanism:
      'O giro angular faz parte do lóbulo parietal inferior. Uma lesão nessa região pode interromper a rede que orienta a atenção no espaço.',
    question: 'Por que alguém pode deixar metade do prato intocada?',
    answer:
      'A lesão à direita pode reduzir a exploração do espaço esquerdo. Compare a atenção aos dois lados com a avaliação do campo visual. Negligência e perda de campo podem coexistir.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/15048330/',
    reading:
      'Machado e Haertel, Neuroanatomia Funcional, 4ª ed., cap. 26, seção 4.3.',
  },
  {
    title: 'Hemorragia talâmica',
    system: 'Neurologia',
    region: 'Tálamo esquerdo',
    target: 'thalamus_l',
    context: [
      'thalamus_r',
      'putamen_l',
      'caudate_nucleus_l',
      'third_ventricle',
    ],
    kind: 'bleed',
    mechanism:
      'O foco profundo ocupa uma região de retransmissão sensitiva. A proximidade das fibras da cápsula interna ajuda a entender déficits associados.',
    question: 'Onde procurar alteração de sensibilidade?',
    answer:
      'No hemicorpo direito. Um déficit motor associado pode sugerir envolvimento de vias vizinhas. A extensão real depende da imagem.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11889578/',
  },
  {
    title: 'Cardiomiopatia dilatada',
    system: 'Cardiologia',
    region: 'Ventrículo esquerdo',
    target: 'left_ventricle',
    context: [
      'right_ventricle',
      'left_atrium',
      'right_atrium',
      'ascending_aorta',
    ],
    kind: 'enlarge',
    mechanism:
      'O aumento do ventrículo esquerdo é representado pela mudança do contorno externo. O modelo estático não calcula o volume da cavidade ou a força de contração.',
    question: 'A silhueta permite calcular a fração de ejeção?',
    answer:
      'Não. É preciso avaliar a mudança de volume ventricular entre diástole e sístole. Compare as duas fases no laboratório cardíaco.',
    url: 'https://www.heart.org/en/health-topics/cardiomyopathy/what-is-cardiomyopathy-in-adults/dilated-cardiomyopathy-dcm',
  },
  {
    title: 'Nódulo pulmonar',
    system: 'Pneumologia',
    region: 'Lobo superior do pulmão direito',
    target: 'superior_lobe_of_right_lung',
    context: [
      'middle_lobe_of_right_lung',
      'inferior_lobe_of_right_lung',
      'right_main_bronchus',
    ],
    kind: 'mass',
    mechanism:
      'O foco periférico modifica uma pequena área do lobo. Compare sua posição com os lobos médio e inferior.',
    question: 'Um nódulo isolado equivale a câncer?',
    answer:
      'Não. Há causas benignas. Morfologia, crescimento em exames anteriores e contexto clínico ajudam a estimar o risco.',
    url: 'https://www.radiologyinfo.org/en/info/lung-nodules',
  },
  {
    title: 'Nódulo tireoidiano',
    system: 'Endocrinologia',
    region: 'Glândula tireoide',
    target: 'thyroid_gland',
    context: [
      'trachea',
      'left_common_carotid_artery',
      'right_common_carotid_artery',
    ],
    kind: 'mass',
    mechanism:
      'O foco sólido se projeta na superfície da glândula, anterior à traqueia. Gire o modelo para reconhecer a relação com a via aérea.',
    question: 'Qual exame ajuda a distinguir líquido de tecido sólido?',
    answer:
      'A ultrassonografia caracteriza a composição e outras características do nódulo. A representação tridimensional sozinha não estabelece a causa.',
    url: 'https://www.thyroid.org/thyroid-nodules/',
  },
  {
    title: 'Cisto renal simples',
    system: 'Nefrologia',
    region: 'Rim direito',
    target: 'kidney_r',
    context: ['right_renal_artery', 'right_renal_vein', 'abdominal_aorta'],
    kind: 'cyst',
    mechanism:
      'Uma cavidade arredondada com líquido se projeta na superfície renal. Gire o rim para localizar o hilo e os vasos.',
    question: 'O cisto indica necessariamente perda de função?',
    answer:
      'Não. Muitos cistos simples são achados incidentais e não prejudicam a função renal. A classificação requer as características do exame.',
    url: 'https://www.niddk.nih.gov/health-information/kidney-disease/simple-kidney-cysts',
  },
  {
    title: 'Cisto hepático simples',
    system: 'Gastroenterologia',
    region: 'Fígado',
    target: 'liver',
    context: ['gallbladder', 'stomach'],
    kind: 'cyst',
    mechanism:
      'A esfera mostra uma cavidade líquida superficial no fígado. Observe sua relação com a vesícula biliar ao girar o conjunto.',
    question: 'Encontrar um cisto explica por si só a dor abdominal?',
    answer:
      'Não. Cistos simples frequentemente não causam sintomas. É preciso relacionar localização, dimensões, imagem e história clínica.',
    url: 'https://www.mayoclinic.org/diseases-conditions/liver-problems/expert-answers/liver-cysts/faq-20058440',
  },
  {
    title: 'Esplenomegalia',
    system: 'Hematologia',
    region: 'Baço',
    target: 'spleen',
    context: ['stomach', 'kidney_l', 'pancreas'],
    kind: 'enlarge',
    mechanism:
      'Compare a expansão do baço com os limites do estômago e do rim esquerdo. O aumento é um achado compartilhado por várias doenças.',
    question: 'O tamanho identifica a causa?',
    answer:
      'Não. Infecção, congestão e doenças hematológicas estão entre as possibilidades. A forma isolada não as distingue.',
    url: 'https://www.msdmanuals.com/professional/hematology/spleen-disorders/splenomegaly',
  },
  {
    title: 'Cisto ovariano',
    system: 'Ginecologia',
    region: 'Ovário esquerdo',
    female: true,
    target: 'ovary_l',
    context: [
      'ovary_r',
      'body_of_uterus',
      'fundus_of_uterus',
      'ampulla_of_uterine_tube_l',
      'isthmus_of_uterine_tube_l',
    ],
    kind: 'cyst',
    mechanism:
      'Uma formação com líquido altera o contorno do ovário esquerdo. Observe sua relação com a tuba e o corpo uterino.',
    question: 'Qual é a diferença entre a origem ovariana e a uterina?',
    answer:
      'Aqui o foco acompanha o ovário, lateral ao útero. Na prática, a ultrassonografia ajuda a localizar a formação e avaliar sua composição.',
    url: 'https://www.nhs.uk/conditions/ovarian-cyst/',
  },
];

export type SavedModel = Effect & {
  title: string;
  region: string;
  female: boolean;
  lateral: boolean;
  context: string[];
};
export function parseSaved(raw: string | null): SavedModel[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(list)) return [];
    const id = (s: unknown) =>
      typeof s === 'string' && s.length > 0 && s.length < 250;
    return list
      .filter(
        (s) =>
          s &&
          typeof s.title === 'string' &&
          typeof s.region === 'string' &&
          id(s.target) &&
          typeof s.female === 'boolean' &&
          typeof s.lateral === 'boolean' &&
          Array.isArray(s.context) &&
          s.context.length <= 12 &&
          s.context.every(id) &&
          typeof s.kind === 'string' &&
          Object.hasOwn(patterns, s.kind) &&
          Number.isFinite(s.amount) &&
          s.amount >= 0 &&
          s.amount <= 100 &&
          (s.anchor === undefined ||
            (Number.isSafeInteger(s.anchor) && s.anchor >= 0)),
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}
