import { useState } from 'react';
import benchmark from './blood-evidence.json';

const choices: Record<string, string> = {
  gallstone: 'Cálculos biliares',
  cholecystitis: 'Colecistite aguda',
  polyp: 'Pólipo da vesícula',
  'lung-cancer': 'Câncer de pulmão · lobectomia',
  'lung-nodule': 'Nódulo pulmonar solitário · ressecção em cunha',
};

export default function BloodEvidence({ procedure }: { procedure: string }) {
  const [selected, choose] = useState('');
  const groups = benchmark.groups.filter((row) =>
    procedure === 'Colecistectomia'
      ? row.procedure === 'Cholecystectomy'
      : procedure === 'Ressecção pulmonar' && row.procedure.startsWith('Lung '),
  );
  const group = groups.find((g) => g.id === selected);
  const fmt = (v: number) =>
    v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  if (!groups.length)
    return (
      <output>
        Sem grupo comparável avaliado para{' '}
        {procedure.toLocaleLowerCase('pt-BR')}. A projeção abaixo só mantém o
        ritmo informado.
      </output>
    );
  return (
    <div className="blood-evidence">
      <label>
        Comparar com operações por vídeo
        <select value={selected} onChange={(e) => choose(e.target.value)}>
          <option value="">Selecione o grupo clínico</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {choices[g.id]}
            </option>
          ))}
        </select>
      </label>
      {group && (
        <div aria-live="polite">
          <strong>
            Perda final registrada · mediana de {fmt(group.quartiles[1])} mL
          </strong>
          <p>
            Os 50% centrais ficaram entre {fmt(group.quartiles[0])} e{' '}
            {fmt(group.quartiles[2])} mL.
          </p>
          <small>
            {group.n} de {group.eligible} operações incluídas, de{' '}
            {group.patients} pacientes. Em {group.missing} operações faltou a
            estimativa de perda. Essa ausência pode distorcer a comparação.
          </small>
          <details>
            <summary>Qual método errou menos?</summary>
            <p>
              Erro absoluto médio em relação à estimativa final registrada.
              Quanto menor, melhor.
            </p>
            <dl>
              {[
                'Procedimento',
                'Com diagnóstico',
                'Com diagnóstico, idade, sexo e peso',
              ].map((label, i) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{fmt(group.mae[i])} mL</dd>
                </div>
              ))}
            </dl>
            <p>
              {group.mae[1] < group.mae[0]
                ? 'Neste grupo, a mediana por diagnóstico reduziu o erro observado.'
                : 'Neste grupo, incluir o diagnóstico não reduziu o erro observado.'}{' '}
              O perfil pessoal teve erro{' '}
              {group.mae[2] < group.mae[0] ? 'menor' : 'maior ou igual'} em
              relação ao procedimento sozinho e{' '}
              {group.mae[2] < group.mae[1] ? 'menor' : 'maior ou igual'} em
              relação ao procedimento com diagnóstico. Diferenças nesta amostra
              não garantem melhora em outros pacientes.
            </p>
            <small>
              Validação interna exploratória. Para cada cirurgia, excluímos todo
              o histórico daquele paciente antes de calcular as medianas. O
              terceiro método usou os 15 perfis mais próximos no mesmo grupo.
              Resultados de um único hospital sul-coreano, sem validação externa
              no Brasil.
            </small>
          </details>
        </div>
      )}
      <small>
        Dados agregados do{' '}
        <a
          href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9178032/"
          target="_blank"
          rel="noreferrer"
        >
          VitalDB · Lee et al.
        </a>{' '}
        ·{' '}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY 4.0
        </a>
        . Use para discutir incerteza. A comparação não prevê a perda individual
        nem valida o fluxo da animação.
      </small>
    </div>
  );
}
