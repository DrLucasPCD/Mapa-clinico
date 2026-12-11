export const brainRegions = {
  frontal: { mesh: 'middle-frontal-gyrus-right', name: 'Córtex pré-frontal', role: 'Contribui para manter objetivos, direcionar a atenção e escolher ações, em cooperação com outras redes.' },
  motor: { mesh: 'precentral-gyrus-right', name: 'Córtex motor primário direito', role: 'Participa da execução do movimento voluntário. Muitas de suas projeções motoras controlam predominantemente o lado oposto.' },
  sensory: { mesh: 'postcentral-gyrus-right', name: 'Córtex somatossensorial direito', role: 'Processa informações do corpo, como tato e posição, em conjunto com tálamo e outras áreas.' },
  parietal: { mesh: 'precuneus-right', name: 'Parietal medial direito', role: 'Participa de redes de atenção e integração espacial; tarefas complexas não se limitam a um giro.' },
  temporal: { mesh: 'hippocampus-left', name: 'Hipocampo esquerdo', role: 'Contribui para formar novas memórias episódicas e para a navegação espacial. Memórias não são armazenadas em um ponto único.' },
  insula: { mesh: 'opercular-part-of-inferior-frontal-gyrus-left', name: 'Opérculo frontal esquerdo', role: 'Participa de redes envolvidas em linguagem e controle motor da fala; a dominância e a contribuição de cada área variam.' },
  visual: { mesh: 'cuneus-right', name: 'Córtex occipital medial direito', role: 'Integra partes da informação visual recebida por vias do tálamo. A visão depende de uma rede distribuída.' },
  thalamus: { mesh: 'thalamus-right', name: 'Tálamo direito', role: 'Seus diferentes núcleos participam da comunicação entre córtex e circuitos sensoriais, motores e de vigília.' },
  caudate: { mesh: 'caudate-nucleus-right', name: 'Núcleo caudado direito', role: 'Integra circuitos dos núcleos da base ligados a seleção de ações, aprendizagem e cognição.' },
  putamen: { mesh: 'putamen-right', name: 'Putâmen direito', role: 'Participa dos circuitos que modulam o início e a execução de movimentos, com o restante dos núcleos da base.' },
  cerebellum: { mesh: 'folium-of-vermis', name: 'Cerebelo · vérmis', role: 'O cerebelo contribui para coordenação, tempo e aprendizagem motora; o vérmis participa sobretudo do controle postural.' },
  pons: { mesh: 'pons-right', name: 'Ponte', role: 'Contém vias e núcleos que conectam regiões do encéfalo, inclusive circuitos do cerebelo e do sono.' },
  medulla: { mesh: 'medulla-oblongata-right', name: 'Bulbo', role: 'Participa da regulação respiratória e cardiovascular e contém vias motoras e sensitivas.' },
  callosum: { mesh: 'corpus-callosum', name: 'Corpo caloso', role: 'Grande feixe de fibras de substância branca que permite comunicação entre os hemisférios.' },
  ventricle: { mesh: 'lateral-ventricle-right', name: 'Ventrículo lateral direito', role: 'Cavidade que contém líquido cefalorraquidiano. Não é tecido que dispare potenciais de ação.' },
  leftFrontal: { mesh: 'middle-frontal-gyrus-left', name: 'Córtex pré-frontal esquerdo', role: 'Integra redes de atenção, controle executivo e memória de trabalho.' },
  leftTemporal: { mesh: 'middle-temporal-gyrus-left', name: 'Giro temporal médio esquerdo', role: 'Participa de redes de compreensão semântica, entre outras funções. A linguagem depende de várias regiões.' },
} as const;
export type BrainRegion = keyof typeof brainRegions;
type BrainPath = readonly [BrainRegion, BrainRegion];
type Focus = { key: BrainRegion; role: 'active' | 'altered' | 'unreliable' };
type Phase = { title: string; description: string; sites: readonly Focus[]; paths: readonly BrainPath[] };
type BrainScenario = { label: string; legend: string; caveat: string; source: { label: string; url: string }; phases: readonly Phase[] };

export const brainScenarios = {
  normal: {
    label: 'Movimento voluntário',
    legend: 'Verde-água: regiões participantes · pontos: comunicação ilustrativa',
    caveat: 'Um potencial de ação se propaga no axônio de um neurônio. Os pontos do modelo representam comunicação entre regiões em outra escala. Não são fibras mapeadas nem medidas elétricas.',
    source: { label: 'Hodgkin e Huxley (1952) · condução no axônio', url: 'https://pubmed.ncbi.nlm.nih.gov/12991237/' },
    phases: [
      { title: 'Planejar a ação', description: 'O objetivo e a seleção do movimento mobilizam redes do córtex frontal e circuitos subcorticais. As etapas aqui apresentadas se sobrepõem na vida real.', sites: [{ key:'frontal', role:'active' },{ key:'caudate', role:'active' },{ key:'thalamus', role:'active' }], paths: [['frontal','caudate'],['thalamus','frontal']] },
      { title: 'Executar', description: 'O córtex motor envia sinais por vias descendentes. Neste exemplo, o hemisfério direito participa do movimento da mão esquerda.', sites: [{ key:'motor', role:'active' },{ key:'pons', role:'active' },{ key:'medulla', role:'active' }], paths: [['motor','pons'],['pons','medulla']] },
      { title: 'Ajustar com feedback', description: 'Informação sensorial e circuitos do cerebelo ajudam a corrigir a ação. Isso ocorre durante o movimento, não apenas depois dele.', sites: [{ key:'sensory', role:'active' },{ key:'thalamus', role:'active' },{ key:'motor', role:'active' },{ key:'cerebellum', role:'active' }], paths: [['thalamus','sensory'],['sensory','motor'],['cerebellum','thalamus']] },
    ],
  },
  seizure: {
    label: 'Crise focal',
    legend: 'Roxo: rede recrutada no exemplo · pontos: expansão esquemática',
    caveat: 'Exemplo de uma crise focal temporal. Nem todas as crises são focais, não existe um trajeto único de propagação e uma crise isolada não estabelece epilepsia.',
    source: { label:'ILAE (2025) · classificação de crises epilépticas', url:'https://www.ilae.org/guidelines/definition-and-classification/updated-classification-of-epileptic-seizures-2025' },
    phases: [
      { title:'Início na rede temporal',description:'Neste cenário, a atividade anormal começa em uma rede temporal mesial. O hipocampo marca a referência anatômica do exemplo, não uma origem universal.',sites:[{key:'temporal',role:'altered'}],paths:[] },
      { title:'Recrutamento de outras regiões',description:'A atividade pode recrutar áreas conectadas. O que a pessoa sente ou manifesta depende da rede envolvida; a propagação abaixo é apenas uma das possibilidades.',sites:[{key:'temporal',role:'altered'},{key:'leftTemporal',role:'altered'},{key:'insula',role:'altered'}],paths:[['temporal','leftTemporal'],['leftTemporal','insula']] },
      { title:'Período após a crise',description:'Após algumas crises, pode haver um período de recuperação com sonolência ou confusão. Isso é variável e não significa que toda a atividade cerebral tenha parado.',sites:[{key:'temporal',role:'unreliable'},{key:'leftTemporal',role:'unreliable'}],paths:[] },
    ],
  },
  stroke: {
    label: 'AVC isquêmico',
    legend: 'Laranja: referências do território funcional afetado neste exemplo',
    caveat: 'Este modo não mostra perfusão medida, prognóstico, extensão do infarto nem dados de um paciente. AVC hemorrágico tem outro mecanismo. No caso do app, a TC avulsa permite apenas correspondência anatômica.',
    source: { label:'AHA/ASA (2026) · AVC isquêmico agudo', url:'https://professional.heart.org/en/guidelines-statements/2026-guideline-for-the-early-management-of-patients-with-acute-ischemic-strokestr0000000000000513' },
    phases: [
      { title:'Fluxo arterial reduzido',description:'Neste exemplo, uma obstrução na cerebral média direita reduz o fluxo em parte do território. A extensão depende, entre outros fatores, das colaterais.',sites:[{key:'motor',role:'altered'},{key:'sensory',role:'altered'}],paths:[] },
      { title:'Perda de função',description:'Tecido com oferta insuficiente de oxigênio e glicose pode deixar de funcionar antes de se tornar irreversivelmente lesionado. Aqui isso é associado à fraqueza do lado esquerdo, sem pressupor que toda a área motora esteja infartada.',sites:[{key:'motor',role:'altered'},{key:'sensory',role:'unreliable'}],paths:[] },
      { title:'Núcleo e tecido em risco',description:'Núcleo isquêmico e penumbra são conceitos distintos. O mapa não desenha seus limites: seriam necessários dados apropriados do exame, interpretados no contexto real.',sites:[{key:'motor',role:'altered'},{key:'sensory',role:'unreliable'}],paths:[] },
    ],
  },
  delirium: {
    label: 'Delirium · confusão aguda',
    legend: 'Amarelo e pontos mais espaçados: instabilidade conceitual da atenção',
    caveat: 'Delirium é usado aqui como exemplo específico de confusão aguda. Não tem uma lesão única nem um mapa elétrico diagnóstico. A visualização não representa EEG nem biomarcador.',
    source: {label:'Inouye et al. (1990) · Confusion Assessment Method',url:'https://pubmed.ncbi.nlm.nih.gov/2240918/'},
    phases: [
      { title:'Referência de atenção',description:'A atenção depende de várias redes. Use esta etapa apenas como comparação visual, não como padrão elétrico normal.',sites:[{key:'frontal',role:'active'},{key:'parietal',role:'active'},{key:'thalamus',role:'active'}],paths:[['frontal','parietal'],['thalamus','frontal']] },
      { title:'Dificuldade para sustentar a atenção',description:'O delirium costuma envolver alteração aguda de atenção e vigilância. A pessoa pode perder o fio de uma conversa e precisar que a mesma pergunta seja repetida.',sites:[{key:'frontal',role:'unreliable'},{key:'parietal',role:'unreliable'},{key:'thalamus',role:'unreliable'}],paths:[['frontal','parietal']] },
      { title:'Flutuação',description:'A atenção pode parecer melhor num momento e voltar a piorar. As duas passagens deste modelo não simulam duração, causa, evolução ou gravidade real.',sites:[{key:'frontal',role:'active'},{key:'parietal',role:'unreliable'},{key:'thalamus',role:'active'}],paths:[['thalamus','frontal']] },
    ],
  },
} as const satisfies Record<string, BrainScenario>;
export type BrainScenarioId = keyof typeof brainScenarios;
export type BrainOverlayState = { scenario: BrainScenarioId; phase: number; animate: boolean; signals: boolean };

export function brainPhase(state: BrainOverlayState): Phase {
  const phases = brainScenarios[state.scenario].phases;
  return phases[state.phase] ?? phases[0];
}
export function brainRoleColor(scenario: BrainScenarioId, role: Focus['role']) {
  return role === 'active' ? '#54e7c8' : role === 'unreliable' ? '#f2cf71' : scenario === 'seizure' ? '#cb91fc' : '#ff8e56';
}
