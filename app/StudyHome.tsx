import { Activity, ArrowRight, BookOpen, Brain, ListChecks } from 'lucide-react';
import './study-home.css';
import type { IntegratedProgress } from './study-home-state';

type StudyHomeProps = {
  progress: IntegratedProgress;
  onCase: () => void;
  onEcg: () => void;
  onReview: () => void;
  onLibrary: () => void;
};

export default function StudyHome({ progress, onCase, onEcg, onReview, onLibrary }: StudyHomeProps) {
  return (
    <section className="study-home" aria-labelledby="study-home-title">
      <div className="study-home-intro">
        <p className="study-home-eyebrow">MAPA CLÍNICO · ESTUDO INTERATIVO</p>
        <h1 id="study-home-title">O que vamos estudar?</h1>
        <p>Comece por um caso ou pratique o que mais precisa revisar.</p>
      </div>

      <article className="study-home-case" aria-labelledby="study-home-case-title">
        <span className="study-home-icon" aria-hidden="true"><Brain /></span>
        <div className="study-home-case-copy">
          <p className="study-home-eyebrow">CASO INTEGRADO · NEUROLOGIA</p>
          <h2 id="study-home-case-title">AVC: da tomografia à anatomia</h2>
          <p>Leia a história, assinale o achado na TC e confira a região correspondente no modelo 3D.</p>
          {progress === 'in-progress' && <p className="study-home-resume">Você tem uma sessão de AVC salva neste navegador.</p>}
        </div>
        <button className="study-home-primary" type="button" onClick={onCase}>
          {progress === 'in-progress' ? 'Continuar de onde parei' : progress === 'complete' ? 'Ver conclusão' : 'Começar caso de AVC'} <ArrowRight aria-hidden="true" />
        </button>
      </article>

      <div className="study-home-actions">
        <button className="study-home-shortcut" type="button" onClick={onEcg}>
          <Activity aria-hidden="true" /><span><strong>ECG e Holter</strong><small>Aprenda a interpretar traçados e pratique.</small></span>
        </button>
        <button className="study-home-shortcut" type="button" onClick={onReview}>
          <ListChecks aria-hidden="true" /><span><strong>Revisar meus erros</strong><small>Abra sua fila de revisão.</small></span>
        </button>
        <button className="study-home-shortcut" type="button" onClick={onLibrary}>
          <BookOpen aria-hidden="true" /><span><strong>Biblioteca de casos</strong><small>Escolha outro caso para estudar.</small></span>
        </button>
      </div>
    </section>
  );
}
