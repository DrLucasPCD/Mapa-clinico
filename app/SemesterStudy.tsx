import { useRef, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import { semesterAreas, semesterLessons, type SemesterArea, type SemesterLesson } from './semester5-data';
import { getCompletedCases, recordCompletedCase } from './study-profiles';
import { useStudyActivity } from './StudyProfiles';
import { recordTrainingReview } from './training-review';
import './semester5.css';

function LessonCard({ lesson, next, initialPractice, onNext, count, done }: {
  lesson: SemesterLesson; next?: SemesterLesson; initialPractice: boolean; onNext: (id: string) => void; count: number; done: boolean;
}) {
  const [mode, setMode] = useState<'learn'|'practice'>(initialPractice ? 'practice' : 'learn');
  const [answer, setAnswer] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  function selectMode(value: typeof mode) {
    setMode(value);
    requestAnimationFrame(() => sectionRef.current?.focus());
  }
  return <article className="training-card semester-lesson" aria-labelledby="semester-lesson-title">
    <div className="semester-lesson-header">
      <div><p className="semester-eyebrow">TÓPICO {count}</p><h2 id="semester-lesson-title">{lesson.title}</h2></div>
      {done && <span className="semester-done"><CheckCircle2 size={16} /> Concluído</span>}
    </div>
    <div className="semester-actions" role="group" aria-label="Aprender e praticar">
      <button className="training-secondary" aria-pressed={mode === 'learn'} onClick={() => selectMode('learn')}>Entender</button>
      <button className="training-secondary" aria-pressed={mode === 'practice'} onClick={() => selectMode('practice')}>Resolver o caso</button>
    </div>
    <div ref={sectionRef} tabIndex={-1}>
      {mode === 'learn' ? <>
        <h3>O que observar</h3><p>{lesson.core}</p>
        <div className="semester-contrast"><h3>Como diferenciar</h3><p>{lesson.contrast}</p></div>
        <button className="training-primary" onClick={() => selectMode('practice')}>Resolver o caso <ArrowRight size={16} /></button>
      </> : <>
        <h3>Caso fictício</h3><p>{lesson.vignette}</p>
        <fieldset className="semester-answers">
          <legend>{lesson.question}</legend>
          {lesson.options.map((option, index) => <label key={option} className={answer === index ? 'selected' : ''}>
            <input type="radio" name={'semester-case-' + lesson.id} checked={answer === index} disabled={checked} onChange={() => setAnswer(index)} />
            <span>{option}</span>
          </label>)}
        </fieldset>
        {!checked ? <button className="training-primary" disabled={answer === null} onClick={() => {
          if (answer === null) return;
          const correct = answer === lesson.correct;
          recordTrainingReview('semester5', lesson.id, correct);
          if (correct) recordCompletedCase('semester5', lesson.id);
          setChecked(true);
          requestAnimationFrame(() => feedback.current?.focus());
        }}>Conferir resposta</button> : <div ref={feedback} tabIndex={-1} className="training-feedback semester-feedback">
          <strong>{answer === lesson.correct ? 'Correto. Caso concluído.' : 'Vale rever. Este caso entrou em Minha revisão.'}</strong>
          <p><strong>Resposta:</strong> {lesson.options[lesson.correct]}.</p><p>{lesson.reason}</p>
          <div className="semester-actions">
            <button className="training-secondary" onClick={() => { setAnswer(null); setChecked(false); }}>Tentar de novo</button>
            {next && <button className="training-secondary" onClick={() => onNext(next.id)}>Próximo tópico</button>}
          </div>
        </div>}
      </>}
    </div>
    <footer>
      <a href={lesson.source[1]} target="_blank" rel="noreferrer">{lesson.source[0]} ↗</a>
      <p>Conteúdo de estudo; não substitui avaliação clínica ou fontes da disciplina.</p>
    </footer>
  </article>;
}

export default function SemesterStudy({ initialId, practice = false }: { initialId?: string; practice?: boolean }) {
  useStudyActivity();
  const initial = semesterLessons.find(lesson => lesson.id === initialId);
  const [area, setArea] = useState<SemesterArea>(initial?.area ?? semesterAreas[0][0]);
  const [selected, setSelected] = useState<Partial<Record<SemesterArea, string>>>(initial ? { [initial.area]: initial.id } : {});
  const selectedArea = semesterAreas.find(entry => entry[0] === area)!;
  const lessons = semesterLessons.filter(lesson => lesson.area === area);
  const lesson = lessons.find(current => current.id === selected[area]) ?? lessons[0];
  const index = lessons.indexOf(lesson);
  const completed = new Set(getCompletedCases().filter(entry => entry.kind === 'semester5').map(entry => entry.id));
  const topicsRef = useRef<HTMLDivElement>(null);
  const chooseLesson = (id: string) => setSelected(value => ({ ...value, [area]: id }));
  return <section className="training-screen semester-study" aria-labelledby="semester-heading">
    <header className="training-header"><span className="training-icon"><BookOpen size={24} /></span>
      <div><p className="semester-eyebrow">MEDICINA · 5º PERÍODO</p><h1 id="semester-heading">Estudar por áreas</h1>
        <p>{semesterAreas.length} áreas · {semesterLessons.length} tópicos com casos fictícios e correção comentada.</p></div>
    </header>
    <div className="training-card semester-selection" ref={topicsRef} tabIndex={-1}>
      <label>Área de estudo<select value={area} onChange={event => setArea(event.currentTarget.value as SemesterArea)}>
        {semesterAreas.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>Tópico<select value={lesson.id} onChange={event => chooseLesson(event.currentTarget.value)}>
        {lessons.map(item => <option key={item.id} value={item.id}>{completed.has(item.id) ? '✓ ' : ''}{item.title}</option>)}
      </select></label>
      <p>{selectedArea[1]}: <strong>{lessons.filter(item => completed.has(item.id)).length} de {lessons.length}</strong> casos concluídos.</p>
    </div>
    <LessonCard key={lesson.id} lesson={lesson} next={lessons[index+1]} initialPractice={practice && lesson.id === initialId}
      onNext={id => { chooseLesson(id); topicsRef.current?.focus(); }} count={index+1} done={completed.has(lesson.id)}/>
    <p className="training-note">Os materiais da faculdade orientaram a escolha dos temas. Textos, situações e exercícios desta trilha foram escritos do zero.</p>
  </section>;
}
