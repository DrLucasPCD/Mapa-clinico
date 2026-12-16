import { useMemo, useState, type FormEvent } from 'react';
import type { DicomSeries } from './dicom';
import { acquiredPlaneOffsets, nearestAcquiredPlane } from './acquired-planes';
import { sliceFrame } from './patient-geometry';

const mm = (value: number) =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: 3 });

export default function AcquisitionPrecision({ series, index, location, onSlice, mpr, format="DICOM" }: {
  series: DicomSeries;
  index: number;
  location?: readonly number[];
  onSlice: (index: number) => void;
  mpr: boolean;
  format?: "DICOM" | "NRRD";
}) {
  const offsets = useMemo(() => acquiredPlaneOffsets(series), [series]);
  const frame = series.slices[index] && sliceFrame(series.slices[index]);
  const [requested, setRequested] = useState('');
  const [result, setResult] = useState('');
  if (!frame) return <p className="plane-status">Medição espacial indisponível: este corte não tem posição, orientação e espaçamento DICOM válidos.</p>;
  const fromFirst = offsets?.[index];
  const prev = offsets && index > 0 ? offsets[index] - offsets[index - 1] : null;
  const next = offsets && index < offsets.length - 1 ? offsets[index + 1] - offsets[index] : null;
  const last = offsets?.at(-1);
  const move = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!offsets || !requested.trim()) return;
    const normalized = requested.trim().replace(',', '.');
    const target = /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(normalized) ? Number(normalized) : NaN;
    const i = nearestAcquiredPlane(offsets, target);
    if (i === null) { setResult(`Digite uma distância entre 0 e ${mm(last!)} mm.`); return; }
    onSlice(i);
    setResult(`Corte ${i + 1}, a ${mm(offsets[i])} mm do primeiro (diferença de ${mm(Math.abs(offsets[i] - target))} mm).`);
  };
  return <section className="acquisition-precision" aria-label={`Geometria e escala ${format}`}>
    <strong>Escala da aquisição</strong>
    <div className="mpr-coordinate">
      <span>Entre linhas: {mm(frame.rowSpacing)} mm</span>
      <span>Entre colunas: {mm(frame.columnSpacing)} mm</span>
      {prev !== null && <span>Até o corte anterior: {mm(prev)} mm</span>}
      {next !== null && <span>Até o próximo corte: {mm(next)} mm</span>}
      {prev === null && next === null && <span>Distância entre cortes indisponível</span>}
      {fromFirst !== undefined && <span>Posição do corte: {mm(fromFirst)} mm do primeiro</span>}
    </div>
    <div className="mpr-coordinate">
      <strong>{location && mpr ? 'Mira no exame · LPS' : 'Origem do corte · LPS'}</strong>
      {(location ?? frame.origin).map((value, i) => <span key={i}>{'LPS'[i]} {mm(value)} mm</span>)}
      <span>Positivo: esquerda (L), posterior (P), superior (S).</span>
    </div>
    {offsets && offsets.length > 1 && <form className="image-tools acquisition-nav" onSubmit={move}>
      <label>Distância desde o primeiro corte (mm)
        <input inputMode="decimal" type="text" value={requested} onChange={event => setRequested(event.currentTarget.value)} placeholder={`0 a ${mm(last!)}`} required />
      </label>
      <button type="submit">Ir ao corte adquirido mais próximo</button>
    </form>}
    {result && <p role="status">{result}</p>}
    <small>Espaçamento entre centros de amostras, não espessura do corte nem garantia de resolução efetiva. A navegação não cria cortes intermediários.</small>
  </section>;
}
