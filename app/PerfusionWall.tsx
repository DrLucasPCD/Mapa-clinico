import { useState } from 'react';
import { perfusion, type PerfusionStage } from './coronary-study';

export default function PerfusionWall({
  damage,
  color,
  stage,
  collaterals,
  paused,
}: {
  damage: number;
  color: string;
  stage: PerfusionStage;
  collaterals: boolean;
  paused: boolean;
}) {
  const [cut, showCut] = useState(false);
  const state = perfusion(stage, collaterals);
  const affected = stage !== 'normal';
  return (
    <div className="cs-wall">
      <h3>{state.title}</h3>
      <div className="cs-readings">
        <div>
          Fluxo direto distal
          <b>{state.blocked ? 'Interrompido' : 'Presente'}</b>
        </div>
        <div>
          Aporte de O₂<b>{state.oxygen}</b>
        </div>
        <div>
          Contração<b>{state.contraction}</b>
        </div>
      </div>
      <button aria-expanded={cut} onClick={() => showCut(!cut)}>
        {cut ? 'Ocultar corte' : 'Mostrar corte'}
      </button>
      {cut && (
        <>
          <svg
            viewBox="0 0 320 120"
            aria-label="Corte didático da parede ventricular com cavidade abaixo e epicárdio acima"
            style={{ animationPlayState: paused ? 'paused' : 'running' }}
          >
            <text x="10" y="15">
              Epicárdio
            </text>
            <text x="310" textAnchor="end" y="15">
              Superfície externa
            </text>
            {Array.from({ length: 30 }, (_, i) => {
              const distance = Math.abs(14.5 - i);
              const inside = affected && distance < 9;
              const dead =
                state.injury && inside
                  ? Math.max(
                      0,
                      (0.075 + 0.72 * damage) * (1 - (distance / 9) ** 2),
                    )
                  : 0;
              const h = 63 - distance * 0.65;
              return (
                <g key={i} transform={'translate(' + (10 + i * 10) + ' 23)'}>
                  <g
                    className={
                      inside
                        ? dead
                          ? 'cs-akinetic'
                          : 'cs-weak'
                        : 'cs-contract'
                    }
                  >
                    {Array.from({ length: 8 }, (_, j) => (
                      <rect
                        key={j}
                        y={(j * h) / 8}
                        width={9.5}
                        height={h / 8 - 0.7}
                        rx="2"
                        fill={
                          j >= 8 * (1 - dead) - 0.5
                            ? '#a3a9b8'
                            : inside
                              ? color
                              : '#de7564'
                        }
                      />
                    ))}
                  </g>
                </g>
              );
            })}
            <text x="10" y="109">
              Subendocárdio
            </text>
            <text x="310" textAnchor="end" y="109">
              Cavidade ventricular
            </text>
          </svg>
          <div className="cs-key">
            <span style={{ color: '#fa9987' }}>● Preservado</span>
            {affected && (
              <span style={{ color: state.reopened ? '#54dec6' : '#c3afff' }}>
                ● {state.reopened ? 'Reperfundido' : 'Isquêmico'}
              </span>
            )}
            {state.injury && (
              <span style={{ color: '#c5cbd6' }}>● Necrose</span>
            )}
          </div>
        </>
      )}
      <p>{state.text}</p>
      {state.indirect && (
        <p>
          Os pontos turquesa mostram chegada de sangue por uma via colateral no
          trecho distal. Esse aporte pode limitar a lesão, sem desobstruir a
          artéria.
        </p>
      )}
      <small>
        Relógio didático de oclusão completa. Neste exemplo a força pode cair já
        no primeiro minuto e a lesão irreversível é ilustrada a partir de cerca
        de 30 min. Ela pode progredir por 2–4 h ou mais. As cores são
        simbólicas. O tempo varia com o fluxo residual, as colaterais e a
        demanda. Não há tempo seguro de espera nem previsão individual.
      </small>
    </div>
  );
}
