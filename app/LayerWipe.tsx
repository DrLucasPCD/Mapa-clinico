import { useState, type CSSProperties } from 'react';
import type { Comparison } from './anatomy-surface';
import './layer-wipe.css';

export type Wipe = { mode: Comparison; percent: number };
export function useWipe() {
  const [wipe, set] = useState<Wipe>();
  return { wipe, set };
}
const names = {
  scan: 'Contornos',
  skeleton: 'Ossos e articulações',
  vessels: 'Vasos',
  organs: 'Vísceras e vasos',
  deep: 'Sem lobos',
};
export default function LayerWipe({
  value,
  onChange,
  modes,
}: {
  value: Wipe;
  onChange: (next: Wipe | undefined) => void;
  modes: Comparison[];
}) {
  const mode = modes.includes(value.mode) ? value.mode : 'scan';
  return (
    <div
      className="layer-wipe"
      style={{ '--split': value.percent + '%' } as CSSProperties}
    >
      <div className="wipe-bar">
        <select
          aria-label="Camada à esquerda"
          value={mode}
          onChange={(e) =>
            onChange({ ...value, mode: e.target.value as Comparison })
          }
        >
          {modes.map((id) => (
            <option key={id} value={id}>
              {names[id]}
            </option>
          ))}
        </select>
        <span> / Anatomia</span>
        <button
          type="button"
          aria-label="Fechar comparação"
          onClick={() => onChange(undefined)}
        >
          ×
        </button>
      </div>
      <div className="wipe-divider" />
      <input
        type="range"
        aria-label="Divisão entre camadas"
        min="0"
        max="100"
        value={value.percent}
        aria-valuetext={value.percent + '% ' + names[mode]}
        onChange={(e) =>
          onChange({ ...value, mode, percent: e.target.valueAsNumber })
        }
      />
    </div>
  );
}
