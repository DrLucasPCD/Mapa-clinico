import { useEffect, useState } from 'react';
import type { DicomSeries } from './dicom';
import type { DicomSegment } from './dicom-seg';
import { maxMaskBytes, type LesionSurface } from './lesion-mask';
import { regularVolumeGrid } from './mpr';
import type { Point3 } from './patient-geometry';

export const referenceColor = '#72bc73';
export type DicomReferenceSurface = { label: string; surface: LesionSurface };

export function useDicomReference(
  series: DicomSeries,
  enabled: boolean,
  onSurface?: (series: DicomSeries, reference: DicomReferenceSurface | null) => void,
  nativeReference?: DicomSegment,
) {
  const [segments, setSegments] = useState<DicomSegment[]>([]);
  const [index, setIndex] = useState('0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState<{ segment: DicomSegment; error?: string } | null>(null);
  const selected = nativeReference ?? (index === '' ? undefined : segments[Number(index)]);
  const errorForSelected = completed?.segment === selected ? completed?.error : undefined;

  useEffect(() => {
    if (!enabled || !onSurface) return;
    onSurface(series, null);
    if (!selected) return;
    const grid = regularVolumeGrid(series);
    if (!grid) return;
    const { frame, stepMm } = grid;
    let worker: Worker | undefined;
    const fail = (error: string) => {
      setCompleted({ segment: selected, error });
      worker?.terminate();
    };
    try {
      worker = new Worker(new URL('./lesion-surface.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<{ surface?: LesionSurface; error?: string }>) => {
        const { surface, error } = event.data;
        if (!surface?.indices.length) { fail(error ?? 'A referência não tem superfície 3D disponível.'); return; }
        onSurface(series, { label: selected.label, surface });
        setCompleted({ segment: selected });
        worker?.terminate();
      };
      worker.onerror = () => fail('Falha ao reconstruir a referência 3D.');
      worker.postMessage({
        grid: {
          rows: series.rows,
          columns: series.columns,
          origins: series.slices.map(slice => slice.position!),
          columnVector: frame.rowDirection.map(value => value * frame.columnSpacing) as Point3,
          rowVector: frame.columnDirection.map(value => value * frame.rowSpacing) as Point3,
          normal: frame.normal,
          stepMm,
        },
        mask: selected.mask,
      });
    } catch {
      fail('Não foi possível iniciar a reconstrução local da referência.');
    }
    return () => worker?.terminate();
  }, [enabled, onSurface, selected, series]);

  async function importFile(file: File) {
    setLoading(true);
    setError('');
    try {
      const referenceBudget = maxMaskBytes / 2;
      if (file.size > referenceBudget / 8 + 4 * 1024 * 1024)
        throw new Error('O arquivo excede o limite local da referência anatômica.');
      const { parseDicomSeg } = await import('./dicom-seg');
      const imported = parseDicomSeg(new Uint8Array(await file.arrayBuffer()), series, referenceBudget);
      setSegments(imported);
      setIndex('0');
      setCompleted(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível importar a referência.');
    } finally {
      setLoading(false);
    }
  }
  return {
    segments, selected, index, setIndex, loading, error: error || errorForSelected,
    reconstructing: Boolean(selected && completed?.segment !== selected),
    importFile,
    clear: () => { setSegments([]); setCompleted(null); setIndex('0'); setError(''); },
  };
}
