import { useState } from 'react';
import type { Field, Surgery, Tool } from './dissection';
export function useDissection() {
  const [enabled, enable] = useState(false);
  const [tool, change] = useState<Tool>('orbit'),
    [field, region] = useState<Field>('abdomen'),
    [width, size] = useState(10),
    [undo, back] = useState(0),
    [restart, reset] = useState(0),
    [status, note] = useState('');
  function open(value: boolean) {
    change('orbit');
    enable(value);
    note('');
  }
  const state: Surgery = { tool, field, width, undo, restart, onStatus: note };
  const controls = (
    <div className="surgical-controls">
      <div>
        <select
          aria-label="Campo de dissecção"
          value={field}
          onChange={(e) => {
            region(e.target.value as Field);
            change('orbit');
            note('');
          }}
        >
          <option value="abdomen">Abdome</option>
          <option value="chest">Tórax</option>
          <option value="hand">Mão direita</option>
        </select>
        <button onClick={() => back((x) => x + 1)}>Desfazer</button>
        <button onClick={() => reset((x) => x + 1)}>Restaurar</button>
        <button onClick={() => open(false)}>Sair</button>
      </div>
      <div>
        {(
          [
            ['orbit', 'Girar'],
            ['cut', 'Incisão'],
            ['lift', 'Afastar'],
            ['pressure', 'Comprimir'],
            ['clear', 'Limpar'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={tool === id}
            onClick={() => {
              change(id);
              note('');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tool === 'cut' && (
        <label>
          Abertura{' '}
          <input
            type="range"
            min={5}
            max={35}
            value={width}
            onChange={(e) => size(e.target.valueAsNumber)}
          />
        </label>
      )}
      <output>
        {status ||
          {
            orbit: 'Arraste para girar. Role para aproximar.',
            cut: 'Arraste sobre a superfície para abrir uma camada.',
            lift: 'Toque na peça que deseja afastar.',
            pressure: 'Toque no início do fluxo para interrompê-lo.',
            clear: 'Toque no sangue para limpar a área.',
          }[tool]}
      </output>
      <small>Prática virtual · sem previsão de sangramento real</small>
    </div>
  );
  return { enabled, open, state, controls };
}
