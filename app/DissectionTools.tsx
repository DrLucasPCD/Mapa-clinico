import { liverSegments } from './abdomen';
import { useState } from 'react';
import type { Detail, Field, Surgery, Tool } from './dissection';
export function useDissection() {
  const [detail, setDetail] = useState<Detail>();
  const [segment, pick] = useState(0);
  const [translucent, fade] = useState(true);
  const deep = !!detail;
  const [enabled, enable] = useState(false);
  const [tool, change] = useState<Tool>('orbit'),
    [field, region] = useState<Field>('abdomen'),
    [width, size] = useState(10),
    [undo, back] = useState(0),
    [restart, reset] = useState(0),
    [status, note] = useState('');
  function open(value: boolean, preset?: Detail, initialSegment=0) {
    change('orbit');
    setDetail(preset);
    if(preset){ region('abdomen');pick(initialSegment);fade(true); }
    enable(value);
    note('');
  }
  const state: Surgery = {
    deep,
    detail,
    segment,
    translucent,
    onSegment: pick,
    tool,
    field,
    width,
    undo,
    restart,
    onStatus: note,
  };
  const controls = (
    <div className="surgical-controls">
      <div>
        <select
          aria-label="Campo de dissecção"
          value={field}
          onChange={(e) => {
            setDetail(undefined);
            region(e.target.value as Field);
            change('orbit');
            note('');
          }}
        >
          <option value="abdomen">Abdome</option>
          <option value="chest">Tórax</option>
          <option value="hand">Mão direita</option>
        </select>
        {field === 'abdomen' ? (
          <select
            aria-label="Plano abdominal"
            value={detail ?? ''}
            onChange={(e) => {
              pick(0);
              fade(true);
              setDetail((e.target.value || undefined) as Detail | undefined);
              change('orbit');
              note('');
            }}
          >
            <option value="">Campo completo</option>
            <option value="hepatic">Segmentos hepáticos</option>
            <option value="peritoneum">Peritônio e omentos</option>
            <option value="foregut">Estômago e pâncreas</option>
            <option value="abdomen">Vias biliares</option>
            <option value="bowel">Tubo digestivo</option>
            <option value="vessels">Vasos abdominais</option>
            <option value="renal">Vias urinárias</option>
          </select>
        ) : (
          <button
            aria-pressed={deep}
            onClick={() => {
              setDetail(deep ? undefined : field);
              change('orbit');
              note('');
            }}
          >
            {deep ? 'Campo' : field === 'hand' ? 'Mão profunda' : 'Brônquios'}
          </button>
        )}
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
      {detail && ['peritoneum', 'foregut', 'hepatic'].includes(detail) && (
        <div>
          {detail === 'hepatic' && (
            <select
              aria-label="Segmento de Couinaud"
              value={segment}
              onChange={(e) => {
                pick(Number(e.target.value));
                note('');
              }}
            >
              <option value={0}>Todos os segmentos</option>
              {liverSegments.map(([num, name], i) => (
                <option value={i + 1} key={num}>
                  {num} · {name}
                </option>
              ))}
            </select>
          )}
          <button aria-pressed={translucent} onClick={() => fade(!translucent)}>
            {translucent ? 'Translúcido' : 'Opaco'}
          </button>
          {detail === 'hepatic' && segment > 0 && (
            <button onClick={() => pick(0)}>Ver todos</button>
          )}
        </div>
      )}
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
            orbit:
              detail === 'hepatic'
                ? segment
                  ? 'Segmento ' +
                    liverSegments[segment - 1].slice(0, 2).join(' · ') +
                    ' · ramo portal em azul.'
                  : 'Porta em azul, veias hepáticas em violeta. Toque na legenda para isolar.'
                : detail === 'peritoneum'
                  ? 'Use Afastar no omento maior para expor as alças.'
                  : detail === 'foregut'
                    ? 'Gire para ver o pâncreas atrás do estômago.'
                    : field==='abdomen' && !detail
                      ? 'Campo completo começa pela pele. Use Afastar para ver subcutâneo, fáscia e músculos.'
                      : 'Arraste para girar. Role para aproximar.',
            cut: 'Arraste sobre a superfície para abrir uma camada.',
            lift: 'Toque na peça que deseja afastar.',
            pressure: 'Toque no início do fluxo para interrompê-lo.',
            clear: 'Toque no sangue para limpar a área.',
          }[tool]}
      </output>
      {detail === 'hepatic' && (
        <small>
          Territórios aproximados ·{' '}
          <a
            style={{ color: '#75e7de' }}
            href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7944681/"
            target="_blank"
            rel="noreferrer"
          >
            Anatomia segmentar
          </a>
        </small>
      )}
      <small>Prática virtual · sem previsão de sangramento real</small>
    </div>
  );
  return { enabled, open, state, controls };
}
