// Adult educational example. The rate is an arithmetic extrapolation only.
// https://www.ncbi.nlm.nih.gov/books/NBK526077/
// https://pmc.ncbi.nlm.nih.gov/articles/PMC11977757/
export function bloodEstimate(female: boolean, data: Record<string, number>) {
  const { kg, cm, age, suction, irrigation, wet, dry, minutes, remaining } =
    data;
  if (
    ![kg, cm, age, suction, irrigation, wet, dry, minutes, remaining].every(
      (x) => Number.isFinite(x) && x >= 0,
    ) ||
    !Number.isInteger(age) ||
    age < 18 ||
    age > 100 ||
    kg < 30 ||
    kg > 180 ||
    cm < 120 ||
    cm > 220 ||
    suction < irrigation ||
    wet < dry ||
    minutes <= 0
  )
    return;
  const volume =
    1000 *
    (female
      ? 0.3561 * (cm / 100) ** 3 + 0.03308 * kg + 0.1833
      : 0.3669 * (cm / 100) ** 3 + 0.03219 * kg + 0.6041);
  const loss = suction - irrigation + wet - dry;
  const projected = loss + (loss / minutes) * remaining;
  if (!Number.isFinite(projected)) return;
  return { volume, loss, percent: (loss * 100) / volume, projected };
}
