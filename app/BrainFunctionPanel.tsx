import { useEffect } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type { useBrainNarration } from './useBrainNarration';
import { brainNarration, brainPhase, brainRegions, brainRoleColor, brainScenarios, type BrainOverlayState, type BrainRegion, type BrainScenarioId } from './brain-function';
import './brain-function.css';

export const initialBrainState: BrainOverlayState = { scenario: 'normal', phase: 0, animate: false, signals: true };
export default function BrainFunctionPanel({ state, setState, selection, onFocus, onStroke, onNeuron, hiddenOverlay, narration }: {
  state: BrainOverlayState;
  setState: (updater: (previous: BrainOverlayState) => BrainOverlayState) => void;
  selection: string;
  onFocus: (mesh: string) => void;
  onStroke?: () => void;
  onNeuron: () => void;
  hiddenOverlay: boolean;
  narration: ReturnType<typeof useBrainNarration>;
}) {
  const scenario = brainScenarios[state.scenario];
  const phase = brainPhase(state);
  const regionKey = (Object.keys(brainRegions) as BrainRegion[]).find(key => brainRegions[key].mesh === selection);
  const region = regionKey ? brainRegions[regionKey] : null;
  useEffect(() => {
    if (!state.animate || hiddenOverlay || narration.waiting) return;
    const timer = window.setTimeout(() => {
      setState(previous => previous.phase + 1 < brainScenarios[previous.scenario].phases.length ?
        { ...previous, phase: previous.phase + 1 } : { ...previous, animate: false });
    }, narration.enabled && !narration.unavailable ? 650 : 5200);
    return () => window.clearTimeout(timer);
  }, [state.animate, state.phase, state.scenario, setState, hiddenOverlay, narration.waiting, narration.enabled, narration.unavailable]);
  const showPhase = (phase: number) => setState(previous => ({ ...previous, phase, animate: false }));
  return <section className="brain-function" aria-label="Encéfalo funcional">
    <header>
      <h3>Encéfalo funcional</h3>
      <small>MODELO DIDÁTICO · SEM EEG OU DADOS DE PACIENTE</small>
    </header>
    <div className="brain-function-scenarios" role="group" aria-label="Cenários funcionais">
      {(Object.keys(brainScenarios) as BrainScenarioId[]).map(key =>
        <button type="button" key={key} aria-pressed={state.scenario === key}
          onClick={() => setState(previous => ({ ...previous, scenario: key, phase: 0, animate: false }))}>
          {brainScenarios[key].label}
        </button>)}
    </div>
    <div className="brain-function-nav" role="group" aria-label="Controlar sequência">
      <button type="button" disabled={state.phase === 0} onClick={() => showPhase(state.phase - 1)}>← Anterior</button>
      <button type="button" disabled={state.phase === scenario.phases.length - 1} onClick={() => showPhase(state.phase + 1)}>Próxima →</button>
      <label><input type="checkbox" checked={state.signals} onChange={event => {
        const signals = event.currentTarget.checked; setState(previous => ({ ...previous, signals }));
      }} /> Mostrar conexões e descargas</label>
    </div>
    <p className="brain-function-legend">{scenario.legend}</p>
    {hiddenOverlay && <p>Para ver as descargas e os destaques no 3D, junte as camadas e desative o corte e o modo Pontos.</p>}
    <div role="status" aria-live="polite">
      <h4>{state.phase + 1} / {scenario.phases.length} · {phase.title}</h4>
      <p>{phase.description}</p>
    </div>
    <div className="brain-function-sites" role="group" aria-label="Regiões desta etapa">
      {phase.sites.map(site => <button type="button" key={site.key} aria-pressed={selection === brainRegions[site.key].mesh}
        onClick={() => onFocus(brainRegions[site.key].mesh)}>
        <i aria-hidden="true" style={{ background: brainRoleColor(state.scenario, site.role) }} />
        {brainRegions[site.key].name}
      </button>)}
    </div>
    <label className="brain-function-picker">Explorar outra região
      <select value={regionKey ?? ''} onChange={event => {
        const key = event.currentTarget.value as BrainRegion; if (brainRegions[key]) onFocus(brainRegions[key].mesh);
      }}>
        <option value="" disabled>Escolha uma estrutura…</option>
        {(Object.keys(brainRegions) as BrainRegion[]).map(key => <option value={key} key={key}>{brainRegions[key].name}</option>)}
      </select>
    </label>
    {region && <p className="brain-function-role"><strong>{region.name}.</strong> {region.role}</p>}
    <details><summary>Ler transcrição da etapa</summary><p>{brainNarration(state)}</p></details>
    <p className="brain-function-note">{scenario.caveat} <a href={scenario.source.url} target="_blank" rel="noreferrer">{scenario.source.label} ↗</a></p>
    <div className="brain-function-nav">
      <button type="button" onClick={onNeuron}>Ver a escala do neurônio</button>
      {state.scenario === 'stroke' && onStroke && <button type="button" onClick={onStroke}>Abrir caso integrado de AVC</button>}
    </div>
  </section>;
}

export function BrainStageControls({ state, setState, hiddenOverlay, narration, narrationUrl }: {
  state: BrainOverlayState;
  setState: (updater: (previous: BrainOverlayState) => BrainOverlayState) => void;
  hiddenOverlay: boolean;
  narration: ReturnType<typeof useBrainNarration>;
  narrationUrl: string;
}) {
  const scenario = brainScenarios[state.scenario];
  return (
    <div className="brain-function-voice" role="group" aria-label="Animação e narração em português">
      <button type="button" disabled={hiddenOverlay} onClick={() => setState(previous => ({
        ...previous, phase: !previous.animate && previous.phase === scenario.phases.length - 1 ? 0 : previous.phase, animate: !previous.animate,
      }))}>{state.animate ? 'Pausar sequência' : 'Reproduzir sequência'}</button>
      <audio ref={narration.audio} src={narrationUrl} preload="none" />
      <button type="button" aria-pressed={narration.enabled} onClick={narration.toggle}>
        {narration.enabled ? <VolumeX aria-hidden="true" size={17} /> : <Volume2 aria-hidden="true" size={17} />}
        {narration.enabled ? 'Silenciar narração' : 'Ouvir explicação'}
      </button>
      {narration.enabled && <button type="button" onClick={narration.replay}>Repetir etapa</button>}
      {narration.unavailable && <p role="status">O áudio não carregou. Tente repetir a etapa ou leia a explicação abaixo.</p>}
    </div>
  );
}
