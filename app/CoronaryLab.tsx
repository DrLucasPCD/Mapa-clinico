import { useState, useMemo } from 'react';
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
function Strip({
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
export default function CoronaryLab() {
  const [mode, setMode] = useState(1),
    [artery, setArtery] = useState<Artery>('DA'),
    [level, setLevel] = useState(0),
    [left, dominance] = useState(false),
    [lead, pick] = useState<LeadId>('V3'),
    [view, compare] = useState(2),
    [extras, more] = useState(false);
  const { st, note } = coronaryCase(artery, level, left);
  const delta = (id: LeadId) => (mode === 1 ? (st[id] ?? 0) : 0);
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
              compare(2);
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
                    pick(arteries[id].lead);
                  }}
                >
                  {id}
                </button>
              ))}
              <select
                aria-label="Dominância"
                value={+left}
                onChange={(e) => dominance(e.target.value === '1')}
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
                    onClick={() => setLevel(i)}
                  >
                    {n}
                  </button>
                ))}
              </nav>
            )}
            <MotionScene
              scene="heart"
              artery={artery}
              level={level}
              blocked={mode === 1 && view !== 0}
              left={left}
            />
            <p>
              {mode === 1 && view !== 0
                ? 'Amarelo indica a oclusão. O trecho tracejado fica sem fluxo direto.'
                : 'O trajeto dourado mostra a artéria selecionada.'}{' '}
              A região em vermelho é uma aproximação didática.
            </p>
            <button
              onClick={() => {
                setMode(mode ? 0 : 1);
                compare(2);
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
              {['Antes', rhythm ? 'Alterado' : 'Oclusão', 'Comparar'].map(
                (n, i) => (
                  <button
                    key={n}
                    aria-pressed={view === i}
                    onClick={() => compare(i)}
                  >
                    {n}
                  </button>
                ),
              )}
            </nav>
          )}
          <p>
            {mode === 2
              ? 'Uma em cada duas ondas P conduz. Compare as ondas P sem QRS com o ritmo sinusal. O padrão 2:1 isolado não define o tipo de Mobitz.'
              : mode === 3
                ? 'Compare a frequência e a largura dos complexos QRS, que mantêm morfologia semelhante neste exemplo de TV.'
                : mode === 0
                  ? 'Selecione uma artéria para ver o território e as derivações destacadas com • neste exemplo.'
                  : note}
          </p>
          <strong>
            {view === 2 && mode === 1 ? 'Referência tracejada · ' : ''}
            {view === 1 && mode !== 0 ? modes[mode] : 'Sinusal 75 bpm'}{' '}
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
        Traçados sintéticos. Os deslocamentos de ST são exemplos, sem previsão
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
