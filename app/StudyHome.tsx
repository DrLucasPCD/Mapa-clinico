import { lazy, Suspense } from 'react';
import { Activity, ArrowRight, BookOpen, CalendarCheck, Layers, ListChecks, ScanLine, Waves } from 'lucide-react';
import './study-home.css';
import type { IntegratedProgress } from './study-home-state';

const HomeCasePicker = lazy(() => import('./HomeCasePicker'));

type StudyHomeProps = {
  progress: IntegratedProgress;
  area: string;
  setArea: (area: string) => void;
  onCase: () => void;
  onSemester: () => void;
  onEcg: () => void;
  onEcho: () => void;
  onAtlas: () => void;
  onImaging: () => void;
  onPlantao: (area: string, random: boolean) => void;
  onReview: () => void;
  onLibrary: () => void;
};

export default function StudyHome({ progress, area, setArea, onCase, onSemester, onEcg, onEcho, onAtlas, onImaging, onPlantao, onReview, onLibrary }: StudyHomeProps) {
  const shortcuts = [
    { title: 'Biblioteca de casos', note: 'Explore casos com imagens e exames.', icon: BookOpen, action: onLibrary },
    { title: 'ECG e Holter', note: 'Interprete traçados e confira sua resposta.', icon: Activity, action: onEcg },
    { title: 'Ecocardiografia', note: 'Posicione o transdutor e veja o cine.', icon: Waves, action: onEcho },
    { title: 'Atlas 3D', note: 'Explore estruturas e sistemas do corpo.', icon: Layers, action: onAtlas },
    { title: 'Imagens e exames', note: 'Explore tomografia, ressonância e outras imagens.', icon: ScanLine, action: onImaging },
    { title: 'Revisar meus erros', note: 'Abra sua fila de revisão.', icon: ListChecks, action: onReview },
  ];
  return (
    <section className="study-home" aria-labelledby="study-home-title">
      <header className="study-home-intro">
        <p className="study-home-eyebrow">MAPA CLÍNICO · ESTUDO INTERATIVO</p>
        <h1 id="study-home-title">O que vamos estudar?</h1>
        <p>Escolha um caso por especialidade ou vá direto para o exame que quer praticar.</p>
      </header>

      <Suspense fallback={<p role="status">Carregando áreas dos casos…</p>}>
        <HomeCasePicker area={area} setArea={setArea} onStart={onPlantao} />
      </Suspense>

      {progress === 'in-progress' && <article className="study-home-case" aria-labelledby="study-home-case-title">
        <span className="study-home-icon" aria-hidden="true"><CalendarCheck /></span>
        <div className="study-home-case-copy">
          <p className="study-home-eyebrow">CONTINUE DE ONDE PAROU</p>
          <h2 id="study-home-case-title">AVC: da tomografia à anatomia</h2>
        </div>
        <button className="study-home-primary" type="button" onClick={onCase}>
          Continuar caso <ArrowRight aria-hidden="true" />
        </button>
      </article>}

      <button className="study-home-shortcut study-home-semester" type="button" onClick={onSemester}>
        <span className="study-home-icon" aria-hidden="true"><BookOpen /></span>
        <span><strong>Estudar por áreas · 5º período</strong><small>Aprenda um tema e resolva um caso no mesmo lugar.</small></span>
        <ArrowRight aria-hidden="true" />
      </button>

      <div className="study-home-actions" aria-label="Escolher o que estudar">
        {shortcuts.map(({ title, note, icon: Icon, action }) => (
          <button className="study-home-shortcut" type="button" key={title} onClick={action}>
            <span className="study-home-icon" aria-hidden="true"><Icon /></span>
            <span><strong>{title}</strong><small>{note}</small></span>
          </button>
        ))}
      </div>
      {progress === 'complete' && <button className="study-home-shortcut" type="button" onClick={onCase}>
        <CalendarCheck aria-hidden="true" /><span><strong>Ver conclusão</strong><small>Caso integrado de AVC.</small></span>
      </button>}
    </section>
  );
}
