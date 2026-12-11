import { semesterAreas, semesterLessons } from './semester5-data';
import { getCompletedCases } from './study-profiles';
import { useStudyActivity } from './StudyProfiles';
import { findEcgExercise } from './ecg-learning';
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Box, Crosshair, Library, ListChecks } from 'lucide-react';
import curriculum from './curriculum.json';
import { cases } from './content';
import { readCaseJourneyRecords } from './CaseJourney';
import { readPathProgress } from './StudyPaths';
import { studyPaths } from './study-paths';
import { libraryCases, type LibraryCase } from './training-data';
import { atlasVisualTask, visualModalities, visualTasks, type VisualId, type VisualModality } from './visual-localization';
import { getPlantaoScenario, resolvePlantaoReview, type PlantaoReview } from './plantao-cases';
import { getTrainingReview, recordTrainingReview } from './training-review';
import { getClinicalPlan } from './plantao-clinical';
import VisualCaseCatalog from './VisualCaseCatalog';
import { PositionControls, positionDirection } from './PositionControls';

type Mark = { x: number; y: number };
export type { VisualId } from './visual-localization';

export function VisualTraining({ taskId, setTaskId, atlasSelection, selectAtlas, atlasRevision }: {
  taskId: VisualId | null;
  setTaskId: (value: VisualId | null) => void;
  atlasSelection: string;
  selectAtlas: (id: string) => void;
  atlasRevision: number;
}) {
  return (
    <section id="visual-training" className="training-screen" aria-labelledby="visual-title">
      <header className="training-header">
        <span className="training-icon"><Crosshair size={23} /></span>
        <div><h2 id="visual-title">Treino visual</h2><p>Pratique a leitura de exames e a localização de estruturas no Atlas 3D.</p></div>
      </header>
      <nav className="training-tabs" aria-label="Modo de treino visual">
        <button aria-pressed={taskId === null} onClick={() => setTaskId(null)}>Casos com imagem</button>
        <button aria-pressed={taskId !== null} onClick={() => { if (!taskId) setTaskId(visualTasks[0].id); }}>Localizar achados</button>
      </nav>
      {taskId === null ? <VisualCaseCatalog /> : (
        <VisualLocalization taskId={taskId} setTaskId={setTaskId} atlasSelection={atlasSelection} selectAtlas={selectAtlas} atlasRevision={atlasRevision} />
      )}
    </section>
  );
}

const localizationTasks = [...visualTasks, atlasVisualTask];

function VisualLocalization({ taskId, setTaskId, atlasSelection, selectAtlas, atlasRevision }: {
  taskId: VisualId;
  setTaskId: (value: VisualId) => void;
  atlasSelection: string;
  selectAtlas: (id: string) => void;
  atlasRevision: number;
}) {
  const [modality, setModality] = useState<VisualModality | ''>('');
  const active = localizationTasks.find(item => item.id === taskId)!;
  const filter = modality === active.modality ? modality : '';
  const visible = localizationTasks.filter(task => !filter || task.modality === filter);
  const position = visible.findIndex(item => item.id === taskId);

  function changeModality(value: VisualModality | '') {
    setModality(value);
    if (value && value !== active.modality) {
      setTaskId(localizationTasks.find(task => task.modality === value)!.id);
    }
  }

  return (
    <div className="visual-case-grid localization-grid">
      <aside className="training-card visual-case-picker" aria-label="Exercícios de localização">
        <div className="library-filters">
          <label>Modalidade<select value={filter} onChange={event => changeModality(event.target.value as VisualModality | '')}>
            <option value="">Todas</option>
            {visualModalities.map(value => <option key={value} value={value}>{value}</option>)}
          </select></label>
        </div>
        <p className="training-note">{visible.length} {visible.length === 1 ? 'exercício' : 'exercícios'}</p>
        <div className="visual-case-list visual-localization-list">
          {visible.map(item => (
            <button type="button" className="training-secondary" key={item.id} aria-pressed={item.id === taskId}
              onClick={() => { if (item.id !== taskId) setTaskId(item.id); }}>
              {'image' in item ? <img src={item.image} alt="" loading="lazy" /> : <Box size={21} aria-hidden="true" />}
              <span><small>{item.modality}</small>{item.title}</span>
            </button>
          ))}
        </div>
      </aside>
      <div className="visual-case-detail">
        {active.modality === 'Atlas 3D'
          ? <AtlasExercise key={atlasRevision} selection={atlasSelection} onSelect={selectAtlas} />
          : <ImageExercise key={taskId} task={active} />}
        <nav className="visual-case-nav" aria-label="Navegar nos exercícios">
          <button className="training-secondary" disabled={position === 0} onClick={() => setTaskId(visible[position - 1].id)}>
            <ArrowLeft size={16} /> Anterior
          </button>
          <span>{position + 1} de {visible.length}</span>
          <button className="training-secondary" disabled={position === visible.length - 1} onClick={() => setTaskId(visible[position + 1].id)}>
            Próximo <ArrowRight size={16} />
          </button>
        </nav>
      </div>
    </div>
  );
}

function AtlasExercise({ selection, onSelect }: { selection: string; onSelect: (id: string) => void }) {
  const [lastChecked, setLastChecked] = useState('');
  const checked = selection !== '' && selection === lastChecked;
  const correct = selection === atlasVisualTask.target;
  return <div className="training-card">
    <h3>Joelho direito</h3>
    <p>{atlasVisualTask.prompt} Gire o modelo para conferir a posição do osso.</p>
    <p className="training-note">Seleção: {atlasVisualTask.choices.find(choice => choice.id === selection)?.label ?? 'Clique no modelo ou selecione uma opção.'}</p>
    <details open><summary>Responder pela lista (sem girar o modelo)</summary>
      <div className="training-actions">{atlasVisualTask.choices.map(choice => <button className="training-secondary" key={choice.id} aria-pressed={selection === choice.id} onClick={() => onSelect(choice.id)}>{choice.label}</button>)}</div>
    </details>
    <button className="training-primary" disabled={!selection || checked} onClick={() => {
      setLastChecked(selection);
      recordTrainingReview('visual', atlasVisualTask.id, correct);
    }}>Conferir estrutura</button>
    {checked && <p className="training-feedback" role="status"><strong>{correct ? 'Correto. ' : 'Reveja a vista anterior. '}</strong>{atlasVisualTask.explanation}</p>}
  </div>;
}

function ImageExercise({ task }: { task: typeof visualTasks[number] }) {
  const [mark, setMark] = useState<Mark | null>(null);
  const [checked, setChecked] = useState(false);
  const moveMark = (dx: number, dy: number, precise: boolean) => {
    setChecked(false);
    setMark(previous => {
      const { x, y } = previous ?? { x: .5, y: .5 };
      const step = precise ? .01 : .025;
      return { x: Math.max(0, Math.min(1, x + step * dx)), y: Math.max(0, Math.min(1, y + step * dy)) };
    });
  };
  const centerMark = () => { setChecked(false); setMark({ x: .5, y: .5 }); };
  const correct = mark && ((mark.x - task.target.x) / task.target.rx) ** 2 + ((mark.y - task.target.y) / task.target.ry) ** 2 <= 1;
  return (
    <div className="training-card">
      <h3>{task.title}</h3>
      <p>{task.prompt}</p>
      <figure className="training-figure visual-figure">
        <div className="visual-image">
          <button type="button" className="visual-click" aria-label="Marcar ponto no exame. Use as setas para mover o marcador. Com Shift, os passos ficam menores." onClick={event => {
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.detail === 0) {
              if (!mark) centerMark();
              return;
            }
            if (!bounds.width || !bounds.height) return;
            setChecked(false);
            setMark({
              x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
              y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)),
            });
          }} onKeyDown={event => {
            const direction = positionDirection(event.key);
            if (event.key === 'Home' || (event.key === 'Enter' || event.key === ' ') && !mark) {
              event.preventDefault();
              centerMark();
            } else if (direction) {
              event.preventDefault();
              moveMark(direction.x, direction.y, event.shiftKey);
            }
          }}>
            <img src={task.image} alt={task.title} />
          </button>
          {mark && <span aria-hidden="true" className="visual-mark" style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%` }} />}
          {checked && <span aria-hidden="true" className="visual-target" style={{
            left: `${task.target.x * 100}%`, top: `${task.target.y * 100}%`,
            width: `${task.target.rx * 200}%`, height: `${task.target.ry * 200}%`,
          }} />}
        </div>
        <figcaption>{task.credit} · <a href={task.source} target="_blank" rel="noreferrer">Fonte</a> · <a href={task.licence} target="_blank" rel="noreferrer">Licença</a></figcaption>
      </figure>
      <p className="training-note">Toque no exame ou use os botões. Se focar a imagem, as setas movem o ponto e Home centraliza.</p>
      <PositionControls target="o marcador" onMove={moveMark} onCenter={centerMark} />
      <p className="training-note" role="status">{mark ? `Marcador: ${Math.round(mark.x * 100)}% da esquerda, ${Math.round(mark.y * 100)}% do topo.` : 'Nenhum ponto marcado.'}</p>
      <button className="training-primary" disabled={!mark || checked} onClick={() => {
        setChecked(true);
        recordTrainingReview('visual', task.id, Boolean(correct));
      }}>Conferir marcação</button>
      {checked && <p className="training-feedback" role="status"><strong>{correct ? 'Correto. ' : 'Veja a região indicada no exame. '}</strong>{task.explanation}</p>}
    </div>
  );
}

export function CaseLibrary({ onOpen, onIntegrated, onEcg, onPractice }: { onOpen: (item: LibraryCase) => void; onIntegrated?: () => void; onEcg?: () => void; onPractice?: (mode: 'plantao' | 'visual') => void }) {
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState('');
  const [modality, setModality] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const visible = libraryCases.filter(item =>
    (!system || item.system === system) && (!modality || item.modality === modality) && (!difficulty || item.difficulty === difficulty) &&
    normalize(`${item.title} ${item.symptoms} ${item.id}`).includes(normalize(query.trim())));
  const filters = [
    { name: 'Sistema', key: 'system', value: system, set: setSystem },
    { name: 'Modalidade', key: 'modality', value: modality, set: setModality },
    { name: 'Dificuldade', key: 'difficulty', value: difficulty, set: setDifficulty },
  ] as const;
  return (
    <section id="case-library" className="training-screen" aria-labelledby="library-title">
      <header className="training-header"><span className="training-icon"><Library size={23} /></span>
        <div><h2 id="library-title">Biblioteca de casos</h2><p>Encontre um caso por sintoma, sistema ou modalidade.</p></div>
      </header>
      {(onIntegrated || onEcg || onPractice) && <div className="training-actions library-study-entry" aria-label="Começar uma sessão de estudo">
        {onEcg && <button className="training-secondary" type="button" onClick={onEcg}>Interpretar ECG e Holter</button>}
        {onPractice && <><button className="training-secondary" type="button" onClick={() => onPractice('plantao')}>Treinar no Plantão</button>
          <button className="training-secondary" type="button" onClick={() => onPractice('visual')}>Praticar imagem e anatomia</button></>}
        {onIntegrated && <button className="training-secondary" type="button" onClick={onIntegrated}>AVC: caso integrado</button>}
      </div>}
      <div className="library-filters">
        <label>Sintoma ou tema<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Ex.: febre, trauma ou dor abdominal" /></label>
        {filters.map(filter => <label key={filter.key}>{filter.name}<select value={filter.value} onChange={event => filter.set(event.target.value)}>
          <option value="">Todos</option>
          {[...new Set(libraryCases.map(item => item[filter.key]))].map(value => <option key={value}>{value}</option>)}
        </select></label>)}
      </div>
      <p role="status" className="training-note">{visible.length} {visible.length === 1 ? 'caso encontrado' : 'casos encontrados'}</p>
      <div className="library-cards">
        {visible.map(item => <article className="training-card library-case" key={item.id}>
          {'image' in item && <img src={item.image} alt="" loading="lazy" />}
          <div>
            <small>{item.system} · {item.modality} · {item.difficulty}</small>
            <h3>{item.title}</h3>
            <p>{item.symptoms}</p>
            <p className="training-note">{item.author} · <a href={item.source} target="_blank" rel="noreferrer">Fonte · Radiopaedia</a></p>
            <button className="training-secondary" onClick={() => onOpen(item)}>Estudar caso</button>
          </div>
        </article>)}
      </div>
      {visible.some(item => item.id === '27525') && visible.some(item => item.id === '148000') && <details className="training-card">
        <summary>Comparar USG da vesícula normal e com cálculos</summary>
        <div className="library-compare">{libraryCases.filter(item => item.id === '27525' || item.id === '148000').map(item => <figure key={item.id} className="training-figure">
          <img src={item.image} alt={item.title} loading="lazy" /><figcaption>{item.title} · {item.author}</figcaption>
        </figure>)}</div>
        <p className="training-note"><a href="https://radiopaedia.org/licence" target="_blank" rel="noreferrer">Licença das imagens</a></p>
      </details>}
    </section>
  );
}

export type ReviewDestination =
  | { kind: 'path'; id: string; question: number }
  | { kind: 'case'; id: string }
  | { kind: 'curriculum'; id: string }
  | { kind: 'visual'; id: VisualId }
  | { kind: 'semester5'; id: string; practice?: boolean }
  | { kind: 'ecg'; id: string }
  | { kind: 'integrated'; id: 'image' | 'localization' }
  | { kind: 'plantao'; review: PlantaoReview };

export function ReviewCenter({ onOpen }: { onOpen: (destination: ReviewDestination) => void }) {
  useStudyActivity();
  const completed = getCompletedCases();
  const paths = readPathProgress().paths;
  const caseNotes = readCaseJourneyRecords();
  const pending = getTrainingReview();
  const today = Date.now();
  const entries: { label: string; detail: string; destination: ReviewDestination }[] = [];
  studyPaths.forEach(path => path.questions.forEach((question, index) => {
    const record = paths[path.id]?.questions?.[question.id];
    if (record && record.due <= today) entries.push({ label: question.prompt, detail: path.title, destination: { kind: 'path', id: path.id, question: index } });
  }));
  cases.forEach(item => {
    const record = caseNotes[item.id];
    if (record?.wrong || record?.note?.trim()) entries.push({
      label: item.title, detail: record.note?.trim() || 'Questão do caso', destination: { kind: 'case', id: item.id },
    });
  });
  pending.forEach(item => {
    if (item.kind === 'curriculum') {
      const topic = curriculum.modules.find(entry => entry.id === item.id);
      if (topic) entries.push({ label: topic.question, detail: topic.title, destination: { kind: 'curriculum', id: topic.id } });
    } else if (item.kind === 'visual') {
      const task = [...visualTasks, atlasVisualTask].find(entry => entry.id === item.id);
      if (task) entries.push({ label: task.title, detail: 'Treino visual', destination: { kind: 'visual', id: task.id } });
    } else if (item.kind === 'semester5') {
      const lesson = semesterLessons.find(entry => entry.id === item.id);
      if (lesson) entries.push({
        label: lesson.title, detail: semesterAreas.find(([key]) => key === lesson.area)?.[1] ?? '5º período',
        destination: { kind: 'semester5', id: lesson.id },
      });
    } else if (item.kind === 'ecg') {
      const exercise = findEcgExercise(item.id);
      if (exercise) entries.push({
        label: exercise.title, detail: exercise.exam === 'holter' ? 'Holter · interpretação' : 'ECG · interpretação',
        destination: { kind: 'ecg', id: item.id },
      });
    } else if (item.kind === 'integrated') {
      if (item.id === 'image' || item.id === 'localization') entries.push({
        label: item.id === 'image' ? 'AVC · localizar o achado na TC' : 'AVC · lateralidade e território',
        detail: 'Caso integrado',
        destination: { kind: 'integrated', id: item.id },
      });
    } else if (item.kind === 'plantao') {
      const pendingCase = resolvePlantaoReview(item.id);
      if (pendingCase) {
        const { scenario, review } = pendingCase;
        const decisions = review.clinical ? getClinicalPlan(scenario).decisions : scenario.decisions;
        entries.push({ label: decisions[review.decision].title, detail: 'Plantão · ' + scenario.title, destination: { kind: 'plantao', review } });
      }
    }
  });

  return (
    <section id="review-center" className="training-screen" aria-labelledby="review-title">
      <header className="training-header"><span className="training-icon"><ListChecks size={23} /></span>
        <div><h2 id="review-title">Minha revisão</h2><p>Questões pendentes, exercícios e notas de caso neste navegador.</p></div>
      </header>
      {entries.length ? <ul className="review-entries">
        {entries.map((entry, index) => <li key={`${entry.destination.kind}/${index}`} className="training-card">
          <div><strong>{entry.label}</strong><p>{entry.detail}</p></div>
          <button className="training-secondary" onClick={() => onOpen(entry.destination)}>Revisar</button>
        </li>)}
      </ul> : <p className="training-card" role="status">Sem revisões pendentes. As questões a vencer e os próximos erros aparecem aqui.</p>}
      <section aria-labelledby="completed-case-heading">
        <h3 id="completed-case-heading">Meus casos concluídos <small>({completed.length})</small></h3>
        {completed.length > 0 ? <ul className="review-entries">{completed.map(item => {
          const lesson = item.kind === 'semester5' ? semesterLessons.find(entry => entry.id === item.id) : undefined;
          const base = item.kind === 'plantao' ? getPlantaoScenario(item.id) : undefined;
          const library = item.kind === 'case' ? cases.find(entry => entry.id === item.id) : undefined;
          const label = lesson?.title ?? base?.title ?? library?.title ?? (item.kind === 'integrated' && item.id === 'avc' ? 'AVC: da tomografia à anatomia' : 'Caso arquivado');
          const destination: ReviewDestination | undefined = lesson ? { kind: 'semester5', id: lesson.id, practice: false }
            : library ? { kind: 'case', id: library.id }
            : item.kind === 'integrated' && item.id === 'avc' ? { kind: 'integrated', id: 'image' } : undefined;
          return <li className="training-card" key={item.kind + '/' + item.id}>
            <div><strong>{label}</strong><p>{item.at ? new Date(item.at).toLocaleDateString('pt-BR') : 'Histórico importado'}</p></div>
            {destination && <button className="training-secondary" onClick={() => onOpen(destination)}>Rever caso</button>}
          </li>;
        })}</ul> : <p className="training-note">Os casos aparecem aqui depois que você os conclui.</p>}
      </section>
    </section>
  );
}
