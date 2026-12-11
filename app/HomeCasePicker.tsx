import { ArrowRight, Shuffle, Stethoscope } from 'lucide-react';
import { plantaoDisciplines } from './plantao-cases';

export default function HomeCasePicker({ area, setArea, onStart }: { area: string; setArea: (area: string) => void; onStart: (area: string, random: boolean) => void }) {
  return <section className="study-home-picker" aria-labelledby="study-home-picker-title">
    <div className="study-home-picker-header">
      <span className="study-home-icon" aria-hidden="true"><Stethoscope /></span>
      <div><h2 id="study-home-picker-title">Começar um caso clínico</h2>
        <p>Escolha uma área ou deixe o app sortear um caso do Plantão.</p></div>
    </div>
    <div className="study-home-picker-form">
      <label>Área do caso
        <select value={area} onChange={event => setArea(event.currentTarget.value)}>
          <option value="">Todas as áreas</option>
          {plantaoDisciplines.map(item => <option key={item}>{item}</option>)}
        </select>
      </label>
      <div className="study-home-picker-buttons">
        <button className="study-home-primary" type="button" onClick={() => onStart(area, false)}>
          Ver casos <ArrowRight aria-hidden="true" />
        </button>
        <button className="study-home-shortcut" type="button" onClick={() => onStart(area, true)}>
          <Shuffle aria-hidden="true" /> {area ? 'Sortear nesta área' : 'Sortear caso'}
        </button>
      </div>
    </div>
  </section>;
}
