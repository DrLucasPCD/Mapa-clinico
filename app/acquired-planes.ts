import type { DicomSeries } from './dicom';
import type { LesionMask } from './lesion-mask';
import type { MprCursor } from './mpr';
import { sliceFrame } from './patient-geometry';

const dot = (a: readonly number[], b: readonly number[]) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Offset along the acquisition normal, not patient z or SliceThickness. */
export function acquiredPlaneOffsets(series: DicomSeries): number[] | null {
  const first = series.slices[0] && sliceFrame(series.slices[0]);
  if (!first) return null;
  const offsets: number[] = [];
  for (const item of series.slices) {
    const frame = sliceFrame(item);
    if (!frame || dot(frame.normal, first.normal) < .9999) return null;
    const offset = dot(frame.origin.map((value, i) => value - first.origin[i]), first.normal);
    if (offsets.length && offset <= offsets[offsets.length - 1]) return null;
    offsets.push(offset);
  }
  return offsets;
}

export function nearestAcquiredPlane(offsets: readonly number[], offset: number): number | null {
  if (!offsets.length || !Number.isFinite(offset) || offset < offsets[0] || offset > offsets[offsets.length - 1]) return null;
  let low = 0, high = offsets.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (offsets[mid] < offset) low = mid + 1;
    else high = mid;
  }
  return low > 0 && offset - offsets[low - 1] <= offsets[low] - offset ? low - 1 : low;
}

/** Return an actual marked voxel, never an averaged point outside the mask. */
export function representativeLesionVoxel(mask: LesionMask, series: DicomSeries): MprCursor | null {
  const slices = [...mask.keys()].filter(index => Number.isInteger(index) && index >= 0 && index < series.slices.length && mask.get(index)?.length === series.rows * series.columns).sort((a, b) => a - b);
  const center = (slices[0] + slices[slices.length - 1]) / 2;
  slices.sort((a, b) => Math.abs(a - center) - Math.abs(b - center) || a - b);
  for (const slice of slices) {
    const values = mask.get(slice)!;
    let rows = 0, columns = 0, count = 0;
    for (let i = 0; i < values.length; i++) {
      if (!values[i]) continue;
      rows += Math.floor(i / series.columns);
      columns += i % series.columns;
      count += 1;
    }
    if (!count) continue;
    let best = 0, distance = Infinity;
    for (let i = 0; i < values.length; i++) {
      if (!values[i]) continue;
      const row = Math.floor(i / series.columns), column = i % series.columns;
      const d = (row - rows / count) ** 2 + (column - columns / count) ** 2;
      if (d < distance) { best = i; distance = d; }
    }
    return { slice, row: Math.floor(best / series.columns), column: best % series.columns };
  }
  return null;
}
