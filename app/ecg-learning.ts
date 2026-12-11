import { ecgBeats, ecgPatterns, electricalVector, projectLead, type LeadId, type PatternId } from './ecg-model';

export type Exam = 'ecg' | 'holter';
type HolterEvent = { time: string; label: string; pattern: PatternId; artifact?: boolean };
type Exercise = {
  id: string; exam: Exam; title: string; vignette: string; pattern: PatternId;
  events?: readonly HolterEvent[]; selectedEvent?: number;
  question: string; options: readonly [string, string, string]; correct: 0 | 1 | 2;
  explanation: string; hint: string;
};
export const ecgExercises: readonly Exercise[] = [
  { id: 'frequency', exam: 'ecg', title: 'Frequência no papel', pattern: 'sinus',
    vignette: 'ECG de rotina. Na derivação DII, os complexos se repetem em intervalos iguais.',
    question: 'Qual é a frequência ventricular aproximada?', options: ['50 bpm', '75 bpm', '120 bpm'], correct: 1,
    hint: 'Meça a distância entre dois picos R consecutivos. Cada quadrado grande vale 200 ms.',
    explanation: 'Os picos R estão separados por 0,80 s, ou quatro quadrados grandes. Em ritmo regular, 60 ÷ 0,80 = 75 bpm. Uma onda P precede cada QRS.' },
  { id: 'pr', exam: 'ecg', title: 'Relação entre P e QRS', pattern: 'av',
    vignette: 'Em um ECG de rotina, todas as ondas P são seguidas por um QRS.',
    question: 'Qual achado o traçado ilustra?', options: ['Onda P sem QRS', 'PR encurtado', 'PR prolongado e constante'], correct: 2,
    hint: 'Compare o início da onda P com o início do QRS, não com o pico R.',
    explanation: 'Neste exemplo, o PR é maior que 200 ms e cada P conduz, sem batimentos bloqueados. Esse padrão corresponde ao bloqueio AV de primeiro grau.' },
  { id: 'irregular', exam: 'ecg', title: 'Ritmo irregular', pattern: 'af',
    vignette: 'Pessoa com palpitações. Compare vários RR antes de buscar as ondas P.',
    question: 'Qual hipótese combina com os achados do traçado?', options: ['Fibrilação atrial', 'Taquicardia sinusal', 'Bloqueio AV de primeiro grau'], correct: 0,
    hint: 'Veja se os intervalos RR variam sem padrão e se existe uma P definida a cada batimento.',
    explanation: 'Os RR variam sem um padrão regular e não há ondas P distintas. A combinação ilustra fibrilação atrial; a irregularidade sozinha não basta.' },
  { id: 'inferior-st', exam: 'ecg', title: 'ST em derivações vizinhas', pattern: 'inferior',
    vignette: 'Caso fictício de dor torácica. Compare II, III, aVF e aVL no traçado de 12 derivações.',
    question: 'Onde está o padrão principal de elevação de ST?', options: ['Parede lateral alta: I e aVL', 'Parede inferior: II, III e aVF', 'Parede septal: V1 e V2'], correct: 1,
    hint: 'Compare o ST logo após o QRS com a linha de base em II, III e aVF. Veja aVL em seguida.',
    explanation: 'A elevação nos três registros inferiores e a alteração recíproca em aVL ilustram um padrão inferior. O desenho é esquemático, não uma ferramenta para decidir conduta.' },
  { id: 'wide', exam: 'ecg', title: 'Taquicardia de complexos largos', pattern: 'vt',
    vignette: 'Em um caso simulado, a frequência está elevada e os complexos repetem a mesma morfologia.',
    question: 'Qual é a primeira descrição mais útil do traçado?', options: ['Ritmo sinusal lento', 'Ritmo irregular de QRS estreito', 'Taquicardia regular de QRS largo'], correct: 2,
    hint: 'Olhe a distância entre os QRS e a largura de cada um.',
    explanation: 'O exercício usa um modelo de taquicardia ventricular: QRS largos, regulares e de morfologia semelhante. Largura e regularidade descrevem o traçado, mas não identificam sozinhas o mecanismo em todo ECG real.' },
  { id: 'holter-af', exam: 'holter', title: 'Palpitação marcada no diário', pattern: 'af',
    vignette: 'Holter de 24 h simulado. O diário registra palpitação às 14:32. Selecione esse horário e compare com os trechos sem sintomas.',
    events: [{ time: '08:16', label: 'Acordado, sem queixas', pattern: 'sinus' }, { time: '14:32', label: 'Palpitação', pattern: 'af' }, { time: '23:09', label: 'Repouso, sem queixas', pattern: 'sinus' }], selectedEvent: 1,
    question: 'O que os trechos permitem concluir?', options: ['Palpitação coincide com ritmo irregular, sem P distintas', 'Ritmo irregular durante todas as 24 h', 'Toda palpitação é causada por fibrilação atrial'], correct: 0,
    hint: 'Compare o horário marcado no diário com o traçado selecionado. Não extrapole a duração do trecho.',
    explanation: 'O sintoma coincide com um trecho que ilustra fibrilação atrial, e os trechos ao redor mostram ritmo sinusal. Trechos de seis segundos não bastam para estimar duração, carga ou estabelecer diagnóstico clínico.' },
  { id: 'holter-no-correlation', exam: 'holter', title: 'Tontura com relógios alinhados', pattern: 'sinus',
    vignette: 'O diário registra tontura às 11:04. Há uma alteração em outro horário. Compare ambos antes de interpretar.',
    events: [{ time: '09:08', label: 'Sem sintomas', pattern: 'af' }, { time: '11:04', label: 'Tontura', pattern: 'sinus' }, { time: '16:22', label: 'Sem sintomas', pattern: 'sinus' }], selectedEvent: 1,
    question: 'Como registrar a relação entre o sintoma e o ritmo?', options: ['A arritmia às 09:08 explica a tontura das 11:04', 'Não houve arritmia durante toda a gravação', 'Não houve alteração de ritmo no trecho da tontura'], correct: 2,
    hint: 'Uma alteração fora do horário do sintoma não é correlação temporal.',
    explanation: 'O trecho das 11:04 é sinusal. A alteração às 09:08 é um achado separado. Isso não exclui outras causas para a tontura.' },
  { id: 'holter-artifact', exam: 'holter', title: 'Artefato ou arritmia?', pattern: 'sinus',
    vignette: 'Durante a caminhada, um canal é ruidoso. Compare os canais A e B do mesmo momento.',
    events: [{ time: '08:40', label: 'Sentado', pattern: 'sinus' }, { time: '17:12', label: 'Caminhada', pattern: 'sinus', artifact: true }, { time: '17:32', label: 'Sentado', pattern: 'sinus' }], selectedEvent: 1,
    question: 'O que melhor explica a diferença entre os canais?', options: ['Taquicardia ventricular sustentada', 'Artefato no canal A com QRS regulares no B', 'Ausência de atividade elétrica nos dois canais'], correct: 1,
    hint: 'Troque de canal sem mudar o horário. Confira se os complexos permanecem regulares no canal mais limpo.',
    explanation: 'O ruído intenso aparece somente no canal A; o canal B preserva os QRS regulares no mesmo intervalo. A comparação simultânea ajuda a reconhecer artefatos.' },
  { id: 'holter-sleep', exam: 'holter', title: 'Frequência baixa durante o sono', pattern: 'brady',
    vignette: 'O diário aponta sono à 01:40 e vigília às 09:15. Compare os trechos e a relação P–QRS.',
    events: [{ time: '01:40', label: 'Sono, sem sintomas registrados', pattern: 'brady' }, { time: '09:15', label: 'Acordado', pattern: 'sinus' }], selectedEvent: 0,
    question: 'Qual é a interpretação mais fiel a estes dados?', options: ['Ritmo sinusal mais lento no sono, com P antes de cada QRS', 'Bloqueio AV completo comprovado', 'Bradicardia persistente durante 24 h'], correct: 0,
    hint: 'Compare os RR e veja se cada P continua seguida por um QRS.',
    explanation: 'Os RR ficam mais longos no trecho de sono, mas a relação P–QRS permanece 1:1. Os exemplos não permitem inferir a frequência mínima de toda a gravação nem indicar tratamento.' },
];

export const examGuides = {
  ecg: [
    ['Confira a calibração', 'A 25 mm/s, 1 quadrado pequeno vale 40 ms; 1 grande vale 200 ms. Com ganho de 10 mm/mV, cada quadrado pequeno na vertical vale 0,1 mV.'],
    ['Descreva frequência e ritmo', 'Compare vários RR e procure ondas P. Em ritmo regular, divida 300 pelo número de quadrados grandes entre dois R.'],
    ['Verifique eixo, intervalos e QRS', 'Compare I e aVF para iniciar a leitura do eixo. Meça do início da P ao início do QRS para o PR. Observe a largura e a morfologia do QRS.'],
    ['Compare ST e T', 'Volte à linha de base e compare derivações vizinhas. Um traçado não substitui o contexto clínico.'],
  ],
  holter: [
    ['Cheque a qualidade', 'Confira quais canais são legíveis e identifique ruído ou perda de contato. Compare canais no mesmo horário antes de aceitar um evento automático.'],
    ['Descreva ritmo e eventos', 'Observe ritmo predominante, frequências e variação entre sono e vigília. Para cada evento, revise início, fim e morfologia; os recortes daqui não cobrem as 24 horas.'],
    ['Cruze traçado e diário', 'Abra o trecho do horário registrado e compare com os demais. Separe achado sem sintoma de sintoma sem alteração no trecho.'],
    ['Tire uma conclusão com limites', 'Descreva o que foi observado, a qualidade do sinal e a relação temporal. Não estime carga ou duração total a partir de trechos isolados.'],
  ],
} as const;

export function findEcgExercise(id: string | undefined): Exercise | undefined {
  return ecgExercises.find(item => item.id === id);
}

export const examSeconds = 6;
export function exerciseSignal(pattern: PatternId, lead: LeadId, artifact = false) {
  const { bpm, axis } = ecgPatterns[pattern];
  const beats = ecgBeats(pattern, bpm, examSeconds);
  return Array.from({ length: examSeconds * 250 + 1 }, (_, index) => {
    const time = index / 250;
    const raw = projectLead(electricalVector(time, beats, pattern, axis), lead);
    const noise = artifact && time > 1.35 && time < 4.8
      ? .69 * Math.sin(time * 29) + .54 * Math.sin(time * 93 + .7) + .32 * Math.cos(time * 161)
      : 0;
    return raw + noise;
  });
}
