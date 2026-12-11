import { useEffect, useMemo, useRef, useState } from 'react';
import { ultrasoundCaseOrder, ultrasoundCases, ultrasoundViewFor, ultrasoundZoneAt, ultrasoundZoneOrder, ultrasoundZones, type ProbePosition, type UltrasoundCaseId, type UltrasoundZone } from './ultrasound-data';
import { PositionControls, positionDirection } from './PositionControls';
import './ultrasound.css';

type Props = { onSelectRegion?: (zone: UltrasoundZone) => void; initialCaseId?: UltrasoundCaseId };
const clamp = (value: number) => Math.max(0, Math.min(1, value));

const exercises = [
  {
    label: 'Encontrar a vesícula biliar',
    caseId: '27525',
    target: 'gallbladder',
    hint: 'Procure abaixo do fígado, do lado direito do paciente.',
    feedback: 'Você encontrou a janela da vesícula. Gire a alça para comparar as duas vistas dos cálculos.',
  },
  {
    label: 'Encontrar o rim direito',
    caseId: '148000',
    target: 'right-kidney',
    hint: 'Procure na lateral direita do paciente, abaixo da região hepática.',
    feedback: 'Você encontrou a janela do rim direito. Compare o córtex com o seio renal mais ecogênico.',
  },
] as const;

function startingPosition(id: UltrasoundCaseId): ProbePosition {
  const first = ultrasoundZoneOrder.find(zone => ultrasoundCases[id].zoneViews[zone]?.length) ?? 'liver';
  const { x, y } = ultrasoundZones[first];
  return { x, y };
}

export default function UltrasoundSimulator({ onSelectRegion, initialCaseId = '148000' }: Props) {
  const [caseId, setCaseId] = useState(initialCaseId);
  const [position, setPosition] = useState(() => startingPosition(initialCaseId));
  const [angle, setAngle] = useState(-35);
  const [gain, setGain] = useState(100);
  const [showGuide, setShowGuide] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [exercise, setExercise] = useState<(typeof exercises)[number] | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'retry' | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const movingPointer = useRef<number | null>(null);
  const rotating = useRef<number | null>(null);
  const zone = useMemo(() => ultrasoundZoneAt(position, caseId), [position, caseId]);
  const view = ultrasoundViewFor(caseId, zone, angle);
  const region = zone ? ultrasoundZones[zone] : null;
  const clinicalCase = ultrasoundCases[caseId];
  const availableViews = zone ? clinicalCase.zoneViews[zone] ?? [] : [];
  const viewNumber = view ? availableViews.findIndex(item => item.image === view.image) + 1 : 0;

  useEffect(() => { if (zone) onSelectRegion?.(zone); }, [zone, onSelectRegion]);

  const moveProbe = (clientX: number, clientY: number) => {
    const bounds = bodyRef.current?.getBoundingClientRect();
    if (!bounds?.width || !bounds.height) return;
    setPosition({ x: clamp((clientX - bounds.left) / bounds.width), y: clamp((clientY - bounds.top) / bounds.height) });
  };
  const moveProbeWithKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const direction = positionDirection(event.key);
    if (!direction) return;
    event.preventDefault();
    nudgeProbe(direction.x, direction.y, event.shiftKey);
  };
  const nudgeProbe = (dx: number, dy: number, precise: boolean) => {
    const step = precise ? .01 : .04;
    setPosition(({ x, y }) => ({ x: clamp(x + dx * step), y: clamp(y + dy * step) }));
  };
  const nudgeAngle = (amount: number) => setAngle(value => Math.max(-90, Math.min(90, value + amount)));
  const stopMoving = (event: React.PointerEvent<HTMLDivElement>) => {
    if (movingPointer.current !== event.pointerId) return;
    movingPointer.current = null;
    setDragging(false);
  };
  const stopRotating = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (rotating.current === event.pointerId) rotating.current = null;
  };
  const rotateProbe = (clientX: number, clientY: number) => {
    const bounds = bodyRef.current?.getBoundingClientRect();
    if (!bounds?.width || !bounds.height) return;
    const x = bounds.left + position.x * bounds.width;
    const y = bounds.top + position.y * bounds.height;
    const degrees = Math.atan2(clientX - x, y - clientY) * 180 / Math.PI;
    setAngle(Math.round(Math.max(-90, Math.min(90, degrees))));
  };
  const chooseZone = (id: UltrasoundZone) => {
    setPosition({ x: ultrasoundZones[id].x, y: ultrasoundZones[id].y });
    setAngle(-35);
  };
  const chooseCase = (id: UltrasoundCaseId) => {
    setExercise(null);
    setFeedback(null);
    setCaseId(id);
    setPosition(startingPosition(id));
    setAngle(-35);
  };
  const startExercise = (task: (typeof exercises)[number]) => {
    setExercise(task);
    setFeedback(null);
    setCaseId(task.caseId);
    setPosition({ x: .5, y: .21 });
    setAngle(-35);
  };
  const showRegions = showGuide && (!exercise || feedback === 'correct');

  return <section className="ultrasound-simulator" aria-label="Simulador de ultrassom">
    <header className="us-heading"><div><small>SIMULADOR INTERATIVO · USG</small><h2>Explore a janela acústica</h2><p>Toque, clique ou arraste sobre o abdome para posicionar a sonda. Use a alça ou os botões de rotação para comparar as vistas disponíveis do caso.</p></div><span>USG · modo B</span></header>
    {!exercise && <div className="us-case-picker"><label>Escolha um caso real da Radiopaedia<select aria-label="Caso de ultrassom da Radiopaedia" value={caseId} onChange={event => chooseCase(event.target.value as UltrasoundCaseId)}>{ultrasoundCaseOrder.map(id => <option key={id} value={id}>{ultrasoundCases[id].title} · rID {id}</option>)}</select></label><p>{clinicalCase.description} <a href={clinicalCase.source} target="_blank" rel="noreferrer">Ver caso ↗</a></p><a className="us-search-link" href="https://radiopaedia.org/search?scope=cases&q=ultrasound" target="_blank" rel="noreferrer">Buscar mais casos na Radiopaedia ↗</a></div>}
    <section className="us-exercises" aria-label="Exercícios de localização">
      <h3>{exercise?.label ?? 'Treine a localização'}</h3>
      {exercise ? <>
        <p>Posicione a sonda no tronco e confira a janela escolhida.</p>
        <div className="us-region-list">
          <button type="button" onClick={() => setFeedback(zone === exercise.target ? 'correct' : 'retry')}>Conferir posição</button>
          <button type="button" onClick={() => chooseCase(caseId)}>Voltar à exploração livre</button>
        </div>
        {feedback && <p role="status">{feedback === 'correct' ? exercise.feedback : `Ajuste a posição. ${exercise.hint}`}</p>}
      </> : <div className="us-region-list">
        {exercises.map(task => <button type="button" key={task.target} onClick={() => startExercise(task)}>{task.label}</button>)}
      </div>}
    </section>
    <div className="us-layout">
      <div className="us-body-panel">
        <div className="us-panel-title"><strong>Superfície do corpo</strong><small>Vista anterior · direita do paciente à esquerda</small></div>
        <div className="us-body-map" ref={bodyRef} role="group" tabIndex={0} aria-label="Posição do transdutor. Use as setas para mover a sonda." onKeyDown={moveProbeWithKeys} onPointerDown={event => {
          if (event.button !== 0 || movingPointer.current !== null || rotating.current !== null || (event.target as Element).closest('button')) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          movingPointer.current = event.pointerId;
          setDragging(true);
          moveProbe(event.clientX, event.clientY);
        }} onPointerMove={event => {
          if (movingPointer.current === event.pointerId) moveProbe(event.clientX, event.clientY);
        }} onPointerUp={stopMoving} onPointerCancel={stopMoving} onLostPointerCapture={stopMoving}>
          <svg viewBox="0 0 300 440" role="img" aria-label="Esquema anterior do tronco humano" preserveAspectRatio="none">
            <defs><linearGradient id="usBodyGradient" x1="0" x2="1"><stop stopColor="#214456"/><stop offset=".5" stopColor="#467086"/><stop offset="1" stopColor="#214456"/></linearGradient></defs>
            <path d="M113 15 Q150 2 187 15 L206 46 Q228 56 247 76 Q261 100 262 140 L263 271 Q247 337 215 393 L194 429 L106 429 L85 393 Q53 337 37 271 L38 140 Q39 100 53 76 Q72 56 94 46 Z" fill="url(#usBodyGradient)" stroke="#79a7b4" strokeWidth="2"/>
            <path d="M98 55 Q150 80 202 55 M150 82 L150 390 M63 158 Q150 192 237 158 M78 268 Q150 293 222 268" fill="none" stroke="#8ab8c0" strokeOpacity=".24" strokeWidth="2"/>
            <path d="M90 149 Q108 126 155 154 Q159 193 128 213 Q102 201 86 177Z" fill="#607b55" opacity=".52"/><path d="M101 250 Q120 232 138 246 Q145 278 123 309 Q101 296 101 250Z" fill="#7297a1" opacity=".38"/><path d="M164 250 Q182 232 200 246 Q207 278 185 309 Q163 296 164 250Z" fill="#7297a1" opacity=".38"/><ellipse cx="150" cy="346" rx="28" ry="22" fill="#7297a1" opacity=".38"/>
            <text x="42" y="126" fill="#bdd9dd" fontSize="10">D</text><text x="249" y="126" fill="#bdd9dd" fontSize="10">E</text>
          </svg>
          {showRegions && ultrasoundZoneOrder.filter(id => clinicalCase.zoneViews[id]?.length).map(id => <button key={id} type="button" className={'us-hotspot ' + (zone === id ? 'active' : '')} style={{ left: `${ultrasoundZones[id].x * 100}%`, top: `${ultrasoundZones[id].y * 100}%` }} onClick={() => chooseZone(id)} title={ultrasoundZones[id].label} aria-label={`Selecionar ${ultrasoundZones[id].label}`}>{ultrasoundZones[id].label}</button>)}
          <div className={'us-probe ' + (dragging ? 'dragging' : '')} style={{ left: `${position.x * 100}%`, top: `${position.y * 100}%`, transform: `translate(-50%, -48%) rotate(${angle}deg)` }}><button className="us-probe-handle" type="button" role="slider" aria-label="Girar transdutor" aria-valuemin={-90} aria-valuemax={90} aria-valuenow={angle} aria-valuetext={`${angle} graus; ${availableViews.length} ${availableViews.length === 1 ? 'vista real' : 'vistas reais'} nesta região`} title="Arraste para girar o transdutor" onPointerDown={event => { if (event.button !== 0 || movingPointer.current !== null || rotating.current !== null) return; event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); rotating.current = event.pointerId; rotateProbe(event.clientX, event.clientY); }} onPointerMove={event => { if (rotating.current === event.pointerId) rotateProbe(event.clientX, event.clientY); }} onPointerUp={stopRotating} onPointerCancel={stopRotating} onLostPointerCapture={stopRotating} onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') { event.preventDefault(); setAngle(value => Math.max(-90, value - 10)); } if (event.key === 'ArrowRight' || event.key === 'ArrowUp') { event.preventDefault(); setAngle(value => Math.min(90, value + 10)); } if (event.key === 'Home') { event.preventDefault(); setAngle(-90); } if (event.key === 'End') { event.preventDefault(); setAngle(90); } }}><span>↻</span></button><span className="us-probe-head"/><span className="us-beam"/></div>
        </div>
        <div className="us-map-help">Toque no tronco para mover · use setas no mapa para ajustar</div>
        <PositionControls target="a sonda" onMove={nudgeProbe} />
        <div className="position-controls" role="group" aria-label="Girar a sonda sem arrastar">
          <span className="position-controls-label" role="status">Rotação: {angle}°</span>
          <div className="position-controls-buttons">
            <button type="button" aria-label="Girar a sonda 15 graus à esquerda" onClick={() => nudgeAngle(-15)}>↶ 15°</button>
            <button type="button" aria-label="Girar a sonda 15 graus à direita" onClick={() => nudgeAngle(15)}>↷ 15°</button>
          </div>
        </div>
      </div>
      <div className="us-image-panel">
        <div className="us-panel-title"><strong>{region?.label ?? 'Fora da janela documentada'}</strong><small>{view?.label ?? 'Posicione o transdutor sobre uma região marcada'}</small></div>
        <div className="us-image-stage" aria-live="polite">
          {view ? <img key={view.image} src={view.image} alt={`Imagem real de ultrassom: ${view.organ}. ${view.label}. Caso da Radiopaedia por ${view.author}.`} style={{ filter: `brightness(${gain}%)` }} /> : <div className="us-no-window"><span>◉</span><strong>Sem imagem nesta posição</strong><p>Desloque o transdutor para explorar outra região do tronco.</p></div>}
          <div className="us-scan-label">{view ? `US · ${view.organ.toUpperCase()} · VISTA ${viewNumber}/${availableViews.length}` : 'US · SEM JANELA'}</div>
        </div>
        <div className="us-image-caption">{view ? <><strong>{view.label}</strong><p>{view.note}</p>{availableViews.length === 1 && <p className="us-view-limit">Só há uma imagem dessa região neste caso. Girar a sonda não cria outro corte real.</p>}<span>Caso cortesia de {view.author}, <a href="https://radiopaedia.org" target="_blank" rel="noreferrer">Radiopaedia.org</a>, <a href={view.source} target="_blank" rel="noreferrer">rID {caseId} ↗</a></span></> : <p>A posição indicada é um guia anatômico esquemático.</p>}</div>
      </div>
    </div>
    <div className="us-controls">
      <label>Ganho da imagem <strong>{gain}%</strong><input type="range" min="65" max="140" value={gain} onChange={event => setGain(Number(event.target.value))} aria-label="Ganho da imagem" /></label>
      {(!exercise || feedback === 'correct') && <button type="button" onClick={() => setShowGuide(value => !value)} aria-pressed={showGuide}>{showGuide ? 'Ocultar' : 'Mostrar'} regiões</button>}
    </div>
    {(!exercise || feedback === 'correct') && <div className="us-region-list" aria-label="Regiões para explorar">{ultrasoundZoneOrder.filter(id => clinicalCase.zoneViews[id]?.length).map(id => <button type="button" key={id} className={zone === id ? 'active' : ''} onClick={() => chooseZone(id)}>{ultrasoundZones[id].label}</button>)}</div>}
    <p className="us-limitation"><strong>Como funciona:</strong> escolha um dos casos verificados acima. A rotação na alça do transdutor alterna as vistas reais disponíveis daquele órgão. A troca é discreta: as imagens não são uma sequência contínua nem têm coordenadas do transdutor. O ganho altera apenas a visualização.</p>
  </section>;
}
