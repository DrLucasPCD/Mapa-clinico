import HandBrain from './HandBrain';
import { useState } from 'react';
import { names, motorSide } from './hand-motion';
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
    'Participa da escolha e preparação dos gestos, como ajustar a mão antes de uma pinça.',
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
  select,
  manual,
  swap,
}: {
  right: boolean;
  paused: boolean;
  moves: string[];
  select: (i: number) => void;
  manual: boolean;
  swap: () => void;
}) {
  const [region, choose] = useState(1);
  const moving = !paused && moves.some(Boolean);
  const [, title, desc, color] = regions[region];
  return (
    <section className="motor-map" aria-label="Mapa sensório-motor">
      <div>
        <HandBrain right={right} moving={moving} region={region} />
        <small>Arraste para girar · 2 cliques para voltar</small>
      </div>
      <div>
        <h3>
          {paused
            ? 'Rastreamento pausado'
            : moving
              ? 'Hemisfério ' + motorSide(right)
              : 'Aguardando movimento'}
        </h3>
        <div className="hand-tools">
          {manual ? (
            <button onClick={swap}>
              Mão {right ? 'direita' : 'esquerda'} ⇄
            </button>
          ) : (
            <span>
              {paused
                ? 'Mostre a mão inteira'
                : 'Mão ' + (right ? 'direita' : 'esquerda')}
            </span>
          )}
        </div>
        <p>
          O lado indicado é o da mão da pessoa. O destaque mostra o hemisfério
          oposto, não o lado da tela.
        </p>
        <ul
          className="hand-motor-moves"
          aria-label="Movimentos observados"
          tabIndex={0}
        >
          {!moving && (
            <li>
              <span>Nenhum movimento detectado agora.</span>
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
                    <span>{gestureContext[m]}</span>
                  </li>
                ),
            )}
        </ul>
      </div>
      <div>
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
          . As cores são um esquema de ensino: o padrão varia com a tarefa e com
          a pessoa. A câmera mede o movimento da mão, não a atividade cerebral.
        </p>
      </div>
    </section>
  );
}
