import { useEffect, useState, useMemo, memo } from 'react';
import { arteries, coronaryCase, levels, type Artery } from './coronary-study';
import {
  ecgBeats,
  electricalVector,
  projectLead,
  chestLeads,
  frontalLeads,
  rightLeads,
  posteriorLeads,
  type LeadId,
} from './ecg-model';
import PerfusionWall from './PerfusionWall';
import { perfusion, timeline } from './coronary-study';
import MotionScene from './MotionScene';
import './motion-study.css';

const leads = [
  ...frontalLeads,
  ...chestLeads,
  ...rightLeads,
  ...posteriorLeads,
];
const modes = ['Territórios', 'Oclusão', 'BAV 2:1', 'TV monomórfica'];
const beats = ecgBeats('sinus', 75, 4);
const fast = ecgBeats('vt', 165, 4);
// Early anterior forces keep the precordial transition visible in this example.
function baseline(t: number, lead: LeadId) {
  const phase = t - 0.8 * Math.round(t / 0.8);
  const [x, y, z] = electricalVector(t, beats, 'sinus', 55);
  return projectLead(
    [x, y, z + 0.55 * Math.exp(-0.5 * ((phase + 0.006) / 0.011) ** 2)],
    lead,
  );
}
function wave(lead: LeadId, offset: number, mode: number) {
  const path: string[] = [];
  for (let i = 0; i <= 600; i++) {
    const t = i / 200 - 0.42;
    const phase = t - 0.8 * Math.round(t / 0.8);
    let mv = baseline(t, lead);
    if (mode === 2 && Math.abs(Math.round(t / 0.8)) % 2 === 1) {
      mv =
        projectLead([0.086, 0.134, 0.029], lead) *
        Math.exp(-0.5 * ((phase + 0.155) / 0.019) ** 2);
    } else if (mode === 3)
      mv = projectLead(electricalVector(t, fast, 'vt', -100), lead);
    else if (mode === 1)
      mv +=
        offset *
        0.1 *
        Math.min(
          1,
          Math.max(0, (phase - 0.038) / 0.012),
          Math.max(0, (0.19 - phase) / 0.06),
        );
    path.push((i ? 'L' : 'M') + i + ' ' + (130 - 80 * mv).toFixed(2));
  }
  return path.join('');
}
function StripChart({
  lead,
  offset,
  mode,
  view,
  large = false,
}: {
  lead: LeadId;
  offset: number;
  mode: number;
  view: number;
  large?: boolean;
}) {
  const normal = useMemo(() => wave(lead, 0, 0), [lead]);
  const changed = useMemo(() => wave(lead, offset, mode), [lead, mode, offset]);
  return (
    <svg
      viewBox="0 0 600 240"
      className="cs-strip"
      aria-label={'ECG sintético ' + lead}
    >
      {view !== 1 && (
        <path
          d={normal}
          stroke={view === 2 ? '#52738c' : '#102e3e'}
          strokeDasharray={view === 2 ? '6 4' : undefined}
        />
      )}
      {view !== 0 && (
        <path
          d={changed}
          stroke={
            mode === 1 && offset < 0
              ? '#1558ae'
              : mode === 1 && offset > 0
                ? '#bd333a'
                : '#102e3e'
          }
        />
      )}
      {large &&
        view !== 0 &&
        mode === 1 &&
        offset !== 0 &&
        [94, 254, 414, 574].map((x) => (
          <g key={x}>
            <rect x={x} y="15" width="19" height="207" fill="#df816722" />
            <circle
              cx={x}
              cy={130 - 8 * (offset + 10 * baseline(0.05, lead))}
              r="4"
              fill="#c44b3a"
            />
            <text x={x} y="25">
              J
            </text>
          </g>
        ))}
      {large &&
        view !== 0 &&
        mode === 2 &&
        [53, 213, 373, 533].map((x, i) => (
          <text textAnchor="middle" x={x} key={x} y="22">
            {i % 2 ? 'P bloqueada' : 'P → QRS'}
          </text>
        ))}
    </svg>
  );
}
const Strip = memo(StripChart);
export default function CoronaryLab() {
  const [mode, setMode] = useState(1),
    [artery, setArtery] = useState<Artery>('DA'),
    [level, setLevel] = useState(0),
    [left, dominance] = useState(false),
    [lead, pick] = useState<LeadId>('V3'),
    [view, compare] = useState(2),
    [extras, more] = useState(false);
  const [minutes, seek] = useState(0);
  const [reopened, reopen] = useState(false);
  const [speed, rate] = useState(3);
  const [ready, setReady] = useState(false);
  const [collaterals, toggleCollaterals] = useState(false);
  const [paused, pause] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const {
    stage: scenario,
    damage,
    color,
  } = timeline(minutes, reopened, collaterals);
  const stage = mode === 1 && view !== 0 ? scenario : 'normal';
  const tissue = perfusion(stage, collaterals);
  function configure() {
    seek(0);
    reopen(false);
    compare(2);
  }
  const advancing = ready && tissue.blocked && !paused && minutes < 240;
  useEffect(() => {
    if (!advancing) return;
    const id = window.setInterval(() => {
      if (!document.hidden)
        seek((previous) => Math.min(240, previous + speed / 4));
    }, 250);
    return () => clearInterval(id);
  }, [advancing, speed]);
  const { st, note } = coronaryCase(artery, level, left);
  const delta = (id: LeadId) =>
    mode === 1 ? (st[id] ?? 0) * tissue.stExample : 0;
  const label = (id: LeadId) => {
    const x = delta(id);
    return x
      ? (x > 0 ? '+' : '') + x.toFixed(1).replace('.', ',') + ' mm'
      : '0 mm';
  };
  const rhythm = mode >= 2;
  const trace = (id: LeadId, large = false) => (
    <Strip
      key={id}
      lead={id}
      offset={delta(id)}
      mode={mode}
      view={mode ? view : 0}
      large={large}
    />
  );
  return (
    <section className="motion-study">
      <nav>
        {modes.map((name, i) => (
          <button
            key={name}
            aria-pressed={mode === i}
            onClick={() => {
              setMode(i);
              configure();
              pick(i >= 2 ? 'II' : arteries[artery].lead);
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="cs-layout">
        {!rhythm && (
          <div className="cs-left">
            <nav>
              {(Object.keys(arteries) as Artery[]).map((id) => (
                <button
                  key={id}
                  aria-pressed={artery === id}
                  onClick={() => {
                    setArtery(id);
                    configure();
                    pick(arteries[id].lead);
                  }}
                >
                  {id}
                </button>
              ))}
              <select
                aria-label="Dominância"
                value={+left}
                onChange={(e) => {
                  dominance(e.target.value === '1');
                  configure();
                }}
              >
                <option value="0">Dominância direita</option>
                <option value="1">Dominância esquerda</option>
              </select>
            </nav>
            <h3>{arteries[artery].name}</h3>
            {mode === 1 && (
              <nav>
                {levels.map((n, i) => (
                  <button
                    key={n}
                    aria-pressed={level === i}
                    onClick={() => {
                      setLevel(i);
                      configure();
                    }}
                  >
                    {n}
                  </button>
                ))}
              </nav>
            )}
            <MotionScene
              scene="heart"
              onReady={setReady}
              tissueColor={stage !== 'normal' ? color : undefined}
              artery={artery}
              level={level}
              stage={mode === 1 ? stage : undefined}
              collaterals={collaterals}
              paused={paused}
              left={left}
            />
            {mode === 1 && (
              <div className="cs-time">
                <div>
                  <strong>
                    {tissue.reopened ? 'Reabertura após' : 'Tempo simulado'} ·{' '}
                    {Math.floor((view ? minutes : 0) / 60)} h{' '}
                    {Math.floor((view ? minutes : 0) % 60)} min
                  </strong>
                  <select
                    aria-label="Velocidade do tempo simulado"
                    disabled={!tissue.blocked}
                    value={speed}
                    onChange={(e) => rate(+e.target.value)}
                  >
                    {[1, 3, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} min/s
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  aria-label="Minutos de oclusão simulada"
                  type="range"
                  min="0"
                  max="240"
                  step="1"
                  value={view ? Math.floor(minutes) : 0}
                  disabled={!tissue.blocked}
                  onChange={(e) => {
                    seek(+e.target.value);
                    pause(true);
                  }}
                />
                <div>
                  <span>Início</span>
                  <span>1 h</span>
                  <span>2 h</span>
                  <span>3 h</span>
                  <span>4 h</span>
                </div>
                {minutes === 240 && tissue.blocked && (
                  <small>
                    Fim da animação. O limite de 4 h é apenas gráfico.
                  </small>
                )}
              </div>
            )}
            <div className="cs-control">
              <button onClick={() => pause(!paused)}>
                {paused ? 'Retomar simulação' : 'Pausar simulação'}
              </button>
              {mode === 1 &&
                (view === 0 ? (
                  <button onClick={configure}>Simular oclusão</button>
                ) : tissue.blocked ? (
                  <>
                    <button
                      aria-pressed={collaterals}
                      onClick={() => toggleCollaterals(!collaterals)}
                    >
                      Colaterais {collaterals ? 'ativas' : 'inativas'}
                    </button>
                    {stage === 'early' && (
                      <button onClick={() => seek(60)}>
                        Prolongar isquemia
                      </button>
                    )}
                    <button className="cs-reopen" onClick={() => reopen(true)}>
                      Reabrir artéria
                    </button>
                  </>
                ) : null)}
              {mode === 1 && view !== 0 && (
                <button
                  onClick={() => {
                    configure();
                    toggleCollaterals(false);
                  }}
                >
                  Reiniciar oclusão
                </button>
              )}
            </div>
            <p>
              {tissue.blocked
                ? 'As partículas claras param no bloqueio amarelo. O trecho tracejado perde o fluxo direto.'
                : 'As partículas claras indicam o sentido do fluxo na artéria destacada.'}{' '}
              {mode === 0
                ? 'Vermelho indica o território aproximado.'
                : stage !== 'normal'
                  ? tissue.reopened
                    ? 'Verde indica o território reperfundido.'
                    : 'Violeta indica o território em risco.'
                  : ''}
            </p>
            {mode === 1 && (
              <PerfusionWall
                damage={damage}
                color={color}
                stage={stage}
                collaterals={collaterals}
                paused={paused}
              />
            )}
            <button
              onClick={() => {
                setMode(mode ? 0 : 1);
                configure();
              }}
            >
              {mode ? 'Ver territórios' : 'Simular oclusão'}
            </button>
          </div>
        )}
        <div className="cs-paper" style={rhythm ? { gridColumn: '1/-1' } : {}}>
          <h3>
            {rhythm ? modes[mode] : arteries[artery].wall} · {lead}
          </h3>
          {mode !== 0 && (
            <nav>
              {[
                'Antes',
                rhythm
                  ? 'Alterado'
                  : scenario === 'rescued' || scenario === 'residual'
                    ? 'Após reabertura'
                    : 'Oclusão',
                'Comparar',
              ].map((n, i) => (
                <button
                  key={n}
                  aria-pressed={view === i}
                  onClick={() => compare(i)}
                >
                  {n}
                </button>
              ))}
            </nav>
          )}
          <p>
            {mode === 2
              ? 'Uma em cada duas ondas P conduz. Compare as ondas P sem QRS com o ritmo sinusal. O padrão 2:1 isolado não define o tipo de Mobitz.'
              : mode === 3
                ? 'Compare a frequência e a largura dos complexos QRS, que mantêm morfologia semelhante neste exemplo de TV.'
                : mode === 0
                  ? 'Selecione uma artéria para ver o território e as derivações destacadas com • neste exemplo.'
                  : tissue.reopened
                    ? 'Neste exemplo o desvio de ST diminui após a reabertura. A mudança do ST isolada não confirma recuperação do músculo.'
                    : view === 0
                      ? 'Compare o traçado de referência com a oclusão da artéria selecionada.'
                      : note}
          </p>
          <strong>
            {view === 2 && mode === 1 ? 'Referência tracejada · ' : ''}
            {view === 1 && mode !== 0
              ? mode === 1
                ? tissue.title
                : modes[mode]
              : 'Sinusal 75 bpm'}{' '}
            {mode === 1 && view !== 0
              ? ' · ΔST em J ' + label(lead)
              : mode === 3 && view === 1
                ? ' · 165 bpm'
                : ''}
          </strong>
          {rhythm && view === 2 ? (
            <>
              <div className="cs-main">
                <Strip lead={lead} offset={0} mode={0} view={0} />
              </div>
              <strong>
                {modes[mode]}
                {mode === 3 ? ' · 165 bpm' : ''}
              </strong>
              <div className="cs-main">
                <Strip lead={lead} offset={0} mode={mode} view={1} large />
              </div>
            </>
          ) : (
            <div className="cs-main">{trace(lead, true)}</div>
          )}
          <p>
            3 segundos · 25 mm/s · 10 mm/mV · toque para ampliar uma derivação
          </p>
          <div className="cs-grid">
            {(extras ? leads : leads.slice(0, 12)).map((id) => (
              <button
                key={id}
                aria-pressed={lead === id}
                onClick={() => pick(id)}
              >
                <b>
                  {id}{' '}
                  {mode === 1 && view !== 0
                    ? label(id)
                    : mode === 0 && Math.abs(st[id] ?? 0) >= 0.5
                      ? '•'
                      : ''}
                </b>
                {trace(id)}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              if (extras && leads.indexOf(lead) > 11) pick('II');
              more(!extras);
            }}
          >
            {extras ? 'Somente 12 derivações' : '+ Direitas e posteriores'}
          </button>
        </div>
      </div>
      <p>
        <a
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5966026/"
          target="_blank"
          rel="noreferrer"
        >
          Fluxo coronariano
        </a>{' '}
        ·{' '}
        <a
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7560937/"
          target="_blank"
          rel="noreferrer"
        >
          Isquemia
        </a>{' '}
        ·{' '}
        <a
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3533275/"
          target="_blank"
          rel="noreferrer"
        >
          Reperfusão
        </a>
        . Traçados sintéticos. Os deslocamentos de ST são exemplos, sem previsão
        individual. Anatomia, colaterais e tempo de isquemia podem mudar o
        padrão.{' '}
        <a
          href="https://litfl.com/inferior-stemi-ecg-library/"
          target="_blank"
          rel="noreferrer"
        >
          Parede inferior
        </a>{' '}
        ·{' '}
        <a
          href="https://litfl.com/anterior-myocardial-infarction-ecg-library/"
          target="_blank"
          rel="noreferrer"
        >
          Anterior
        </a>{' '}
        ·{' '}
        <a
          href="https://litfl.com/posterior-myocardial-infarction-ecg-library/"
          target="_blank"
          rel="noreferrer"
        >
          Posterior
        </a>
      </p>
    </section>
  );
}
