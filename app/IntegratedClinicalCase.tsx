import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import {
  canonicalId, correctTerritory, getIntegratedStudy, INTEGRATED_RESUME_KEY, strokeAtlas,
  strokeCase, strokeImage, strokeOrganIds, territoryAnswers, withinStrokeTarget,
  type SessionStep, type StudyMark, type StudyState,
} from './integrated-clinical';
import { recordTrainingReview } from './training-review';
import './integrated-clinical.css';

const Atlas = lazy(() => import('./Atlas'));
const defaultReference = canonicalId(strokeAtlas[0].id);
const stages = ['Caso', 'Imagem', 'Localização', 'Correção'] as const;
const movements = [
  ['←', 'Esquerda', -1, 0], ['↑', 'Para cima', 0, -1],
  ['↓', 'Para baixo', 0, 1], ['→', 'Direita', 1, 0],
] as const;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export default function IntegratedClinicalCase({ onExit, onOpenImaging, onBrainFunction, reviewStep }: { onExit: () => void; onOpenImaging?: () => void; onBrainFunction?: () => void; reviewStep?: 1 | 2 }) {
  const [state, setState] = useState<StudyState>(() => {
    const saved = getIntegratedStudy();
    return reviewStep === 1 ? { ...saved, step: 1, mark: undefined, imageChecked: false } :
      reviewStep === 2 ? { ...saved, step: 2, choice: undefined, choiceChecked: false } : saved;
  });
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [selected, setSelected] = useState(defaultReference);
  const [isolated, setIsolated] = useState(false);
  const [atlasReset, setAtlasReset] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const changedStage = useRef(false);
  const { step, mark, imageChecked, choice, choiceChecked } = state;
  useEffect(() => {
    const before = getIntegratedStudy();
    if (reviewStep) return;
    try {
      if (JSON.stringify(before) !== JSON.stringify(state)) localStorage.setItem(INTEGRATED_RESUME_KEY, JSON.stringify(state));
    } catch { /* A sessão segue sem armazenamento. */ }
  }, [state, reviewStep]);
  useEffect(() => { if (changedStage.current) heading.current?.focus(); }, [step]);
  const go = (next: SessionStep) => { changedStage.current = true; setState(prev => ({ ...prev, step: next })); };
  const checkedImage = mark && withinStrokeTarget(mark);
  const markImage = (value: StudyMark) => setState(prev => ({ ...prev, mark: value, imageChecked: false }));
  const move = (dx: number, dy: number, precise = false) => {
    const size = precise ? .005 : .025;
    setState(prev => {
      const point = prev.mark ?? { x: .5, y: .5 };
      return { ...prev, imageChecked: false, mark: { x: clamp(point.x + dx * size), y: clamp(point.y + dy * size) } };
    });
  };
  const onImageClick = (event: MouseEvent<HTMLButtonElement>) => {
    const b = event.currentTarget.getBoundingClientRect();
    if (!event.detail) { if (!mark) markImage({ x: .5, y: .5 }); return; }
    markImage({ x: clamp((event.clientX - b.left) / b.width), y: clamp((event.clientY - b.top) / b.height) });
  };
  const onImageKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const command = { ArrowLeft: 0, ArrowUp: 1, ArrowDown: 2, ArrowRight: 3 }[event.key];
    if (command === undefined) return;
    event.preventDefault();
    const [, , x, y] = movements[command];
    move(x, y, event.shiftKey);
  };
  const restart = () => { setState({ step: 0 }); setAtlasOpen(false); setSelected(defaultReference); setIsolated(false); changedStage.current = true; };
  const currentStructure = strokeAtlas.find(item => canonicalId(item.id) === selected);

  return <section className="integrated-session training-screen" aria-label="Caso clínico integrado de AVC">
    <header className="integrated-header">
      <div><small>CASO INTEGRADO · NEUROLOGIA</small><h2 ref={heading} tabIndex={-1}>{stages[step]} <span>{step + 1} de {stages.length}</span></h2></div>
      <button className="training-secondary" type="button" onClick={onExit}>Voltar ao início</button>
    </header>
    <ol className="integrated-progress" aria-label="Etapas do caso">{stages.map((label, i) =>
      <li key={label} aria-current={step === i ? 'step' : undefined}>{i + 1}. {label}</li>)}</ol>
    {step === 0 && <article className="training-card">
      <h3>Fraqueza de início súbito</h3><p>{strokeCase.presentation}</p>
      <p>Você vai localizar um sinal na TC, propor a lateralidade e o território e conferir as estruturas correspondentes no Atlas.</p>
      <button className="training-primary" type="button" onClick={() => go(1)}>Abrir TC de admissão</button>
    </article>}
    {step === 1 && <article className="training-card">
      <h3>Localize o achado na TC</h3><p>Marque a hiperdensidade linear no trajeto arterial. Use a orientação radiológica: o lado direito do paciente fica à esquerda da imagem.</p>
      <figure className="training-figure visual-figure">
        <div className="visual-image">
          <button type="button" className="visual-click" aria-label="Marcar na TC. Use as setas para mover e Shift com seta para ajustes pequenos." onClick={onImageClick} onKeyDown={onImageKey}>
            <img src={strokeImage.image} alt="Corte axial de TC de admissão, sem marcações" />
          </button>
          {mark && <span aria-hidden="true" className="visual-mark" style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%` }} />}
          {imageChecked && <span aria-hidden="true" className="visual-target" style={{ left: `${strokeImage.target.x * 100}%`, top: `${strokeImage.target.y * 100}%`, width: `${strokeImage.target.rx * 200}%`, height: `${strokeImage.target.ry * 200}%` }} />}
        </div>
        <figcaption>{strokeImage.credit} · <a href={strokeImage.source} target="_blank" rel="noreferrer">Caso original</a> · <a href={strokeImage.licence} target="_blank" rel="noreferrer">Licença</a></figcaption>
      </figure>
      <div className="integrated-direction" role="group" aria-label="Ajustar marcação na imagem">
        {movements.map(([symbol, name, dx, dy]) => <button type="button" key={name} aria-label={name} onClick={() => move(dx, dy)}>{symbol}</button>)}
      </div>
      {mark && <small>Posição na imagem: {Math.round(mark.x * 100)}% da esquerda, {Math.round(mark.y * 100)}% do topo.</small>}
      {imageChecked && <p className="training-feedback" role="status"><strong>{checkedImage ? 'Marcação correta. ' : 'Compare com a região destacada. '}</strong>{strokeImage.explanation}</p>}
      <div className="training-actions">
        <button className="training-secondary" type="button" onClick={() => go(0)}>Voltar</button>
        <button className="training-primary" type="button" disabled={!mark || imageChecked} onClick={() => {
          if (!mark) return;
          recordTrainingReview('integrated', 'image', withinStrokeTarget(mark));
          setState(prev => ({ ...prev, imageChecked: true }));
        }}>Conferir marcação</button>
        {imageChecked && <button className="training-primary" type="button" onClick={() => go(2)}>Responder localização</button>}
      </div>
    </article>}
    {step === 2 && <article className="training-card">
      <h3>Lateralidade e território</h3><p>Diante da hemiplegia esquerda e do achado arterial na TC, qual é a localização mais compatível?</p>
      <fieldset className="integrated-options"><legend>Escolha a topografia</legend>
        {territoryAnswers.map((answer, i) => <label key={answer}>
          <input type="radio" name="integrated-territory" checked={choice === i} disabled={choiceChecked} onChange={() => setState(prev => ({ ...prev, choice: i }))} /> {answer}</label>)}
      </fieldset>
      {choiceChecked && <p className="training-feedback" role="status"><strong>{choice === correctTerritory ? 'Correto. ' : 'Revise a lateralidade. '}</strong>{strokeCase.explanation}</p>}
      <div className="training-actions">
        <button className="training-secondary" type="button" onClick={() => go(1)}>Voltar à imagem</button>
        <button className="training-primary" type="button" disabled={choice === undefined || choiceChecked} onClick={() => {
          if (choice === undefined) return;
          recordTrainingReview('integrated', 'localization', choice === correctTerritory);
          setState(prev => ({ ...prev, choiceChecked: true }));
        }}>Conferir localização</button>
        {choiceChecked && <button className="training-primary" type="button" onClick={() => go(3)}>Ver correção e Atlas</button>}
      </div>
    </article>}
    {step === 3 && <article className="training-card integrated-debrief">
      <h3>Território da artéria cerebral média direita</h3>
      <p>{strokeCase.findings}</p><p>{strokeCase.explanation}</p>
      <p><strong>O sinal arterial não é o contorno do infarto.</strong> A marcação na TC identifica o sinal; o Atlas mostra estruturas de referência. As imagens avulsas deste caso não trazem a geometria necessária para registrar e reconstruir a lesão do paciente.</p>
      <div className="integrated-comparison">
        {strokeCase.images.map(item => <figure key={item.src}><img loading="lazy" src={item.src} alt={item.label} /><figcaption>{item.label}</figcaption></figure>)}
      </div>
      <small>{strokeCase.author} · <a href={strokeCase.source} target="_blank" rel="noreferrer">Radiopaedia</a> · <a href={strokeImage.licence} target="_blank" rel="noreferrer">Licença</a></small>
      {((mark && !checkedImage) || (choice !== undefined && choice !== correctTerritory)) &&
        <p>As etapas em que você errou podem ser refeitas em <strong>Minha revisão</strong>.</p>}
      <div className="training-actions">
        <button className="training-primary" type="button" onClick={() => setAtlasOpen(open => !open)} aria-expanded={atlasOpen}>{atlasOpen ? 'Fechar Atlas 3D' : 'Abrir anatomia deste caso em 3D'}</button>
        <button className="training-secondary" type="button" onClick={() => go(1)}>Rever a TC</button>
        {onOpenImaging && <button className="training-secondary" type="button" onClick={onOpenImaging}>Abrir leitor DICOM</button>}
        {onBrainFunction && <button className="training-secondary" type="button" onClick={onBrainFunction}>Ver o que muda no encéfalo</button>}
        <button className="training-secondary" type="button" onClick={restart}>Refazer caso</button>
      </div>
      {atlasOpen && <section className="integrated-case-atlas" aria-label="Atlas anatômico do caso">
        <div className="training-actions">
          {strokeAtlas.map(item => <button className="training-secondary" type="button" key={item.id} aria-pressed={selected === canonicalId(item.id)} onClick={() => {
            setSelected(canonicalId(item.id)); setAtlasReset(n => n + 1);
          }}>{item.label}</button>)}
          <button className="training-secondary" type="button" aria-pressed={isolated} onClick={() => setIsolated(v => !v)}>{isolated ? 'Mostrar estruturas vizinhas' : 'Isolar estrutura'}</button>
        </div>
        <p><strong>Referência anatômica didática:</strong> {currentStructure?.label ?? 'estrutura selecionada'}. O destaque indica a estrutura no modelo genérico, não a área do infarto.</p>
        <Suspense fallback={<p role="status">Preparando as estruturas do caso…</p>}>
          <Atlas selected={selected} isolate={isolated} system="all" cut={0} plane="axial" organs={strokeOrganIds} pathology="" explode={0} beating={false} motion={0} hidden={[]} reset={atlasReset} onSelect={setSelected} />
        </Suspense>
      </section>}
    </article>}
  </section>;
}
