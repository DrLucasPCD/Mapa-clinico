import { useState, type RefCallback } from 'react';
import Lab3dScene from './Lab3dScene';
import HeartFlowControls from './HeartFlowControls';
import { conductionSteps } from './ecg-conduction';
import { labLayers, type LabCamera } from './lab3d-data';
import { type HeartFlowOptions } from './heart-coronary-flow';
import {
  ecgLeads,
  type ConductionStage,
  type LeadId,
  type Vector,
} from './ecg-model';
import type { CardiacMotion } from './heart-cycle';

type Props = {
  vector: Vector;
  lead: LeadId;
  visibleLeads: readonly LeadId[];
  time: number;
  motion: CardiacMotion;
  stage: ConductionStage | null;
  showConduction: boolean;
  flowPanel: RefCallback<HTMLDetailsElement>;
  onSelectLead: (id: LeadId) => void;
};

const layers = labLayers.heart.map((layer) => layer.id);
const noop = () => {};
const cameraOptions = [
  ['frontal', 'Frontal'],
  ['superior', 'Superior'],
  ['oblique', 'Oblíqua'],
] as const;

export default function EcgHeart({
  time,
  vector,
  stage,
  motion,
  lead,
  visibleLeads,
  showConduction,
  onSelectLead,
  flowPanel,
}: Props) {
  const [flow, setFlow] = useState<HeartFlowOptions>({
    chambers: false,
    greatVessels: false,
    arteries: false,
    veins: false,
  });
  const [finish, setFinish] = useState<
    'natural' | 'open' | 'ghost' | 'section'
  >('section');
  const sectionAvailable =
    !visibleLeads.length && !flow.greatVessels && !flow.arteries && !flow.veins;
  const section = finish === 'section' && sectionAvailable;
  const [closeup, setCloseup] = useState(false);
  const [leak, setLeak] = useState(false);
  const [opening, setOpening] = useState(65);
  const [selected, setSelected] = useState('');
  const [branch, setBranch] = useState('all');
  const [preset, setPreset] = useState<{ camera: LabCamera; key: number }>();
  const plane = ecgLeads[lead].plane;
  const preferred =
    visibleLeads.length === 0
      ? 'frontal'
      : visibleLeads.some((id) => ecgLeads[id].plane !== plane)
        ? 'oblique'
        : plane === 'frontal'
          ? 'frontal'
          : 'superior';
  return (
    <>
      <div className="ecg-heart">
        <div className="ecg-heart-view">
          <Lab3dScene
            scope="heart"
            molecule="dopamina"
            layers={
              finish === 'open' && !flow.greatVessels
                ? layers.filter((layer) => layer !== 'great')
                : layers
            }
            view={finish === 'ghost' ? 'ghost' : 'natural'}
            section={section}
            mitralFocus={section && closeup}
            regurgitation={leak}
            chamberOpening={finish === 'open' ? opening : undefined}
            spread={0}
            cut={0}
            axis="coronal"
            selected={selected}
            focus={0}
            camera={preset?.camera ?? preferred}
            cameraReset={preset?.key ?? 0}
            lookAtLesion={false}
            pointCloud={false}
            showHydrogen={false}
            flow={flow}
            coronaryBranch={branch}
            electrical={{
              lead,
              visibleLeads,
              showConduction,
              onSelectLead,
              external: { time, vector, stage, motion },
            }}
            stage={0}
            progress={0}
            playing={false}
            bpm={60 / motion.period}
            lockedCamera={false}
            vectors={false}
            chamberView="all"
            onSelect={setSelected}
            onParts={noop}
          />
        </div>
        <div className="ecg-heart-controls" aria-label="Orientação da câmera">
          {cameraOptions.map(([camera, label]) => (
            <button
              type="button"
              key={camera}
              onClick={() => {
                setCloseup(false);
                setPreset((previous) => ({
                  camera,
                  key: (previous?.key ?? 0) + 1,
                }));
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <fieldset className="ecg-tissue" aria-label="Detalhes do coração">
        <div>
          {(['section', 'natural', 'open', 'ghost'] as const).map((id) => (
            <button
              type="button"
              key={id}
              aria-pressed={
                (finish === 'section' && !section ? 'natural' : finish) === id
              }
              disabled={id === 'section' && !sectionAvailable}
              onClick={() => {
                setFinish(id);
                setSelected('');
                setCloseup(false);
              }}
            >
              {
                {
                  section: '4 câmaras',
                  natural: 'Externo',
                  open: 'Dissecar',
                  ghost: 'Translúcido',
                }[id]
              }
            </button>
          ))}
        </div>
        {section && (
          <button
            type="button"
            aria-pressed={closeup}
            onClick={() => setCloseup((value) => !value)}
          >
            {closeup ? 'Ver coração inteiro' : 'Ampliar valva mitral'}
          </button>
        )}
        {section && (
          <small>Corte didático · toque nas estruturas para identificar</small>
        )}
        {!sectionAvailable && (
          <small>
            Use “Sem eixos” e desligue o fluxo nos vasos para ver o corte de
            quatro câmaras.
          </small>
        )}
        {finish === 'open' && (
          <label>
            Abertura
            <input
              type="range"
              min="0"
              max="100"
              value={opening}
              aria-label="Abertura das câmaras"
              onChange={(event) =>
                setOpening(event.currentTarget.valueAsNumber)
              }
            />
            <output>{opening}%</output>
          </label>
        )}
        {showConduction && (
          <small>
            {stage ? conductionSteps[stage.index].label : 'Entre ondas'} ·
            Ativação ilustrativa
          </small>
        )}
        {section && (
          <label>
            <input
              type="checkbox"
              checked={leak}
              onChange={(e) => setLeak(e.currentTarget.checked)}
            />
            Simular regurgitação mitral
          </label>
        )}
        {section && leak && (
          <small>
            Reproduza o ECG para ver o jato sistólico do ventrículo ao átrio
            esquerdo. Exemplo visual independente do traçado.
          </small>
        )}
      </fieldset>
      <details className="ecg-heart-flow" ref={flowPanel}>
        <summary>Fluxo no coração 3D</summary>
        <HeartFlowControls
          flow={flow}
          setFlow={setFlow}
          branch={branch}
          setBranch={setBranch}
        />
      </details>
    </>
  );
}
