import { useState } from 'react';
import { renalRisk } from './renal-risk';
const example = {
  age: '62',
  sex: 'M' as 'M' | 'F',
  egfr: '35',
  acr: '180',
  eligible: true,
};
const format = (value: number) =>
  value < 0.001
    ? '< 0,1%'
    : value > 0.999
      ? '> 99,9%'
      : value.toLocaleString('pt-BR', {
          style: 'percent',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });
export default function RenalRisk() {
  const [data, set] = useState(example);
  const result = renalRisk({
    ...data,
    age: Number(data.age),
    egfr: Number(data.egfr),
    acr: data.acr === '' ? NaN : Number(data.acr),
  });
  return (
    <div className="dl-renal">
      <strong>Estágio e risco · caso fictício</strong>
      <div className="dl-fields">
        <label>
          Idade (anos)
          <input
            type="number"
            min="18"
            max="100"
            value={data.age}
            onChange={(e) => set({ ...data, age: e.target.value })}
          />
        </label>
        <label>
          Sexo na equação
          <select
            value={data.sex}
            onChange={(e) =>
              set({ ...data, sex: e.target.value === 'M' ? 'M' : 'F' })
            }
          >
            <option value="M">Masculino</option>
            <option value="F">Feminino</option>
          </select>
        </label>
        <label>
          TFGe
          <input
            type="number"
            step="any"
            min="0"
            max="150"
            value={data.egfr}
            onChange={(e) => set({ ...data, egfr: e.target.value })}
          />
        </label>
        <label>
          RAC (mg/g)
          <input
            type="number"
            step="any"
            min="0"
            max="10000"
            value={data.acr}
            onChange={(e) => set({ ...data, acr: e.target.value })}
          />
        </label>
      </div>
      <small>
        TFGe em mL/min/1,73 m². RAC é a relação albumina/creatinina urinária.
      </small>
      <label className="dl-check">
        <input
          type="checkbox"
          checked={data.eligible}
          onChange={(e) => set({ ...data, eligible: e.target.checked })}
        />
        DRC confirmada há pelo menos 3 meses, quadro estável, sem diálise ou
        transplante.
      </label>
      <div className="dl-rule" aria-live="polite">
        {result.category && (
          <strong>{result.category} · causa a investigar</strong>
        )}
        {result.unavailable ? (
          <p>{result.unavailable}</p>
        ) : (
          result.two !== undefined &&
          result.five !== undefined && (
            <>
              <p>Risco estimado de precisar de diálise ou transplante</p>
              <div className="dl-fields">
                <b>2 anos · {format(result.two)}</b>
                <b>5 anos · {format(result.five)}</b>
              </div>
            </>
          )
        )}
      </div>
      <small>
        KFRE de quatro variáveis, calibrada para fora da América do Norte. A
        precisão pode variar na população brasileira. O aspecto 3D não entra no
        cálculo.
      </small>
      <button className="dl-link" onClick={() => set(example)}>
        Restaurar exemplo
      </button>
      <a
        href="https://doi.org/10.1136/bmjopen-2025-114382"
        target="_blank"
        rel="noreferrer"
      >
        Equação KFRE · apêndice 2
      </a>
      <a
        href="https://www.kidney.org/how-to-classify-ckd"
        target="_blank"
        rel="noreferrer"
      >
        Categorias G e A · NKF
      </a>
    </div>
  );
}
