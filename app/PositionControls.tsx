import { useState } from 'react';
import './position-controls.css';

const directions = [
  { key: 'ArrowUp', x: 0, y: -1, symbol: '↑', label: 'cima' },
  { key: 'ArrowLeft', x: -1, y: 0, symbol: '←', label: 'a esquerda' },
  { key: 'ArrowDown', x: 0, y: 1, symbol: '↓', label: 'baixo' },
  { key: 'ArrowRight', x: 1, y: 0, symbol: '→', label: 'a direita' },
] as const;

export function positionDirection(key: string) {
  return directions.find(direction => direction.key === key);
}

export function PositionControls({ target, onMove, onCenter }: {
  target: string;
  onMove: (x: number, y: number, precise: boolean) => void;
  onCenter?: () => void;
}) {
  const [precise, setPrecise] = useState(false);
  return <div className="position-controls" role="group" aria-label={`Controles para mover ${target}`}>
    <span className="position-controls-label">Mover sem arrastar</span>
    <div className="position-controls-buttons">
      {directions.map(({ key, x, y, symbol, label }) => <button key={key} type="button"
        aria-label={`Mover ${target} para ${label}`} onClick={() => onMove(x, y, precise)}>
        <span aria-hidden="true">{symbol}</span>
      </button>)}
      <button type="button" aria-pressed={precise} onClick={() => setPrecise(value => !value)}>Passo fino</button>
      {onCenter && <button type="button" onClick={onCenter}>Centralizar</button>}
    </div>
  </div>;
}
