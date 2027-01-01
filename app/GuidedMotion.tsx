import { useEffect, useState } from 'react';
import { lessons, effort, type Lesson } from './movement-guide';
import MotionScene from './MotionScene';
import './motion-study.css';
export default function GuidedMotion({
  initial,
  onBack,
}: {
  initial: 'ankle' | 'elbow';
  onBack: () => void;
}) {
  const [scene, select] = useState<Lesson>(initial),
    [t, set] = useState(0),
    [run, play] = useState(true),
    [speed, rate] = useState(1),
    [labels, show] = useState(true);
  const l = lessons[scene],
    phase = (1 - Math.cos(t * 2 * Math.PI)) / 2;
  useEffect(() => {
    if (!run) return;
    const id = setInterval(() => {
      if (!document.hidden) set((x) => (x + speed / 200) % 1);
    }, 40);
    return () => clearInterval(id);
  }, [run, speed]);
  return (
    <section className="motion-study">
      <nav>
        <button onClick={onBack}>
          ← {initial === 'ankle' ? 'Perna ao vivo' : 'Mão ao vivo'}
        </button>
        {(Object.keys(lessons) as Lesson[]).map((k) => (
          <button
            key={k}
            onClick={() => {
              select(k);
              set(0);
            }}
            aria-pressed={k === scene}
          >
            {lessons[k].name}
          </button>
        ))}
      </nav>
      <div className="ms-layout">
        <div className="cs-left">
          <h3>
            {l.action} · {Math.round(l.range * phase)}
            {scene === 'tongue' ? ' mm' : '°'} {t > 0.5 ? '· retorno' : ''}
          </h3>
          <MotionScene scene={scene} phase={phase} labels={labels} />
          <nav>
            <button onClick={() => play(!run)}>
              {run ? 'Pausar' : 'Reproduzir'}
            </button>
            <input
              type="range"
              aria-label="Ciclo do movimento"
              min={0}
              max={1}
              step={0.005}
              value={t}
              onChange={(e) => {
                play(false);
                set(+e.target.value);
              }}
            />
            <select
              aria-label="Velocidade"
              value={speed}
              onChange={(e) => rate(+e.target.value)}
            >
              {[0.25, 0.5, 1, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            <button aria-pressed={labels} onClick={() => show(!labels)}>
              Legendas
            </button>
          </nav>
        </div>
        <div className="cs-paper">
          <h3>Explore o movimento</h3>
          {l.steps.map((s, i) => (
            <button
              className="ms-step"
              key={s}
              aria-pressed={(t < 0.1 ? 0 : t <= 0.5 ? 1 : 2) === i}
              onClick={() => {
                play(false);
                set([0, 0.32, 0.74][i]);
              }}
            >
              {i + 1} · {s}
            </button>
          ))}
          <h3>Esforço muscular ilustrativo</h3>
          {l.muscles
            .split(' ')
            .slice(0, scene === 'elbow' || scene === 'ankle' ? 3 : 2)
            .map((id, i) => (
              <div className="ms-effort" key={id}>
                <span>
                  {l.labels[(l.fixed + ' ' + l.moving).split(' ').length + i]} ·{' '}
                  {Math.round(effort(scene, i, t) * 100)}%
                </span>
                <svg viewBox="0 0 240 38">
                  <polyline
                    points={Array.from({ length: 101 }, (_, k) =>
                      [k * 2.4, 35 - 31 * effort(scene, i, k / 100)].join(','),
                    ).join(' ')}
                    fill="none"
                    stroke={['#d54c76', '#7047bf', '#008584'][i]}
                    strokeWidth={2}
                  />
                  <path d={'M' + t * 240 + ' 0v38'} stroke="#69899a" />
                  <circle
                    cx={t * 240}
                    cy={35 - 31 * effort(scene, i, t)}
                    r="3"
                    fill="#003948"
                  />
                </svg>
              </div>
            ))}
          <p>
            Curvas relativas programadas para ensino. Não representam
            eletromiografia, força nem medidas individuais. Os movimentos são
            aproximados.
          </p>
        </div>
      </div>
    </section>
  );
}
