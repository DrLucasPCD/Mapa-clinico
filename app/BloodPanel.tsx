import { useState } from 'react';
import BloodEvidence from './BloodEvidence';
import { bloodEstimate } from './blood-estimate';
import type { Field } from './dissection';
const exercises = {
  abdomen: ['Abdome', 'Colecistectomia', 'Laparotomia'],
  chest: ['Tórax', 'Toracotomia', 'Ressecção pulmonar'],
  hand: ['Mão direita', 'Fixação de metacarpo', 'Reparo de tendão'],
};
const labels = {
  age: 'Idade (anos)',
  kg: 'Peso (kg)',
  cm: 'Altura (cm)',
  suction: 'Aspirado (mL)',
  irrigation: 'Irrigação (mL)',
  wet: 'Compressas usadas (g)',
  dry: 'Compressas secas (g)',
  minutes: 'Tempo medido (min)',
  remaining: 'Tempo adicional (min)',
};
export default function BloodPanel({
  field,
  title,
  female,
}: {
  field: Field;
  title: string;
  female: boolean;
}) {
  const [sex, setSex] = useState(female);
  const [region, ...types] = exercises[field];
  const [type, change] = useState(types[0]);
  const [values, set] = useState<Record<string, string>>({});
  const result = bloodEstimate(
    sex,
    Object.fromEntries(
      Object.entries(values).map(([k, v]) => [k, v === '' ? NaN : Number(v)]),
    ),
  );
  const format = (v: number) =>
    v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return (
    <details className="blood-panel" open>
      <summary>Perda sanguínea · exercício</summary>
      <p>
        {region} · {type} · Contexto em estudo: {title}
      </p>
      <small>
        Exercício independente do diagnóstico. Use apenas dados fictícios de
        adultos, fora da gestação. O exemplo não usa as imagens do caso.
      </small>
      <Reasoning key={type} apply={set} />
      <div className="dl-fields">
        <label>
          Procedimento
          <select
            value={type}
            onChange={(e) => {
              change(e.target.value);
              set({});
            }}
          >
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Sexo na equação
          <select
            value={sex ? 'F' : 'M'}
            onChange={(e) => setSex(e.target.value === 'F')}
          >
            <option value="M">Masculino</option>
            <option value="F">Feminino</option>
          </select>
        </label>
        <BloodEvidence key={type} procedure={type} />
        {Object.entries(labels).map(([id, text]) => (
          <label key={id}>
            {text}
            <input
              type="number"
              min="0"
              step="any"
              value={values[id] ?? ''}
              onChange={(e) => set({ ...values, [id]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <button
        onClick={() =>
          set({
            age: '42',
            kg: '70',
            cm: '170',
            suction: '230',
            irrigation: '150',
            wet: '90',
            dry: '40',
            minutes: '30',
            remaining: '15',
          })
        }
      >
        Usar exemplo fictício
      </button>
      <output>
        {result ? (
          <>
            <strong>
              Perda estimada · {format(result.loss)} mL (
              {format(result.percent)}%)
            </strong>
            <br />
            Volemia estimada · {format(result.volume)} mL
            <br />
            Cenário hipotético. Se o ritmo médio persistisse por mais {values.remaining} min, o
            total seria {format(result.projected)} mL.
          </>
        ) : (
          'Complete ou revise os valores. O aspirado deve cobrir a irrigação, o peso úmido deve cobrir o seco e o tempo medido precisa ser positivo.'
        )}
      </output>
      <small>
        Volemia por{' '}
        <a
          href="https://www.ncbi.nlm.nih.gov/books/NBK526077/"
          target="_blank"
          rel="noreferrer"
        >
          Nadler
        </a>{' '}
        com altura, peso e sexo. Idade limitada a adultos neste exercício.{' '}
        <a
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11977757/"
          target="_blank"
          rel="noreferrer"
        >
          Balanço aproximado
        </a>{' '}
        do aspirado e das compressas (1 g ≈ 1 mL). Outros fluidos e perdas não
        coletadas podem distorcer o resultado. Caso, região e cirurgia
        identificam o exercício. Nenhum fator de risco é inferido deles ou da
        animação. Sem uso para decisões clínicas.
      </small>
    </details>
  );
}

const snapshots = [
  {
    time: 0,
    pulse: 82,
    bp: '119/75',
    suction: 0,
    irrigation: 0,
    wet: 0,
    dry: 0,
  },
  {
    time: 15,
    pulse: 88,
    bp: '116/72',
    suction: 230,
    irrigation: 150,
    wet: 90,
    dry: 40,
  },
  {
    time: 30,
    pulse: 110,
    bp: '98/63',
    suction: 570,
    irrigation: 250,
    wet: 200,
    dry: 80,
  },
  {
    time: 45,
    pulse: 105,
    bp: '102/65',
    suction: 710,
    irrigation: 350,
    wet: 225,
    dry: 90,
  },
];
function Reasoning({
  apply,
}: {
  apply: (data: Record<string, string>) => void;
}) {
  const [step, setStep] = useState(1),
    [choice, answer] = useState<number>();
  const current = snapshots[step];
  const questions = [
    {
      q: 'Qual a perda acumulada aos 15 minutos?',
      options: ['230 mL', '130 mL', '80 mL'],
      correct: 1,
      why: 'Desconte 150 mL de irrigação dos 230 mL aspirados. Some 50 g líquidos nas compressas. A estimativa é 130 mL.',
    },
    {
      q: 'A perda aumentou em ritmo constante?',
      options: [
        'Acelerou no segundo intervalo',
        'Manteve o mesmo ritmo',
        'Diminuiu no segundo intervalo',
      ],
      correct: 0,
      why: 'Foram 130 mL no primeiro intervalo e mais 310 mL no segundo. A frequência subiu e a pressão caiu. A tendência merece reavaliação. Esses sinais sozinhos não identificam a causa.',
    },
    {
      q: 'O que mudou nos últimos 15 minutos?',
      options: [
        'A perda acumulada caiu',
        'A perda cessou',
        'O ritmo da perda diminuiu',
      ],
      correct: 2,
      why: 'A estimativa passou de 440 para 495 mL. O incremento de 55 mL mostra desaceleração. Projetar pela média anterior daria 660 mL. O ritmo pode mudar e a coleta pode ser incompleta.',
    },
  ][step - 1];
  function load(i: number) {
    const row = snapshots[i];
    apply({
      age: '42',
      kg: '70',
      cm: '170',
      minutes: String(row.time),
      remaining: '15',
      suction: String(row.suction),
      irrigation: String(row.irrigation),
      wet: String(row.wet),
      dry: String(row.dry),
    });
  }
  return (
    <details className="bleed-reason">
      <summary>Raciocínio clínico · 3 etapas</summary>
      <small>
        Vinheta fictícia independente. Dados cumulativos. Os sinais vitais são
        roteirizados.
      </small>
      <table>
        <thead>
          <tr>
            <th>Min</th>
            <th>FC</th>
            <th>PA</th>
            <th>Asp.</th>
            <th>Irr.</th>
            <th>Gaze*</th>
          </tr>
        </thead>
        <tbody>
          {snapshots.slice(0, step + 1).map((x) => (
            <tr key={x.time}>
              <td>{x.time}</td>
              <td>{x.pulse}</td>
              <td>{x.bp}</td>
              <td>{x.suction}</td>
              <td>{x.irrigation}</td>
              <td>{x.wet - x.dry}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <small>
        FC em bpm, PA em mmHg, aspirado e irrigação em mL. *Massa líquida em g.
      </small>
      <strong>{questions.q}</strong>
      {questions.options.map((option, i) => (
        <button
          key={option}
          aria-pressed={choice === i}
          onClick={() => answer(i)}
        >
          {option}
        </button>
      ))}
      {choice !== undefined && (
        <>
          <p>
            {choice === questions.correct ? 'Correto. ' : 'Reveja os dados. '}
            {questions.why}
          </p>
          <button onClick={() => load(step)}>
            Usar valores de {current.time} min
          </button>
          <button
            onClick={() => {
              answer(undefined);
              setStep(step === 3 ? 1 : step + 1);
            }}
          >
            {step === 3 ? 'Recomeçar' : 'Avançar 15 min'}
          </button>
        </>
      )}
    </details>
  );
}
