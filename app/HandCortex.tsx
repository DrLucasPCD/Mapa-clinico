import HandBrain, {type CortexLevels} from './HandBrain';
import type {Side} from './hand-association';
import type {MotorSignal,TouchSignal} from './hand-sensorimotor';
import { useState } from 'react';
import { names } from './hand-motion';
const gestureContext: Record<string, string> = {
  Flexão:
    'Dobra as articulações do dedo. Na preensão, combine o comando dos flexores com tato e posição para dosar a força.',
  Extensão:
    'Abre as articulações do dedo. O aparelho extensor contribui para estender e liberar a preensão.',
  'Desvio lateral':
    'Desloca o dedo para o lado. Nos dedos longos, os interósseos ajudam a afastar ou aproximar os dedos.',
  'Movimento misto':
    'Parte do dedo dobra enquanto outra abre. A coordenação envolve vários músculos e articulações.',
};
const regions = [
  [
    'Região pré-motora',
    'Preparação',
    'Participa da escolha e preparação dos gestos. A câmera não distingue preparação antes do movimento, então ela não recebe um sinal ao vivo.',
    '#bcabff',
  ],
  [
    'M1',
    'Comando motor',
    'A região da mão no giro pré-central participa do controle fino dos dedos, sobretudo do lado oposto.',
    '#42e6cd',
  ],
  [
    'S1',
    'Retorno sensorial',
    'O giro pós-central recebe informações de tato e posição dos dedos que ajudam a ajustar a força da preensão.',
    '#ffb76a',
  ],
];
export default function HandCortex({
  right,
  paused,
  moves,
  motor,
  touches,
  digit,
  confirmObject,
  select,
  manual,
  swap,
}: {
  right: boolean;
  paused: boolean;
  moves: string[];
  motor:MotorSignal[];
  touches:TouchSignal[];
  digit:number;
  confirmObject:(side:Side,digit:number)=>void;
  select: (i: number) => void;
  manual: boolean;
  swap: () => void;
}) {
  const [region, choose] = useState(1);
  const levels:CortexLevels & {face:NonNullable<CortexLevels["face"]>}={motor:{left:0,right:0},sensory:{left:0,right:0},face:{left:0,right:0}};
  if(!paused){
    for(const m of motor)levels.motor[m.side===1?'left':'right']=m.level;
    for(const touch of touches){
      levels.sensory[touch.side===1?'left':'right']=1;
      if(touch.kind==='face'||touch.kind==='forehead'){
        if(touch.faceSide!==-1)levels.face.left=1;
        if(touch.faceSide!==1)levels.face.right=1;
      }
    }
  }
  const active=(['left','right'] as const).filter(side=>levels.motor[side]>.045);
  const moving=active.length>0;
  const tactile=!paused&&touches.length>0;
  const [, title, desc, color] = regions[region];
  return (
    <section className="motor-map" aria-label="Mapa sensório-motor">
      <div className="cortex-view">
        <h3>Cérebro 3D</h3>
        <HandBrain right={right} moving={moving} region={region} levels={levels} />
        <div className="cortex-key"><strong>Motor · M1</strong><strong>Toque · S1</strong></div>
      </div>
      <div className="cortex-live">
        <h3 className="cortex-side">
          {paused
            ? 'Rastreamento pausado'
            : moving
              ? active.length===2?'Movimento nas duas mãos':'Motor · hemisfério ' + (active[0]==='left'?'esquerdo':'direito')
              : tactile?'Toque · córtex sensorial':'Aguardando movimento ou toque'}
        </h3>
        {manual&&<div className="hand-tools cortex-hand-select">
          <button onClick={swap}>Mão {right ? 'direita' : 'esquerda'} ⇄</button>
        </div>}
        {!paused&&motor.filter(m=>m.level>0).map(m=>(
          <div key={m.side} className="cortex-activity">
            <span>Mão {m.side===1?'direita':'esquerda'} · {m.level<.34?'leve':m.level<.68?'moderado':'intenso'}</span>
            <div className="cortex-meter" aria-hidden="true"><i style={{width:(m.level*100)+'%'}} /></div>
            {m.digits.some(d=>d>.08)&&<ul className="cortex-digits" aria-label="Intensidade relativa por dedo">
              {m.digits.map((d,i)=>d>.08&&<li key={i}>
                {names[i]} <span>{d<.34?'leve':d<.68?'moderado':'intenso'}</span>
              </li>)}
            </ul>}
          </div>
        ))}
        {tactile&&<ul className="cortex-touch" aria-label="Toques representados">
          {touches.map(s=>(
            <li key={s.side+':'+s.kind}>
              {s.kind==='object'?'Toque em objeto informado':'Possível toque '+(s.kind==='forehead'?'na testa':s.kind==='face'?'no rosto':s.kind==='finger'?'entre dedos':'na palma')} · mão {s.side===1?'direita':'esquerda'}
              {s.digits.length?' · '+s.digits.map(i=>names[i]).join(', '):''}{s.palm?' · palma':''}
            </li>
          ))}
        </ul>}
        {!manual&&!paused&&(
          <div className="cortex-object">
            <button onClick={()=>confirmObject(right?1:-1,digit)} title="A câmera não confirma contato com objetos.">Confirmar toque em objeto · {names[digit]}</button>
          </div>
        )}
        <ul
          className="hand-motor-moves"
          aria-label="Movimentos observados"
          tabIndex={0}
        >
          {(moving&&!moves.some(Boolean)) && (
            <li>
              <span>Movimento de punho ou da outra mão.</span>
            </li>
          )}
          {moving &&
            moves.map(
              (m, i) =>
                m && (
                  <li key={i}>
                    <button onClick={() => select(i)}>
                      {names[i]} · {m}
                    </button>
                    <span className="cortex-gesture-context">{gestureContext[m]}</span>
                  </li>
                ),
            )}
        </ul>
      </div>
      <details className="cortex-more">
        <summary>Como ler o cérebro</summary>
        <div className="cortex-notes">
        <p><strong style={{color:'#42e6cd'}}>Motor (M1):</strong> quanto maior o movimento observado, mais forte a cor. <strong style={{color:'#ffb76a'}}>Sensorial (S1):</strong> acende separadamente quando há indício de toque. A mão direita corresponde principalmente ao hemisfério esquerdo, e vice-versa.</p>
        <div className="hand-tools">
          {regions.map(([name, , , ink], i) => (
            <button
              key={name}
              aria-pressed={region === i}
              style={{ color: ink }}
              onClick={() => choose(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <p>
          <strong style={{ color }}>{title}. </strong>
          {desc} Os dedos compartilham{' '}
          <a
            href="https://www.nature.com/articles/nn.4038"
            target="_blank"
            rel="noreferrer"
          >
            redes sobrepostas no córtex sensório-motor
          </a>
          . Em <a href="https://pubmed.ncbi.nlm.nih.gov/10933447/" target="_blank" rel="noreferrer">estudos de movimento da mão</a>, predomina o hemisfério oposto. O destaque didático indica a região principalmente relacionada a cada lado; não é a única região envolvida. O padrão varia com a tarefa e com a pessoa. A intensidade é visual e não mede força ou atividade cerebral. A câmera estima aproximação entre mãos e rosto, mas não confirma contato ou pressão. O toque na face tem uma região separada no mapa didático. <a href="https://pubmed.ncbi.nlm.nih.gov/15380330/" target="_blank" rel="noreferrer">Representação sensorial do rosto</a>. Veja o <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8046155/" target="_blank" rel="noreferrer">estudo que mapeou tato nos dedos e palma em S1</a>.
        </p>
        </div>
      </details>
    </section>
  );
}
