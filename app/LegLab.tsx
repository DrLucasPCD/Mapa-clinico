import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import HandBrain from './HandBrain';
import LegView from './LegView';
import {
  captions,
  estimate,
  joints,
  limits,
  neutral,
  type Joint,
  type Pose,
} from './leg-motion';
import './leg.css';
const demo = { hip: 34, knee: 65, ankle: -9 };
const guides = {
  hip: 'Observe a coxa em relação ao tronco. Inclinar o tronco também muda esta estimativa. O glúteo máximo participa da extensão do quadril.',
  knee: 'Na flexão, a perna se aproxima da coxa. O bíceps femoral participa da flexão; o quadríceps, da extensão.',
  ankle:
    'Na dorsiflexão a ponta do pé se aproxima da canela. O tibial anterior participa desse movimento. Na flexão plantar, participam o gastrocnêmio e o sóleo.',
};
const GuidedMotion = lazy(() => import('./GuidedMotion'));
export default function LegLab({guided, setGuided}: {guided:boolean; setGuided:(value:boolean)=>void}) {
  const [right, setRight] = useState(true),
    [layer, setLayer] = useState(0),
    [labels, setLabels] = useState(true),
    [focus, select] = useState<Joint>('knee');
  const [pose, setPose] = useState<Pose>(demo),
    [live, start] = useState(false),
    [visible, show] = useState(false),
    [status, note] = useState(''),
    [rear, flip] = useState(false);
  const video = useRef<HTMLVideoElement>(null),
    side = useRef(right);
  useEffect(() => {
    if (!live) return;
    let baseline: Pose | null = null,
      at = 0;
    let dead = false,
      raf = 0,
      last = -1,
      stamp = -1,
      prev: Pose | null = null,
      stable = 0;
    const el = video.current!;
    let stream: MediaStream | undefined,
      model:
        | Awaited<ReturnType<typeof import('./leg-tracker').legTracker>>
        | undefined;
    function close() {
      dead = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      model?.close();
      el.srcObject = null;
    }
    function fail() {
      if (dead) return;
      note(
        'Não foi possível iniciar. Confira a permissão da câmera, a conexão e o navegador.',
      );
      start(false);
    }
    function loop(t: number) {
      if (dead || !model) return;
      if (el.readyState >= 2 && el.currentTime !== last && t - stamp >= 65) {
        last = el.currentTime;
        stamp = t;
        try {
          const result = model.detectForVideo(el, t);
          const p = estimate(
            result.worldLandmarks[0] ?? [],
            result.landmarks[0] ?? [],
            side.current,
          );
          if (!p) {
            baseline = null;
            prev = null;
            stable = 0;
            show(false);
            note(
              'Sinal insuficiente. Mostre ombros, quadris, joelhos e pés sem cobrir o lado escolhido.',
            );
          } else {
            if (prev)
              for (const j of joints) p[j] = prev[j] * 0.57 + p[j] * 0.43;
            prev = p;
            if (++stable >= 3) {
              if (!baseline || t - at > 450) {
                if (baseline) {
                  const ref = baseline;
                  const diff = (key: Joint) => Math.abs(p[key] - ref[key]);
                  const index = joints.reduce((a, b) =>
                    diff(a) > diff(b) ? a : b,
                  );
                  if (diff(index) > 6) select(index);
                }
                baseline = p;
                at = t;
              }
              setPose(p);
              show(true);
              note('Ao vivo · estimativa visual');
            }
          }
        } catch {
          fail();
          return;
        }
      } else if (stamp >= 0 && t - stamp > 700) {
        show(false);
        stable = 0;
        baseline = null;
        prev = null;
        note('Aguardando imagem…');
      }
      raf = requestAnimationFrame(loop);
    }
    async function open() {
      show(false);
      note('Abrindo a câmera…');
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: rear ? 'environment' : 'user' },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      if (dead) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.getVideoTracks()[0].onended = fail;
      el.srcObject = stream;
      await el.play();
      if (dead) return;
      note('Preparando o rastreamento…');
      const { legTracker } = await import('./leg-tracker');
      if (dead) return;
      model = await legTracker();
      if (dead) {
        model.close();
        return;
      }
      raf = requestAnimationFrame(loop);
    }
    function hide() {
      if (document.hidden) {
        start(false);
        note('Câmera interrompida ao sair da página.');
      }
    }
    document.addEventListener('visibilitychange', hide);
    void open().catch(fail);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      close();
    };
  }, [live, rear, right]);
  if (guided) return <Suspense fallback={<p>Preparando movimentos…</p>}>
    <GuidedMotion initial="ankle" onBack={() => setGuided(false)} />
  </Suspense>;
  const ready = !live || visible;
  const name = right ? 'direita' : 'esquerda';
  return (
    <section className="leg-lab">
      <header>
        <div>
          <small>LABORATÓRIO • MEMBRO INFERIOR</small>
          <h2>Perna {name}</h2>
        </div>
        <button
          className="leg-action"
          onClick={() => {
            note('');
            show(false);
            start(!live);
          }}
        >
          {live ? 'Desligar câmera' : 'Usar câmera'}
        </button>
      </header>
      <div className="leg-buttons">
        <button onClick={() => {start(false);show(false);setGuided(true);}}>Animações guiadas</button>
        {[true, false].map((r) => (
          <button
            key={String(r)}
            aria-pressed={r === right}
            onClick={() => {
              if (right !== r) {
                side.current = r;
                show(false);
                setRight(r);
              }
            }}
          >
            {r ? 'Direita' : 'Esquerda'}
          </button>
        ))}
        {live && (
          <button
            onClick={() => {
              show(false);
              flip(!rear);
            }}
          >
            Virar câmera
          </button>
        )}
      </div>
      <p>
        Escolha o lado do seu corpo, não o lado da tela. Enquadre uma pessoa
        inteira, levemente de perfil. A imagem é processada neste dispositivo,
        sem gravação.
      </p>
      <div className="leg-grid">
        <article>
          <div className="leg-buttons">
            {['Músculos', 'Articulações', 'Ossos', 'Tendões'].map((l, i) => (
              <button
                key={l}
                aria-pressed={layer === i}
                onClick={() => setLayer(i)}
              >
                {l}
              </button>
            ))}
            <button aria-pressed={labels} onClick={() => setLabels(!labels)}>
              Nomes
            </button>
          </div>
          <div className="leg-frame">
            <LegView
              {...{ right, layer, labels, focus, pose: ready ? pose : neutral }}
            />
            <video
              ref={video}
              playsInline
              muted
              hidden={!live}
              style={{ transform: rear ? 'none' : 'scaleX(-1)' }}
            />
          </div>
          <output>
            {live ? status : 'Simulação manual'}
            {!ready ? ' · modelo neutro' : ''}
          </output>
          {!live && status && <p>{status}</p>}
          <p>
            Arraste para girar. Use dois dedos para aproximar. Toque duas vezes
            para restaurar.
          </p>
        </article>
        <article>
          <small>{live ? 'ÂNGULOS ESTIMADOS' : 'SIMULE UM MOVIMENTO'}</small>
          {joints.map((j) => (
            <div key={j} className="leg-control">
              <button aria-pressed={focus === j} onClick={() => select(j)}>
                {captions[j]} <b>{ready ? Math.round(pose[j]) + '°' : '—'}</b>
              </button>
              {!live && (
                <input
                  aria-label={captions[j]}
                  type="range"
                  min={limits[j][0]}
                  max={limits[j][1]}
                  value={pose[j]}
                  onChange={(e) => {
                    select(j);
                    setPose({ ...pose, [j]: +e.target.value });
                  }}
                />
              )}
            </div>
          ))}
          {ready && (
            <strong>
              {captions[focus]} ·{' '}
              {Math.abs(pose[focus]) < 4
                ? 'posição neutra'
                : focus === 'ankle'
                  ? pose.ankle > 0
                    ? 'dorsiflexão'
                    : 'flexão plantar'
                  : pose[focus] > 0
                    ? 'flexão'
                    : 'extensão'}
            </strong>
          )}
          <p>{guides[focus]}</p>
          <small>MAPA DIDÁTICO • {captions[focus].toUpperCase()}</small>
          <h3>
            {ready
              ? 'Hemisfério ' + (right ? 'esquerdo' : 'direito')
              : 'Sem leitura'}
          </h3>
          <HandBrain right={right} moving={ready} region={1} leg />
          <div className="leg-key">
            <b>Motor • M1</b>
            <b>Sensitivo • S1</b>
          </div>
          <p>
            Na vista superior, a região próxima à linha média representa o
            membro inferior do lado oposto. As áreas se sobrepõem. A câmera não
            mede atividade cerebral nem muscular.
          </p>
        </article>
      </div>
      <details>
        <summary>Limites, fontes e créditos</summary>
        <p>
          Modelo genérico com articulações e tecidos aproximados, não uma
          reprodução individual. Estimativas no plano sagital: quadril em
          relação ao tronco, joelho a partir da extensão e pé em relação à
          perpendicular da perna. Valores positivos indicam flexão ou
          dorsiflexão. A amplitude do modelo é limitada; perspectiva, roupas e
          oclusão podem alterar ângulos e até inverter o lado previsto pelo
          detector. Não use para avaliação clínica.
        </p>
        <a href="https://pubmed.ncbi.nlm.nih.gov/17405668/">
          Sobreposição sensório-motora
        </a>{' '}
        •{' '}
        <a href="https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js">
          MediaPipe Pose
        </a>{' '}
        • Z-Anatomy / BodyParts3D (DBCLS), adaptado sob{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">
          CC BY-SA 4.0
        </a>
        .
      </details>
    </section>
  );
}
