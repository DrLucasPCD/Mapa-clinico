/** Reference atlas meshes are expressed in metres, not patient DICOM LPS. */
export type AtlasMetricPlane = 'axial' | 'coronal' | 'sagital';
export const atlasMetricPlanes = {
  axial: { axis: 'y', origin: 'inferior', destination: 'superior' },
  coronal: { axis: 'z', origin: 'posterior', destination: 'anterior' },
  sagital: { axis: 'x', origin: 'direito', destination: 'esquerdo' },
} as const;

export function atlasMetricRange(minMetres: number, maxMetres: number) {
  if (!Number.isFinite(minMetres) || !Number.isFinite(maxMetres) || maxMetres <= minMetres) return null;
  const lengthMm = (maxMetres - minMetres) * 1000;
  return { minMetres, maxMetres, lengthMm, lastStep: Math.ceil(lengthMm - 1e-9) };
}

export function atlasMetricCut(range: NonNullable<ReturnType<typeof atlasMetricRange>>, offsetMm: number) {
  const mm = Math.max(0, Math.min(range.lengthMm, Number.isFinite(offsetMm) ? Math.round(offsetMm) : 0));
  return { mm, metres: range.minMetres + mm / 1000 };
}
