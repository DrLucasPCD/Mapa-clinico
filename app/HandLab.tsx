import HandCortex from './HandCortex';
import { handAssociation, type Side } from './hand-association';
import {facialContacts} from './face-contact';
import {motorSignal, visualContacts, type MotorSignal, type TouchSignal} from './hand-sensorimotor';
import { gestureDelta } from './hand-motion';
import { useEffect, useLayoutEffect, useState, useRef, lazy, Suspense } from 'react';
const HandAtlas = lazy(() => import('./HandAtlas'));
import {
  Camera,
  Hand,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Scan,
  Activity,
  ChevronsUp,
  Maximize,
  Settings2,
} from 'lucide-react';
import HandView, { type Frame } from './HandView';
import {
  names,
  stabilizeWorld,
  alignHandProjection,
  mirrorHandCamera,
  preset,
  joints,
  limits,
  filteredPose,
  excursion,
  readHand,
  type Pose,
} from './hand-motion';
import './hand.css';
type Mode = 'demo' | 'camera' | 'manual';
const colors = ['#49e6cd', '#ffbb65', '#af9bff'];
function Trace({
  rows,
  max,
  inks = colors,
}: {
  rows: number[][];
  max: number;
  inks?: string[];
}) {
  return (
    <svg viewBox="0 0 210 64" preserveAspectRatio="none" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <path
          key={n}
          d={'M0 ' + n * 16 + ' h210 M' + n * 52 + ' 0v64'}
          stroke="#264454"
          strokeWidth=".75"
        />
      ))}
      {inks.map(
        (c, i) =>
          rows[0]?.[i] != null && (
            <polyline
              key={i}
              fill="none"
              strokeWidth="1.9"
              stroke={c}
              points={rows
                .map((r, k) =>
                  [210 - (100 - k) * 2.1, 61 - (r[i] / max) * 58].join(','),
                )
                .join(' ')}
            />
          ),
      )}
    </svg>
  );
}
const GuidedMotion = lazy(() => import('./GuidedMotion'));
export default function HandLab({guided, setGuided}: {guided:boolean; setGuided:(value:boolean)=>void}) {
  const shell=useRef<HTMLDialogElement>(null);
  const [focus,setFocus]=useState(true);
  const [settings,setSettings]=useState(false);
  useLayoutEffect(()=>{
    const el=shell.current;
    if(!el)return;
    if(el.open)el.close();
    if(focus)el.showModal();
    else el.show();
  },[focus, guided]);
  const [mode, modeTo] = useState<Mode>(guided ? 'manual' : 'demo');
  const [atlas, setAtlas] = useState(false);
  const [digit, select] = useState(1);
  const [isolated, isolate] = useState(false);
  const [skin, tint] = useState(1);
  const [labels, toggleLabels] = useState(true);
  const [hidden, hide] = useState<string[]>([]);
  const [translate, setTranslate] = useState(true);
  const [cameraMirror, setCameraMirror] = useState(() => mirrorHandCamera());
  const [mirrorChoice, setMirrorChoice] = useState<boolean>();
  const mirrored = mirrorChoice ?? cameraMirror;
  const [follow, track] = useState(true);
  const [view, reset] = useState(0);
  const [frame, set] = useState<Frame>({ data: preset(0.18) });
  const [history, record] = useState<Pose[]>([]);
  const [status, note] = useState('');
  const [fps, speed] = useState(0);
  const [liveMotor,setLiveMotor]=useState<MotorSignal[]>([]);
  const [studyMotor,setStudyMotor]=useState<MotorSignal>();
  const [touches,setTouches]=useState<TouchSignal[]>([]);
  const [objectTouch,setObjectTouch]=useState<TouchSignal>();
  const studyAt=useRef(0);
  const previousStudy=useRef<MotorSignal|undefined>(undefined);
  const objectTimer=useRef<number|undefined>(undefined);
  const [liveHands, setLiveHands] = useState<Frame[]>([]);
  const [focusSide,setFocusSide]=useState<Side>(1);
  const focusRef=useRef<Side>(1);
  const preview = useRef<HTMLVideoElement>(null);
  const cursor = useRef(0);
  const sample = useRef(0);
  const [manualRight, switchSide] = useState(true);
  const [moves, setMoves] = useState<string[]>([]);
  const last = useRef<Frame>(frame);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => {
    window.clearTimeout(timer.current);
    window.clearTimeout(objectTimer.current);
  }, []);
  function confirmObject(side:Side,digit:number){
    setObjectTouch({side,digits:[digit],palm:false,kind:'object'});
    window.clearTimeout(objectTimer.current);
    objectTimer.current=window.setTimeout(()=>setObjectTouch(undefined),1400);
  }
  const display = (f: Frame) => {
    const now = performance.now();
    const before = last.current;
    if (!f.world) {
      const ms=studyAt.current?now-studyAt.current:55;
      studyAt.current=now;
      const signal=motorSignal(1,f,before,ms,previousStudy.current);
      previousStudy.current=signal;
      setStudyMotor(signal);
    }
    if (f.anatomicalHand !== before.anatomicalHand) {
      last.current=f;
      if(f.world){setMoves([]);record([]);window.clearTimeout(timer.current);}
    }
    else if (!f.world || now - sample.current >= 75) {
      const delta = gestureDelta(before.data, f.data, f.world ? 5 : 0.4);
      if (delta.some(Boolean)) {
        setMoves(delta);
        window.clearTimeout(timer.current);
        // Leave manual changes visible for study until the next gesture or mode.
        if (f.world || mode === 'demo')
          timer.current = window.setTimeout(
            () => setMoves([]),
            f.world ? 700 : 1000,
          );
      }
      last.current = f;
    }
    set(f);
    if (performance.now() - sample.current >= 75) {
      sample.current = performance.now();
      record((a) => [...a.slice(-100), f.data]);
    }
  };
  function change(m: Mode) {
    if (mode !== m) {
      setMoves([]);
      setStudyMotor(undefined);
      previousStudy.current=undefined;
      studyAt.current=0;
      if (mode === 'camera') {
        switchSide(frame.anatomicalHand !== -1);
        set((f) => ({ data: f.data }));
      }
      if (m !== 'manual') record([]);
      note('');
      setLiveHands([]);
      setLiveMotor([]);
      setTouches([]);
      setObjectTouch(undefined);
      speed(0);
      modeTo(m);
    }
    if (m === 'camera') {
      track(true);
      isolate(false);
    }
  }
  useEffect(()=>{
    if(mode!=='manual'||!studyMotor?.level)return;
    const timeout=setTimeout(()=>{setStudyMotor(undefined);previousStudy.current=undefined},440);
    return ()=>clearTimeout(timeout);
  },[mode,studyMotor]);
  useEffect(() => {
    if (mode === 'demo') {
      const id = window.setInterval(() => {
        if (document.hidden) return;
        const t = (cursor.current += 0.051);
        display({
          data: names.map(
            (_, i) => preset((1 - Math.cos(t + 0.17 * i)) * 0.45)[i],
          ),
        });
      }, 40);
      return () => clearInterval(id);
    }
    if (mode !== 'camera') return;
    let stopped = false,
      stream: MediaStream | undefined,
      model:
        | Awaited<ReturnType<typeof import('./hand-tracker').tracker>>
        | undefined;
    const associate=handAssociation(p=>!!readHand(p));
    const contact=visualContacts();
    const faceContact=facialContacts();
    let faceModel:Awaited<ReturnType<typeof import('./hand-tracker').faceTracker>>|undefined;
    let lastFace:NonNullable<ReturnType<NonNullable<typeof faceModel>['detectForVideo']>['faceLandmarks']>[number]|undefined;
    let faceAt=-Infinity;
    const tracks=new Map<Side,{at:number;motor:MotorSignal;world:NonNullable<Frame['world']>;frame:Frame}>();
    let id=0,then=0,frames=0,start=performance.now(),vtime=-1, frameAt=0, stale=false;
    const video = preview.current!;
    function close() {
      stopped = true;
      cancelAnimationFrame(id);
      stream?.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
      model?.close();
      model = undefined;
      faceModel?.close();
      faceModel=undefined;
      lastFace=undefined;
    }
    function stop(message: string) {
      if (stopped) return;
      close();
      set((f) => ({ data: f.data }));
      note(message);
      setMoves([]);
      modeTo('manual');
      setLiveHands([]);
      setLiveMotor([]);
      setTouches([]);
      setObjectTouch(undefined);
    }
    const onVisibility = () => {
      if (document.hidden) stop('Câmera desligada ao sair da página.');
    };
    document.addEventListener('visibilitychange', onVisibility);
    function loop(t: number) {
      if (stopped) return;
      if(frameAt&&t-frameAt>480&&!stale){stale=true;setLiveHands([]);setMoves([]);setLiveMotor([]);setTouches([]);setObjectTouch(undefined);note('Imagem da câmera pausada');}
      if (
        t - then >= 55 &&
        video.readyState >= 2 &&
        video.currentTime !== vtime
      ) {
        then = t;
        vtime = video.currentTime;
        const priorFrameAt=frameAt;
        stale=false;frameAt=t;
        try {
          const result = model!.detectForVideo(video, t);
          const observations=associate(result,t);
          const aspect=video.videoWidth/video.videoHeight||1;
          for (const observation of observations) {
            const {side, image}=observation;
            const saved=tracks.get(side);
            const prior=saved&&t-saved.at<200?saved:undefined;
            const world=stabilizeWorld(observation.world,prior?.world);
            const pose=readHand(world);
            if(!pose)continue;
            const render=alignHandProjection(world,image,video.videoWidth/video.videoHeight);
            const frame:Frame={world:stabilizeWorld(render,prior?.frame.world),image,data:filteredPose(pose,prior?.frame.data),anatomicalHand:side};
            const motorPrior=prior?.at===priorFrameAt?prior:undefined;
            const motor=motorSignal(side,frame,motorPrior?.frame,motorPrior?t-motorPrior.at:55,motorPrior?.motor,aspect);
            tracks.set(side,{at:t,motor,world,frame});
          }
          const hands=observations.flatMap(o=>{const track=tracks.get(o.side);return track?.at===t?[track.frame]:[]});
          setLiveHands(hands);
          setLiveMotor(observations.flatMap(o=>{const track=tracks.get(o.side);return track?.at===t?[track.motor]:[]}));
          if(faceModel&&observations.length&&t-faceAt>=115){
            faceAt=t;
            try{lastFace=faceModel.detectForVideo(video,t).faceLandmarks[0];}
            catch{lastFace=undefined;}
          }
          if(!observations.length)lastFace=undefined;
          setTouches([...contact(observations,t,aspect),...faceContact(observations,t-faceAt<210?lastFace:undefined,t,aspect)]);
          setObjectTouch(old=>old&&!observations.some(o=>o.side===old.side)?undefined:old);
          const active=hands.find(hand=>hand.anatomicalHand===focusRef.current)??hands[0];
          if(active){
            frames++;
            display(active);
            note(hands.length===2?'Duas mãos · rastreando':active.anatomicalHand===1?'Direita · rastreando':'Esquerda · rastreando');
          }else{
            note('Mostre as mãos inteiras e separadas · leitura pausada');
            setMoves([]);
          }
          for(const [side,track] of tracks)if(t-track.at>=480)tracks.delete(side);
          if (t - start > 950) {
            speed(Math.round((1000 * frames) / (t - start)));
            frames = 0;
            start = t;
          }
        } catch {
          stop('Rastreamento interrompido. Tente ligar a câmera novamente.');
          return;
        }
      }
      id = requestAnimationFrame(loop);
    }
    async function open() {
      if (!navigator.mediaDevices?.getUserMedia) {
        stop('Câmera indisponível. Abra em HTTPS ou use o controle manual.');
        return;
      }
      note('Aguardando permissão…');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user',
          },
        });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const videoTrack = stream.getVideoTracks()[0];
        setCameraMirror(mirrorHandCamera(videoTrack.getSettings?.().facingMode));
        videoTrack.onended = () =>
          stop('A câmera foi desconectada.');
        video.srcObject = stream;
        await video.play();
        if (stopped) return;
        note('Carregando rastreamento local…');
        const mod = await import('./hand-tracker');
        if (stopped) return;
        model = await mod.tracker();
        if (stopped) {
          model.close();
          return;
        }
        id = requestAnimationFrame(loop);
        // Do not delay hands or turn them off if face initialization fails.
        if(mod.faceTracker)void mod.faceTracker().then(f=>{
          if(stopped)f.close();else faceModel=f;
        }).catch(()=>{});
      } catch (e) {
        stop(
          e instanceof DOMException && e.name === 'NotAllowedError'
            ? 'Acesso negado. Libere a câmera no navegador ou use o modo manual.'
            : 'Não foi possível iniciar a câmera ou carregar o rastreamento. Use o modo manual.',
        );
      }
    }
    void open();
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      close();
    };
  }, [mode]);
  const a = frame.data[digit].angles,
    mm = excursion(digit, a);
  const samples = history.map((p) => p[digit].angles);
  const camera = mode === 'camera',
    live = camera && liveHands.length>0,
    paused = camera && !liveHands.length;
  const activeHand=liveHands.find(hand=>hand.anatomicalHand===focusSide)??liveHands[0];
  const title = names[digit],
    thumb = digit === 0;
  function manual(j: number, v: number) {
    if (mode !== 'manual') change('manual');
    display({
      data: frame.data.map((p, i) =>
        i === digit
          ? { ...p, angles: a.map((value, k) => (k === j ? v : value)) }
          : p,
      ),
    });
  }
  if (guided) return <Suspense fallback={<p>Preparando movimentos…</p>}>
    <GuidedMotion initial="elbow" onBack={() => setGuided(false)} />
  </Suspense>;
  return (
    <dialog ref={shell} className={'hand-lab hand-workspace'+(focus?' hand-focus':'')} aria-labelledby="hand-workspace-title" onCancel={e=>{e.preventDefault();if(settings)setSettings(false);else setFocus(false);}}>
      <div className="hand-head">
        <div>
          <h2 id="hand-workspace-title">
            <Hand size={23} />
            Mão ao vivo
          </h2>

        </div>
        <div className="hand-display-buttons">
          <button id="hand-settings-trigger" aria-expanded={settings} aria-controls="hand-extra" onClick={()=>setSettings(v=>!v)}><Settings2 size={16}/> Ajustes</button>
          <button onClick={()=>setFocus(v=>!v)}>{focus?<ChevronsUp size={16}/>:<Maximize size={16}/>} {focus?'Menu principal':'Tela inteira'}</button>
        </div>
        <div className="hand-tools hand-mode-buttons">
          <button onClick={() => {change('manual');setSettings(false);setGuided(true);}}>Animações guiadas</button>
          <button
            aria-pressed={camera}
            onClick={() => change(camera ? 'manual' : 'camera')}
          >
            <Camera size={16} />
            {camera ? 'Desligar câmera' : 'Usar câmera'}
          </button>
          <button
            aria-pressed={mode === 'demo'}
            onClick={() => change(mode === 'demo' ? 'manual' : 'demo')}
          >
            {mode === 'demo' ? <Pause size={15} /> : <Play size={15} />}{' '}
            Demonstração
          </button>
          <button
            aria-pressed={mode === 'manual'}
            onClick={() => {change('manual');setSettings(true);}}
          >
            <SlidersHorizontal size={15} />
            Manual
          </button>
        </div>
      </div>
      <div className="hand-tabs">
        {names.map((name, i) => (
          <button
            key={name}
            aria-pressed={digit === i}
            onClick={() => select(i)}
          >
            {name}
            <small>
              {paused
                ? '—'
                : frame.data[i].angles
                    .map((x) => Math.round(x) + '°')
                    .join(' · ')}
            </small>
          </button>
        ))}
      </div>
      <div className="hand-scene" data-camera={camera}>
        <section className="hand-scene-model" aria-label="Mãos virtuais">
          <h3>Mãos virtuais</h3>
          {atlas ? (
            <Suspense fallback={<p>Carregando atlas da mão…</p>}>
              <HandAtlas
                digit={digit}
                isolated={isolated}
                right={
                  camera && frame.anatomicalHand
                    ? frame.anatomicalHand === 1
                    : manualRight
                }
              />
            </Suspense>
          ) : (
            <>
              <HandView
                {...{
                  digit,
                  isolated,
                  labels,
                  hidden,
                  view,
                  select,
                  moves,
                  skin,
                }}
                frame={
                  camera
                    ? frame
                    : { ...frame, anatomicalHand: manualRight ? 1 : -1 }
                }
                liveHands={camera?liveHands:undefined}
                follow={camera && follow}
                mirrored={mirrored}
                translate={translate}
              />
            </>
          )}
        </section>
          <HandCortex
            right={camera ? (activeHand?.anatomicalHand??frame.anatomicalHand) === 1 : manualRight}
            manual={!camera}
            paused={paused}
            moves={moves}
            motor={camera?liveMotor:studyMotor?[{...studyMotor,side:manualRight?1:-1}]:[]}
            touches={[...touches,...(objectTouch?[objectTouch]:[])]}
            digit={digit}
            confirmObject={confirmObject}
            select={select}
            swap={() => switchSide((v) => !v)}
          />

        <section className="hand-camera-card" aria-label="Prévia da câmera" hidden={!camera}>
          <h3>Câmera ao vivo</h3>
          <div
            className={
              'hand-preview' + (mirrored ? ' hand-preview-mirror' : '')
            }
            hidden={!camera}
          >
            <video
              autoPlay
              muted
              playsInline
              ref={preview}
              aria-label={
                mirrored ? 'Câmera espelhada' : 'Câmera sem espelhamento'
              }
            />
            {live && (
              <svg viewBox="0 0 1 1" preserveAspectRatio="none">
                {liveHands.flatMap(hand=>hand.image?.map(({ x, y }, i) => (
                  <circle
                    key={hand.anatomicalHand+':'+i}
                    cx={x}
                    cy={y}
                    r=".012"
                    fill={
                      i > digit * 4 && i <= digit * 4 + 4
                        && hand===activeHand ? '#ffbd64'
                        : hand.anatomicalHand===1?'#43fbe4':'#b4a4ff'
                    }
                  />
                ))??[])}
              </svg>
            )}
          </div>
          {status && <output aria-live="polite">{status}</output>}
          <button aria-pressed={mirrored} onClick={() => setMirrorChoice(!mirrored)}>
            {mirrored ? 'Espelho ligado' : 'Espelho desligado'}
          </button>
        </section>
      </div>
      {!camera&&status&&<output className="hand-status" aria-live="polite">{status}</output>}
      <section className="hand-summary" aria-label="Detalhes do dedo selecionado">
        <div>
          <h3>Ângulos · {title}</h3>
          {liveHands.length===2&&<div className="hand-tools hand-study-side" aria-label="Mão em estudo">
            {([1,-1] as const).map(side=><button key={side} aria-pressed={activeHand?.anatomicalHand===side} onClick={()=>{
              focusRef.current=side;setFocusSide(side);setMoves([]);record([]);const hand=liveHands.find(f=>f.anatomicalHand===side);if(hand){last.current=hand;set(hand)}
            }}>{side===1?'Direita':'Esquerda'}</button>)}
          </div>}

          <div className="hand-values">
            {a.map((value,j)=><span key={j}>{joints(digit)[j]} <b>{paused?'—':Math.round(value)+'°'}</b></span>)}
          </div>
        </div>
        <div>
          <h3>Tendões <small>· excursão estimada</small></h3>
          <div className="hand-values">
            {mm.map((value,j)=><span key={j}>{thumb?'Flexor longo':j?'Superficial':'Profundo'} <b>{paused?'—':value.toFixed(1).replace('.',',')+' mm'}</b></span>)}
          </div>
        </div>
      </section>
      <aside hidden={!settings} id="hand-extra" className="hand-extra" aria-label="Ajustes, gráficos e referências">
        <div className="hand-extra-head"><h3>Ajustes e gráficos</h3><button onClick={()=>{setSettings(false);document.getElementById('hand-settings-trigger')?.focus()}}>Fechar ajustes</button></div>
        <section className="hand-extra-controls">
          <h4>Câmera e modelo</h4>
          {camera ? (
            <div className="hand-tools">
              <button aria-pressed={follow} onClick={() => track(!follow)}>
                <Scan size={15} />{' '}
                {follow ? 'Seguindo a câmera' : 'Vista livre'}
              </button>

              <button
                aria-pressed={translate}
                disabled={!follow}
                onClick={() => setTranslate((v) => !v)}
              >
                Seguir o punho
              </button>
            </div>
          ) : (
            <div className="hand-tools">
              {['Abrir', 'Fechar'].map((v, i) => (
                <button
                  key={v}
                  onClick={() => {
                    change('manual');
                    display({ data: preset(i) });
                  }}
                >
                  {v} mão
                </button>
              ))}
            </div>
          )}
          <div
            className="hand-tools hand-skin-presets"
            aria-label="Modelo da mão"
          >
            <button aria-pressed={!atlas} onClick={() => setAtlas(false)}>
              Mão animada
            </button>
            <button aria-pressed={atlas} onClick={() => setAtlas(true)}>
              Atlas anatômico
            </button>
          </div>
          <div className="hand-tools">
            <button aria-pressed={!isolated} onClick={() => isolate(false)}>
              Mão inteira
            </button>
            <button
              aria-pressed={isolated}
              onClick={() => {
                isolate(true);
                if (!atlas) {
                  tint(0.18);
                  track(false);
                }
              }}
            >
              Isolar dedo
            </button>
            <button aria-pressed={labels} onClick={() => toggleLabels(!labels)}>
              Legendas
            </button>
            <button
              aria-label="Restaurar vista"
              onClick={() => {
                tint(0.19);
                reset((n) => n + 1);
                isolate(false);
                hide([]);
                track(true);
                toggleLabels(true);
              }}
            >
              <RotateCcw size={15} />
            </button>
          </div>
          {!atlas&&<>
              <div
                className="hand-tools hand-skin-presets"
                aria-label="Vista da mão"
              >
                <button
                  aria-pressed={skin === 1}
                  onClick={() => {
                    tint(1);
                    hide((old) => old.filter((p) => p !== 'Pele'));
                  }}
                >
                  Superfície
                </button>
                <button
                  aria-pressed={skin <= 0.24}
                  onClick={() => {
                    tint(0.18);
                    hide((old) => old.filter((p) => p !== 'Pele'));
                  }}
                >
                  Ver por dentro
                </button>
              </div>
              {!hidden.includes('Pele') && (
                <label className="skin-opacity">
                  Pele{' '}
                  <input
                    type="range"
                    min="0.04"
                    max="1"
                    step=".01"
                    value={skin}
                    onChange={(e) => tint(e.target.valueAsNumber)}
                  />
                  {Math.round(skin * 100)}%
                </label>
              )}
              <div className="hand-tools">
                {[
                  'Pele',
                  'Osso',
                  'Tendão',
                  'Polia',
                  'Vaso',
                  'Nervo',
                  'Músculo',
                ].map((name) => (
                  <button
                    key={name}
                    aria-pressed={!hidden.includes(name)}
                    onClick={() =>
                      hide((h) =>
                        h.includes(name)
                          ? h.filter((x) => x !== name)
                          : [...h, name],
                      )
                    }
                  >
                    {name}
                  </button>
                ))}
              </div>
          </>}
              <p>
                {camera && follow
                  ? mirrored
                    ? 'Perspectiva da câmera · imagem espelhada'
                    : 'Perspectiva da câmera · imagem sem espelho'
                  : 'Arraste para girar · role para ampliar · toque para identificar'}
              </p>
        </section>
        <section className="hand-read"><h4>Articulações · {title}{live?' · '+fps+' fps':''}</h4>
          <p>
            {thumb
              ? 'Metacarpofalângica e interfalângica'
              : 'Metacarpofalângica e interfalângicas proximal e distal'}
          </p>
          {a.map((value, j) => (
            <label key={j} style={{ color: colors[j] }}>
              {joints(digit)[j]}
              <strong>{paused ? '—' : Math.round(value) + '°'}</strong>
              <input
                aria-label={joints(digit)[j] + ' do ' + title.toLowerCase()}
                type="range"
                min="0"
                max={limits(digit)[j]}
                value={Math.round(value)}
                disabled={camera}
                style={{ accentColor: colors[j] }}
                onChange={(e) => manual(j, e.target.valueAsNumber)}
              />
            </label>
          ))}
          <Trace rows={samples} max={110} />
          {!thumb && (
            <p>
              IFD / IFP{' '}
              <strong>
                {paused || a[1] < 5
                  ? '—'
                  : (a[2] / a[1]).toFixed(2).replace('.', ',')}
              </strong>
            </p>
          )}

        </section>
        <section className="hand-tendons">
          <h3>
            <Activity size={18} />
            Tendões
          </h3>
          <p>
            {atlas
              ? 'Estimativa da mão animada (não do Atlas)'
              : 'Excursão estimada a partir da extensão'}
          </p>
          {mm.map((value, j) => (
            <div key={j} className="hand-metric">
              <p>
                {thumb
                  ? 'Flexor longo do polegar'
                  : j
                    ? 'Flexor superficial'
                    : 'Flexor profundo'}
              </p>
              <b>
                {paused ? '—' : value.toFixed(1).replace('.', ',')}{' '}
                <small>mm</small>
              </b>
              <Trace
                rows={samples.map((row) => [excursion(digit, row)[j]])}
                inks={[j ? '#70bdfd' : '#fc8b73']}
                max={thumb ? 40 : j ? 48 : 65}
              />
            </div>
          ))}
          <h4>Experimente</h4>
          <p>
            {thumb
              ? 'Flexione a interfalângica. Veja o flexor longo chegar à falange distal. O cálculo exclui a articulação da base do polegar.'
              : 'Mova apenas a IFD no modo manual. O flexor profundo chega à falange distal. O superficial se insere na falange média, por isso seu gráfico não muda.'}
          </p>
        </section>
      <footer>
        Simulação educacional. Os ângulos são aproximados e podem falhar com
        dedos encobertos. O deslizamento é calculado pela soma dos ângulos em
        radianos multiplicados pelos braços de momento médios. A câmera processa
        até duas mãos localmente, sem gravar ou enviar imagens. A leitura de
        ângulos e tendões acompanha a mão em estudo; o cérebro representa as duas.{' '}
        <a
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3124620/"
          target="_blank"
          rel="noreferrer"
        >
          Modelo biomecânico
        </a>{' '}
        ·{' '}
        <a
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11558498/"
          target="_blank"
          rel="noreferrer"
        >
          Anatomia
        </a>
      </footer>
      </aside>
    </dialog>
  );
}
