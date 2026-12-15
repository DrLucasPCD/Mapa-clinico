export type RenalCase = {
  age: number;
  sex: 'M' | 'F';
  egfr: number;
  acr: number;
  eligible: boolean;
};
export function renalRisk({ age, sex, egfr, acr, eligible }: RenalCase) {
  if (!eligible)
    return {
      unavailable:
        'É preciso confirmar cronicidade e condições de uso. Um exame isolado não estabelece doença renal crônica.',
    };
  if (
    !Number.isInteger(age) ||
    age < 18 ||
    age > 100 ||
    !['M', 'F'].includes(sex) ||
    !Number.isFinite(egfr) ||
    egfr <= 0 ||
    egfr > 150 ||
    !Number.isFinite(acr) ||
    acr < 0 ||
    acr > 10000
  )
    return {
      unavailable:
        'Revise os valores e as unidades. Limites deste exercício: idade de 18 a 100 anos, TFGe maior que 0 até 150 e RAC de 0 a 10.000.',
    };
  const stage =
    egfr >= 90
      ? 'G1'
      : egfr >= 60
        ? 'G2'
        : egfr >= 45
          ? 'G3a'
          : egfr >= 30
            ? 'G3b'
            : egfr >= 15
              ? 'G4'
              : 'G5';
  const albumin = acr < 30 ? 'A1' : acr <= 300 ? 'A2' : 'A3';
  const category = stage + ' · ' + albumin;
  if (egfr >= 60)
    return {
      category,
      unavailable:
        'KFRE fora do intervalo G3–G5. Em G1 ou G2, a doença renal crônica requer evidência de lesão renal persistente.',
    };
  if (!acr)
    return {
      category,
      unavailable:
        'O cálculo logarítmico requer uma RAC positiva quantificada.',
    };
  // Tangri et al., four-variable KFRE, non-North American recalibration.
  // ACR in mg/g. BMJ Open 2026, doi:10.1136/bmjopen-2025-114382, appendix 2.
  const index =
    -0.2201 * (age / 10 - 7.036) +
    0.2467 * (Number(sex === 'M') - 0.5642) -
    0.5567 * (egfr / 5 - 7.222) +
    0.451 * (Math.log(acr) - 5.137);
  const risk = (survival: number) =>
    -Math.expm1(Math.log(survival) * Math.exp(index));
  return { category, two: risk(0.9832), five: risk(0.9365) };
}
