import HandBrain from './HandBrain';
import { useState } from 'react';
import { names, motorSide } from './hand-motion';
const regions = [
  [
    'Pré-motor',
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
          {moving &&
            moves.map(
              (m, i) =>
                m && (
                  <button key={i} onClick={() => select(i)}>
                    {names[i]} · {m}
                  </button>
                ),
            )}
        </div>
        <p>
          Áreas aproximadas no Atlas 3D. A câmera não mede atividade cerebral.
        </p>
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
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6413921/"
            target="_blank"
            rel="noreferrer"
          >
            áreas sobrepostas
          </a>
          .
        </p>
      </div>
    </section>
  );
}
