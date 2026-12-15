import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Box,
  ChevronRight,
  Crosshair,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import RenalRisk from './RenalRisk';
import type { Dispatch, SetStateAction } from 'react';
import { getDetailedCatalog } from './detailed-catalog';
import { anatomyDisplayName } from './anatomy-details';
import { searchAtlasStructures, type AtlasStructure } from './catalog';
import { readStudyValue, writeStudyValue } from './study-profiles';
import {
  diffuse,
  patterns,
  parseSaved,
  scenarios,
  type Scenario,
  type SavedModel,
  type Pattern,
} from './disease-model';
import './disease-lab.css';

const key = 'mapa-disease-models-v1';
const normal = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export function modelOf(s: Scenario): SavedModel {
  return {
    title: s.title,
    region: s.region,
    target: s.target,
    context: s.context,
    female: !!s.female,
    lateral: !!s.lateral,
    kind: s.kind,
    amount: 72,
  };
}
function StructurePicker({
  onPick,
}: {
  onPick: (id: string, name: string, female: boolean) => void;
}) {
  const [female, setFemale] = useState(false);
  const [term, setTerm] = useState('');
  const [catalog, setCatalog] = useState<AtlasStructure[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    getDetailedCatalog(female ? 'female' : 'male')
      .then((items) => {
        if (!active) return;
        setCatalog(
          items.map((item) => ({
            ...item,
            id: item.sourceId,
            name: anatomyDisplayName(item.id, item.name, item.sourceId),
            aliases: [
              ...item.aliases,
              item.name,
              item.latin ?? '',
              ...scenarios
                .filter((s) => s.target === item.sourceId)
                .map((s) => s.region),
            ],
          })),
        );
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [female]);
  const found = useMemo(
    () => searchAtlasStructures(term, 'all', catalog.length, catalog),
    [term, catalog],
  );
  return (
    <>
      <select
        aria-label="Modelo anatômico"
        value={female ? 'female' : 'male'}
        onChange={(e) => {
          setCatalog([]);
          setError(false);
          setFemale(e.target.value === 'female');
        }}
      >
        <option value="male">Masculino · corpo inteiro</option>
        <option value="female">Feminino · tronco</option>
      </select>
      <label className="dl-search">
        <Search />
        <input
          aria-label="Buscar estrutura"
          value={term}
          placeholder="Buscar estrutura…"
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      <small>
        {error
          ? 'Falha ao carregar o catálogo.'
          : catalog.length
            ? found.length.toLocaleString('pt-BR') + ' estruturas'
            : 'Abrindo catálogo…'}
      </small>
      <div className="dl-list">
        {found.map((item) => (
          <button
            key={item.id}
            onClick={() => onPick(item.id, item.name, female)}
          >
            {item.name}
          </button>
        ))}
      </div>
    </>
  );
}
export default function CaseAdjustments({
  model,
  setModel,
  scenario,
  setScenario,
  placing,
  setPlacing,
  onAtlas,
}: {
  model: SavedModel;
  setModel: Dispatch<SetStateAction<SavedModel>>;
  scenario?: Scenario;
  setScenario: Dispatch<SetStateAction<Scenario | undefined>>;
  placing: boolean;
  setPlacing: Dispatch<SetStateAction<boolean>>;
  onAtlas: (id: string, label: string, female: boolean) => void;
}) {
  const [tab, setTab] = useState<'guide' | 'free' | 'saved'>('guide');
  const [query, setQuery] = useState('');
  const base = model.amount === 0;
  const setBase = (v: boolean) =>
    setModel((m) => ({ ...m, amount: v ? 0 : m.amount || 72 }));

  const [saved, setSaved] = useState(() => parseSaved(readStudyValue(key)));
  const [message, setMessage] = useState('');
  const pattern = patterns[model.kind];
  const isBase = base || model.amount === 0;
  const shown = scenarios.filter((s) =>
    normal(
      [s.title, s.system, s.region, patterns[s.kind].label].join(' '),
    ).includes(normal(query.trim())),
  );
  const load = (next: SavedModel, info?: Scenario) => {
    setModel(next);
    setScenario(info);

    setPlacing(false);
    setMessage('');
  };
  function update(fields: Partial<SavedModel>) {
    setModel((current) => ({ ...current, ...fields }));

    setMessage('');
  }
  function store(items: SavedModel[], note: string) {
    if (!writeStudyValue(key, JSON.stringify(items))) {
      setMessage('Sem espaço para salvar neste navegador.');
      return;
    }
    setSaved(items);
    setMessage(note);
  }
  const viewId = model.target
    .replace(/_l$/, '_left')
    .replace(/_r$/, '_right')
    .replaceAll('_', '-');
  return (
    <div className="disease-lab">
      <details>
        <summary>Escolher outro cenário ou editar</summary>
        <section className="dl-picker">
          <div className="dl-switch">
            {(
              [
                ['guide', 'Guiados'],
                ['free', 'Livre'],
                ['saved', 'Salvos'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                aria-pressed={tab === id}
                onClick={() => {
                  setTab(id);
                  setMessage('');
                  if (id === 'free') {
                    setScenario(undefined);
                    setModel((m) => ({ ...m, title: '' }));
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === 'free' ? (
            <StructurePicker
              onPick={(target, region, female) =>
                load({
                  title: '',
                  target,
                  region,
                  female,
                  kind: model.kind,
                  amount: 72,
                  lateral: false,
                  context: [],
                })
              }
            />
          ) : tab === 'saved' ? (
            <>
              <small>Salvos neste navegador · {saved.length}/30</small>
              {!saved.length && (
                <p>
                  Escolha uma estrutura no modo Livre e salve sua simulação.
                </p>
              )}
              <div className="dl-list">
                {saved.map((item, i) => (
                  <div className="dl-row" key={item.title}>
                    <button onClick={() => load(item)}>
                      <small>{item.region}</small>
                      {item.title}
                    </button>
                    <button
                      aria-label={'Excluir ' + item.title}
                      onClick={() =>
                        store(
                          saved.filter((_, j) => j !== i),
                          'Modelo excluído.',
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <label className="dl-search">
                <Search />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar doença ou órgão…"
                  aria-label="Buscar cenário"
                />
              </label>
              <small>{shown.length} cenários guiados</small>
              <div className="dl-list">
                {shown.map((item) => (
                  <button
                    key={item.title}
                    aria-pressed={item === scenario}
                    onClick={() => load(modelOf(item), item)}
                  >
                    <small>{item.system}</small>
                    {item.title}
                  </button>
                ))}
                {!shown.length && (
                  <p>
                    Sem cenário para esse termo. Use o modo Livre para modelar
                    uma alteração.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      </details>
      {!scenario && !diffuse(model.kind) && (
        <button
          aria-pressed={placing}
          onClick={() => {
            setPlacing(!placing);
          }}
        >
          <Crosshair />
          {placing ? 'Cancelar' : 'Posicionar foco'}
        </button>
      )}
      <div className="dl-controls">
        <div className="dl-switch">
          <button
            aria-pressed={base}
            onClick={() => {
              setBase(true);
              setPlacing(false);
            }}
          >
            Referência
          </button>
          <button aria-pressed={!base} onClick={() => setBase(false)}>
            Simulação
          </button>
        </div>
        <label>
          Extensão visual <output>{isBase ? 0 : model.amount}%</output>
          <input
            type="range"
            min="0"
            max="100"
            value={isBase ? 0 : model.amount}
            onChange={(e) => update({ amount: e.target.valueAsNumber })}
          />
        </label>
        <small>
          Arraste para girar e role para ampliar. A escala visual não indica
          gravidade clínica.
        </small>
      </div>
      <section className="dl-notes">
        {scenario ? (
          <>
            <small>{scenario.system}</small>
            <h2>{scenario.title}</h2>
            {scenario.risk === 'renal' && <RenalRisk />}
            <p>{scenario.mechanism}</p>
          </>
        ) : (
          <>
            <h2>Modelo livre</h2>
            <label>
              Tipo de alteração
              <select
                value={model.kind}
                onChange={(e) => {
                  setPlacing(false);
                  update({ kind: e.target.value as Pattern });
                }}
              >
                {Object.entries(patterns).map(([id, p]) => (
                  <option key={id} value={id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            {!diffuse(model.kind) && (
              <p>
                Use “Posicionar foco” e clique no órgão. Gire a estrutura para
                alcançar outra face.
              </p>
            )}
          </>
        )}
        <div className="dl-rule">
          <strong>
            <i style={{ background: pattern.color }} />
            {pattern.label}
          </strong>
          <p>{pattern.description}</p>
        </div>
        {scenario ? (
          <>
            <details key={scenario.title}>
              <summary>
                <BookOpen /> {scenario.question}
              </summary>
              <p>{scenario.answer}</p>
            </details>
            <a href={scenario.url} target="_blank" rel="noreferrer">
              Consultar referência <ArrowUpRight />
            </a>
            {scenario.reading && <small>{scenario.reading}</small>}
            <button
              className="dl-action"
              onClick={() => {
                setScenario(undefined);
                setTab('free');
                update({ title: '' });
              }}
            >
              Adaptar no modo livre <ChevronRight />
            </button>
          </>
        ) : (
          <>
            <label>
              Nome do modelo
              <input
                placeholder="Ex. Estudo do rim direito"
                value={model.title}
                maxLength={75}
                onChange={(e) => {
                  setModel({ ...model, title: e.target.value });
                  setMessage('');
                }}
              />
            </label>
            <button
              className="dl-action"
              disabled={!model.title.trim() || !model.amount || base || placing}
              onClick={() => {
                const title = model.title.trim();
                if (saved.some((s) => s.title === title)) {
                  setMessage(
                    'Este nome já existe. Escolha outro para salvar uma cópia.',
                  );
                  return;
                }
                if (saved.length >= 30) {
                  setMessage('Exclua um modelo salvo para liberar espaço.');
                  return;
                }
                store(
                  [{ ...model, title }, ...saved],
                  'Modelo salvo neste navegador.',
                );
              }}
            >
              <Save />
              Salvar modelo
            </button>
            <small>
              Modelo geométrico livre, sem interpretação clínica. Não inclua
              dados pessoais.
            </small>
          </>
        )}
        {message && <output>{message}</output>}
        <button
          className="dl-link"
          onClick={() => onAtlas(viewId, model.region, model.female)}
        >
          <Box />
          Abrir estrutura no Atlas 3D
        </button>
      </section>
      <footer>
        Simulação educacional em anatomia genérica. Não reproduz exames
        individuais nem prevê a evolução de um paciente.
      </footer>
    </div>
  );
}
