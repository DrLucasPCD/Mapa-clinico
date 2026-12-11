import { useId, useMemo, useRef, useState } from 'react';
import { chestLeads, frontalLeads, type LeadId, type PatternId } from './ecg-model';
import { ecgExercises, examGuides, examSeconds, exerciseSignal, findEcgExercise, type Exam } from './ecg-learning';
import { recordTrainingReview } from './training-review';
import './ecg-study.css';

const leads = [...frontalLeads, ...chestLeads];
const width = examSeconds * 100;
const height = 192;
const decimal = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });

function Trace({ pattern, lead, name, artifact, markers, onMark, zoom }: {
  pattern: PatternId; lead: LeadId; name: string; artifact?: boolean; markers?: [number, number];
  onMark?: (time: number) => void; zoom?: boolean;
}) {
  const id = useId();
  const d = useMemo(() => exerciseSignal(pattern, lead, artifact).map((mv, i) =>
    `${i === 0 ? 'M' : 'L'}${(i * .4).toFixed(1)} ${(height / 2 - mv * 40).toFixed(2)}`).join(' '),
  [pattern, lead, artifact]);
  return <figure className="ecg-study-trace">
    <figcaption><strong>{name}</strong> <span>6 s · 25 mm/s · 10 mm/mV</span></figcaption>
    <div className={zoom ? "ecg-study-paper is-zoomed" : "ecg-study-paper"} tabIndex={zoom ? 0 : undefined} aria-label={zoom ? "Traçado ampliado. Deslize para ver o restante." : undefined}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Traçado simulado de seis segundos, ${name}`}
        onClick={onMark ? event => {
          const bounds = event.currentTarget.getBoundingClientRect();
          onMark(Math.max(0, Math.min(examSeconds, Math.round(150 * (event.clientX - bounds.left) / bounds.width) * .04)));
        } : undefined}>
        <defs>
          <pattern id={`${id}-minor`} width="4" height="4" patternUnits="userSpaceOnUse">
            <path d="M4 0H0V4" fill="none" stroke="#f3cbd4" strokeWidth=".55" />
          </pattern>
          <pattern id={`${id}-major`} width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill={`url(#${id}-minor)`} />
            <path d="M20 0H0V20" fill="none" stroke="#d88096" strokeWidth=".8" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="#fff7fa" />
        <rect width={width} height={height} fill={`url(#${id}-major)`} />
        <path d={d} fill="none" stroke="#142333" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        {markers?.map((time, i) => <g key={i} transform={`translate(${time * 100} 0)`}>
          <path d={`M0 0 V${height}`} stroke={i === 0 ? '#006b67' : '#7b3b8c'} strokeWidth="2" strokeDasharray="5 3" />
          <text y={i === 0 ? 14 : 29} x={time > 5.8 ? -14 : 5} fontWeight="bold" fill="#222">{i === 0 ? 'A' : 'B'}</text>
        </g>)}
      </svg>
    </div>
  </figure>;
}

function ExamExercise({ item, index, total, onNext, onSim }: {
  item: (typeof ecgExercises)[number]; index: number; total: number; onNext: () => void; onSim: (pattern: PatternId) => void;
}) {
  const [eventIndex, setEventIndex] = useState(item.selectedEvent ?? 0);
  const [lead, setLead] = useState<LeadId>('II');
  const [channel, setChannel] = useState<'a' | 'b'>('a');
  const [compare, setCompare] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [markers, setMarkers] = useState<[number, number] | null>(null);
  const [activeMarker, setActiveMarker] = useState(0);
  const feedback = useRef<HTMLDivElement>(null);
  const event = item.events?.[eventIndex];
  const pattern = event?.pattern ?? item.pattern;
  const selectedLead = event ? channel === 'a' ? 'II' : 'I' : lead;
  const measured = markers && Math.round(Math.abs(markers[1] - markers[0]) * 1000);
  const setMarker = (index: number, time: number) => setMarkers(previous => {
    if (!previous) return previous;
    return index === 0 ? [time, previous[1]] : [previous[0], time];
  });
  return <article className="training-card ecg-study-exercise" aria-labelledby="ecg-exercise-title">
    <div className="ecg-study-kicker">EXERCÍCIO {index + 1} DE {total} · CASO SIMULADO</div>
    <h3 id="ecg-exercise-title">{item.title}</h3>
    <p>{item.vignette}</p>
    {item.events && <div className="ecg-study-events" role="group" aria-label="Linha do tempo do Holter">
      {item.events.map((entry, i) => <button className="training-secondary" key={entry.time}
        aria-pressed={i === eventIndex} onClick={() => setEventIndex(i)}><strong>{entry.time}</strong> <span>{entry.label}</span></button>)}
    </div>}
    <div className="ecg-study-controls">
      {event ? <label>Canal <select value={channel} onChange={e => setChannel(e.target.value as 'a' | 'b')}>
        <option value="a">Canal A</option><option value="b">Canal B</option>
      </select></label> : <label>Derivação <select value={lead} onChange={e => setLead(e.target.value as LeadId)}>
        {leads.map(l => <option key={l} value={l}>{l}</option>)}
      </select></label>}
      <button className="training-secondary" aria-pressed={!!markers} onClick={() => setMarkers(previous => previous ? null : [.96, 2])}>Régua de tempo</button>
      <button className="training-secondary" aria-pressed={zoom} onClick={() => setZoom(value => !value)}>Ampliar traçado</button>
      <button className="training-secondary" aria-pressed={compare} onClick={() => setCompare(value => !value)}>
        {event ? 'Comparar os dois canais' : 'Ver as 12 derivações'}
      </button>
    </div>
    <Trace pattern={pattern} lead={selectedLead} name={event ? `${event.time} · Canal ${channel.toUpperCase()}` : `Derivação ${lead}`}
      artifact={event?.artifact && channel === 'a'} zoom={zoom} markers={markers ?? undefined} onMark={markers ? time => setMarker(activeMarker, time) : undefined} />
    {markers && <div className="ecg-study-caliper" aria-label="Régua de tempo">
      <p>Toque no papel para posicionar o marcador selecionado ou ajuste pelas setas no controle.</p>
      <div className="ecg-study-controls" role="group" aria-label="Marcador ao tocar">
        {markers.map((_, index) => <button key={index} className="training-secondary" aria-pressed={activeMarker === index} onClick={() => setActiveMarker(index)}>Marcar {index ? 'B' : 'A'}</button>)}
      </div>
      {markers.map((time, index) => <label key={index}>Marcador {index ? 'B' : 'A'} · {decimal(time)} s
        <input aria-label={`Tempo do marcador ${index ? 'B' : 'A'}`} type="range" min={0} max={examSeconds} step=".04" value={time}
          onChange={e => setMarker(index, Number(e.target.value))} />
      </label>)}
      <output>Distância A–B: <strong>{measured} ms</strong></output>
    </div>}
    {compare && (event ? <Trace pattern={pattern} lead={channel === 'a' ? 'I' : 'II'}
      name={`${event.time} · Canal ${channel === 'a' ? 'B' : 'A'}`} artifact={event.artifact && channel === 'b'} /> :
      <div className="ecg-study-leads" aria-label="Painel das 12 derivações">
        {leads.map(l => <Trace key={l} pattern={pattern} lead={l} name={l} />)}
      </div>)}
    <details><summary>Preciso de uma pista</summary><p>{item.hint}</p></details>
    <fieldset className="ecg-study-answers">
      <legend>{item.question}</legend>
      {item.options.map((answer, i) => <label key={answer} className={choice === i ? 'selected' : undefined}>
        <input type="radio" name={`ecg-answer-${item.id}`} checked={choice === i} disabled={checked} onChange={() => setChoice(i)} />
        <span>{answer}</span>
      </label>)}
    </fieldset>
    {!checked ? <button className="training-primary" disabled={choice === null} onClick={() => {
      if (choice === null) return;
      recordTrainingReview('ecg', item.id, choice === item.correct);
      setChecked(true);
      requestAnimationFrame(() => feedback.current?.focus());
    }}>Conferir interpretação</button> : <div className="training-feedback" tabIndex={-1} ref={feedback}>
      <strong>{choice === item.correct ? 'Correto.' : 'Vale revisar. A questão foi salva em Minha revisão.'}</strong>
      <p><strong>Resposta:</strong> {item.options[item.correct]}</p>
      <p>{item.explanation}</p>
      <div className="training-actions">
        <button className="training-secondary" onClick={() => onSim(item.pattern)}>Relacionar com o coração 3D</button>
        {index + 1 < total && <button className="training-secondary" onClick={onNext}>Próximo exercício</button>}
        <button className="training-secondary" onClick={() => { setChecked(false); setChoice(null); }}>Refazer este exercício</button>
      </div>
    </div>}
  </article>;
}

export default function EcgStudy({ initialId, onSim }: { initialId?: string; onSim: (pattern: PatternId) => void }) {
  const initial = findEcgExercise(initialId);
  const [exam, setExam] = useState<Exam>(initial?.exam ?? 'ecg');
  const items = ecgExercises.filter(item => item.exam === exam);
  const [selected, setSelected] = useState<Partial<Record<Exam, string>>>(initial ? { [initial.exam]: initial.id } : {});
  const item = items.find(candidate => candidate.id === selected[exam]) ?? items[0];
  const index = items.indexOf(item);
  const heading = useRef<HTMLDivElement>(null);
  return <section className="ecg-study" aria-labelledby="ecg-study-heading">
    <header>
      <div className="ecg-study-kicker">CARDIOLOGIA · LEITURA GUIADA</div>
      <h2 id="ecg-study-heading">Interpretar ECG e Holter</h2>
      <p>Aprenda um roteiro, leia o traçado e confira sua interpretação no mesmo caso.</p>
    </header>
    <div className="ecg-study-controls" role="group" aria-label="Tipo de exame">
      <button className="training-secondary" aria-pressed={exam === 'ecg'} onClick={() => setExam('ecg')}>ECG de 12 derivações</button>
      <button className="training-secondary" aria-pressed={exam === 'holter'} onClick={() => setExam('holter')}>Holter de 24 h</button>
    </div>
    <details className="training-card ecg-study-guide">
      <summary>Como interpretar {exam === 'ecg' ? 'um ECG' : 'um Holter'}</summary>
      <ol>{examGuides[exam].map(([title, detail]) => <li key={title}><strong>{title}</strong><p>{detail}</p></li>)}</ol>
    </details>
    <div className="ecg-study-controls" ref={heading} tabIndex={-1}>
      <label>Escolha um exercício <select value={item.id} onChange={e => setSelected({ ...selected, [exam]: e.target.value })}>
        {items.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.title}</option>)}
      </select></label>
    </div>
    <ExamExercise key={item.id} item={item} index={index} total={items.length} onNext={() => {
      setSelected({ ...selected, [exam]: items[index + 1].id });
      heading.current?.focus();
    }} onSim={onSim} />
    <p className="training-note">Traçados sintéticos, sem dados de pacientes. O Holter mostra recortes didáticos, não uma gravação completa. Não interpreta exames enviados nem substitui um laudo.{' '}
      <a href="https://doi.org/10.1161/CIRCULATIONAHA.106.180200" target="_blank" rel="noreferrer">AHA: padronização do ECG</a> ·{' '}
      <a href="https://doi.org/10.1111/anec.12447" target="_blank" rel="noreferrer">ISHNE–HRS: monitorização ambulatorial</a>.
    </p>
  </section>;
}
