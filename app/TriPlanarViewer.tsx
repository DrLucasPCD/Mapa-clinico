import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { DicomSeries } from './dicom';
import type { DicomSegment } from './dicom-seg';
import { pixelCenter, sliceFrame } from './patient-geometry';
import { cursorFromView, mprGeometry, regularVolumeGrid, viewDimensions, viewPixelIndex, viewSliceIndex, viewVoxel, type MprCursor, type MprView } from './mpr';
import { brushSpacing, lesionColor, type BrushPoint, type LesionSurface } from './lesion-mask';
import { useLesionStudy } from './useLesionStudy';
import LesionControls from './LesionControls';
import { canExportDicomSeg } from './dicom-seg-export';
import AcquisitionPrecision from './AcquisitionPrecision';
import { representativeLesionVoxel } from './acquired-planes';
import { useDicomReference, type DicomReferenceSurface } from './useDicomReference';

type Props = {
  spatialView?: ReactNode;
  nativeReference?: DicomSegment;
  fromSpl?: boolean;
  series: DicomSeries;
  slice: number;
  windowCenter: number;
  windowWidth: number;
  onSlice: (index: number) => void;
  onPatientPoint: (point: number[]) => void;
  onCursorChange: (point: number[]) => void;
  onLesionSurface?: (series: DicomSeries, surface: LesionSurface | null) => void;
  onReferenceSurface?: (series: DicomSeries, reference: DicomReferenceSurface | null) => void;
  onActivePlane?: (view: MprView) => void;
  activePlane?: MprView;
  initialPosition?: Pick<MprCursor, 'row' | 'column'>;
};

const views: MprView[] = ['source', 'row', 'column'];
const axisLabels = (direction: readonly number[], sign = 1) =>
  direction.map((value, index) => ({ value: value * sign, index })).filter(({ value }) => Math.abs(value) >= .15)
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .map(({ value, index }) => value > 0 ? 'LPS'[index] : 'RAI'[index]).join('');
type MeasurePoint = { view: MprView; index: number; x: number; y: number; patient: number[] };
type Stroke = { pointerId: number; view: MprView; cursor: MprCursor; points: BrushPoint[] };
const relativePoint = (event: MouseEvent<HTMLCanvasElement>) => {
  const bounds = event.currentTarget.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  return { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height };
};

export default function TriPlanarViewer({ series, slice, windowCenter, windowWidth, onSlice, onPatientPoint, onCursorChange, spatialView, onLesionSurface, onReferenceSurface, activePlane = 'source', onActivePlane, initialPosition, nativeReference, fromSpl }: Props) {
  const safeSlice = Math.max(0, Math.min(series.slices.length - 1, slice));
  const ultrasound = series.modality === 'US';
  const geometry = useMemo(() => {
    const aligned = ultrasound ? null : mprGeometry(series);
    if (aligned || (!onLesionSurface && !ultrasound)) return aligned;
    const grid = regularVolumeGrid(series);
    return grid && { stepMm: grid.stepMm, labels: { source: 'Plano de aquisição', row: 'Ortogonal 1', column: 'Ortogonal 2' } };
  }, [series, onLesionSurface, ultrasound]);
  const frame = useMemo(() => sliceFrame(series.slices[0]), [series]);
  const exportable = useMemo(() => Boolean(onLesionSurface && canExportDicomSeg(series)), [series, onLesionSurface]);
  const study = useLesionStudy(series, Boolean(geometry && onLesionSurface), onLesionSurface);
  const { mask, shown, tool } = study;
  const reference = useDicomReference(series, Boolean(geometry && onReferenceSurface), onReferenceSurface, nativeReference);
  const drawing = useRef<Stroke | null>(null);
  const [trail, setTrail] = useState<Stroke | null>(null);
  const [position, setPosition] = useState(() => initialPosition ?? { column: Math.floor(series.columns / 2), row: Math.floor(series.rows / 2) });
  const cursor = useMemo<MprCursor>(() => ({
    column: Math.min(series.columns - 1, position.column),
    row: Math.min(series.rows - 1, position.row),
    slice: safeSlice,
  }), [position, safeSlice, series.columns, series.rows]);
  const [measureMode, setMeasureMode] = useState(false);
  const [measureStart, setMeasureStart] = useState<MeasurePoint | null>(null);
  const [measureEnd, setMeasureEnd] = useState<MeasurePoint | null>(null);
  const canvases = useRef<Record<MprView, HTMLCanvasElement | null>>({ source: null, row: null, column: null });
  useEffect(() => {
    const frame = series.slices[cursor.slice];
    if (!frame) return;
    const point = pixelCenter(frame,cursor.row,cursor.column);
    if (point) onCursorChange(point);
  }, [series,cursor,onCursorChange]);

  useEffect(() => {
    if (!geometry) return;
    for (const view of views) {
      const canvas = canvases.current[view];
      if (!canvas) continue;
      const size = viewDimensions(series, view);
      canvas.width = size.width; canvas.height = size.height;
      const context = canvas.getContext('2d');
      if (!context) continue;
      const image = context.createImageData(size.width, size.height);
      const low = windowCenter - windowWidth / 2;
      for (let y = 0; y < size.height; y++) for (let x = 0; x < size.width; x++) {
        const value = viewVoxel(series, view, cursor, x, y);
        let gray = Math.max(0, Math.min(255, Math.round((value - low) / windowWidth * 255)));
        if (series.slices[0].invert) gray = 255 - gray;
        const offset = (y * size.width + x) * 4;
        const z=viewSliceIndex(view, cursor, y), pixel=viewPixelIndex(series.columns,view,cursor,x,y);
        const marked = shown && mask.get(z)?.[pixel];
        const organ=reference.selected?.mask.get(z)?.[pixel];
        image.data[offset] = marked ? gray * .53 + 255 * .47 : organ ? gray*.5+45 : gray;
        image.data[offset + 1] = marked ? gray * .53 + 155 * .47 : organ ? gray*.5+115 : gray;
        image.data[offset + 2] = marked ? gray * .53 + 83 * .47 : organ ? gray*.5+60 : gray;
        image.data[offset + 3] = 255;
      }
      context.putImageData(image, 0, 0);
      const cross = view === 'source' ? [cursor.column, cursor.row] : view === 'row' ? [cursor.column, cursor.slice] : [cursor.row, cursor.slice];
      context.strokeStyle = '#19f4f4'; context.lineWidth = Math.max(.5, size.width / 450);
      context.beginPath(); context.moveTo(cross[0] + .5, 0); context.lineTo(cross[0] + .5, size.height);
      context.moveTo(0, cross[1] + .5); context.lineTo(size.width, cross[1] + .5); context.stroke();
      if (measureStart?.view === view) {
        const startX = measureStart.x * size.width, startY = measureStart.y * size.height;
        context.fillStyle = '#ffe06d'; context.strokeStyle = '#ffe06d'; context.lineWidth = Math.max(1, size.width / 300);
        context.beginPath(); context.arc(startX, startY, Math.max(2, size.width / 130), 0, 2 * Math.PI); context.fill();
        if (measureEnd?.view === view) {
          const endX = measureEnd.x * size.width, endY = measureEnd.y * size.height;
          context.beginPath(); context.moveTo(startX, startY); context.lineTo(endX, endY); context.stroke();
          context.beginPath(); context.arc(endX, endY, Math.max(2, size.width / 130), 0, 2 * Math.PI); context.fill();
        }
      }
    }
  }, [cursor, geometry, mask, reference.selected, shown, measureEnd, measureStart, series, windowCenter, windowWidth]);

  const select = (view: MprView, event: MouseEvent<HTMLCanvasElement>) => {
    if (tool !== 'navigate') return;
    const position = relativePoint(event);
    if (!position) return;
    const { x, y } = position;
    onActivePlane?.(view);
    const next = cursorFromView(series, view, cursor, x, y);
    setPosition({ row: next.row, column: next.column }); onSlice(next.slice);
    const point = pixelCenter(series.slices[next.slice], next.row, next.column);
    if (point) {
      onPatientPoint(point);
      if (measureMode) {
        const mark = { view, index: view === 'source' ? next.slice : view === 'row' ? next.row : next.column, x, y, patient: point };
        if (!measureStart || measureEnd || measureStart.view !== view || measureStart.index !== mark.index) { setMeasureStart(mark); setMeasureEnd(null); }
        else setMeasureEnd(mark);
      }
    }
  };
  const brushPoint = (view: MprView, event: PointerEvent<HTMLCanvasElement>) => {
    const position = relativePoint(event);
    if (!position) return null;
    const size = viewDimensions(series, view);
    return {
      x: Math.max(0, Math.min(size.width - 1, Math.floor(position.x * size.width))),
      y: Math.max(0, Math.min(size.height - 1, Math.floor(position.y * size.height))),
    };
  };
  const beginStroke = (view: MprView, event: PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'navigate' || study.importing || study.exporting || event.button !== 0 || drawing.current) return;
    const point = brushPoint(view, event);
    if (!point) return;
    onActivePlane?.(view);
    event.currentTarget.setPointerCapture(event.pointerId);
    setMeasureMode(false); setMeasureStart(null); setMeasureEnd(null);
    drawing.current = { view, cursor, pointerId: event.pointerId, points: [point] };
    setTrail(drawing.current);
  };
  const extendStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    const active = drawing.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const point = brushPoint(active.view, event), last = active.points.at(-1);
    if (!point || (point.x === last?.x && point.y === last?.y)) return;
    active.points.push(point);
    setTrail({ ...active });
  };
  const endStroke = (event: PointerEvent<HTMLCanvasElement>, commit: boolean) => {
    const active = drawing.current;
    if (!active || active.pointerId !== event.pointerId) return;
    drawing.current = null; setTrail(null);
    if (!commit || !geometry) return;
    const last = brushPoint(active.view, event);
    if (last) active.points.push(last);
    study.stroke(active.view, active.cursor, active.points, geometry.stepMm);
  };
  useEffect(() => {
    if (!geometry) return;
    const listeners: Array<[HTMLCanvasElement, (event: WheelEvent) => void]> = [];
    for (const view of views) {
      const canvas = canvases.current[view];
      if (!canvas) continue;
      const navigate = (event: WheelEvent) => {
        event.preventDefault();
        event.stopPropagation();
        const delta = event.deltaY || event.deltaX;
        if (!delta || drawing.current) return;
        onActivePlane?.(view);
        if (measureMode) { setMeasureStart(null); setMeasureEnd(null); }
        const step = delta > 0 ? 1 : -1;
        const next = {
          slice: view === 'source' ? Math.max(0, Math.min(series.slices.length - 1, cursor.slice + step)) : cursor.slice,
          row: view === 'row' ? Math.max(0, Math.min(series.rows - 1, cursor.row + step)) : cursor.row,
          column: view === 'column' ? Math.max(0, Math.min(series.columns - 1, cursor.column + step)) : cursor.column,
        };
        setPosition({ row: next.row, column: next.column });
        onSlice(next.slice);
        const point = pixelCenter(series.slices[next.slice], next.row, next.column);
        if (point) onPatientPoint(point);
      };
      canvas.addEventListener('wheel', navigate, { passive: false });
      listeners.push([canvas, navigate]);
    }
    return () => listeners.forEach(([canvas, navigate]) => canvas.removeEventListener('wheel', navigate));
  }, [cursor, geometry, measureMode, onActivePlane, onPatientPoint, onSlice, series]);

  const focusAcquired = (index: number) => {
    onActivePlane?.('source'); onSlice(index); setMeasureStart(null); setMeasureEnd(null);
    const point = pixelCenter(series.slices[index], cursor.row, cursor.column);
    if (point) onPatientPoint(point);
  };
  const focusLesion = () => {
    const voxel = representativeLesionVoxel(mask, series);
    if (!voxel) return;
    study.setTool('navigate'); study.setShown(true);
    setMeasureMode(false); setMeasureStart(null); setMeasureEnd(null);
    setPosition({ row: voxel.row, column: voxel.column });
    onActivePlane?.('source'); onSlice(voxel.slice);
    const point = pixelCenter(series.slices[voxel.slice], voxel.row, voxel.column);
    if (point) onPatientPoint(point);
  };
  if (!geometry) return <>{!ultrasound && <AcquisitionPrecision series={series} index={safeSlice} onSlice={focusAcquired} mpr={false} />}<p className="plane-status">Reconstruções ortogonais indisponíveis: a série precisa de ao menos dois cortes paralelos, regulares e com geometria DICOM completa.</p>{spatialView}</>;
  const first = series.slices[0];
  const ratios: Record<MprView, number> = {
    source: series.columns * first.pixelSpacing![1] / (series.rows * first.pixelSpacing![0]),
    row: series.columns * first.pixelSpacing![1] / (series.slices.length * geometry.stepMm),
    column: series.rows * first.pixelSpacing![0] / (series.slices.length * geometry.stepMm),
  };
  const distance = measureStart && measureEnd ? Math.hypot(...measureStart.patient.map((value, index) => value - measureEnd.patient[index])) : null;
  const location = pixelCenter(series.slices[cursor.slice], cursor.row, cursor.column);
  return <section className="mpr-viewer" aria-label="Reconstruções multiplanares sincronizadas">
    <header><small>RECONSTRUÇÃO MULTIPLANAR</small><h3>Três planos sincronizados</h3><p>Clique para mover a mira. Role o mouse sobre uma imagem para navegar pelos cortes daquele plano; as três vistas e o volume 3D acompanham.</p></header>
    {!ultrasound ? <AcquisitionPrecision series={series} index={safeSlice} location={location} onSlice={focusAcquired} format={fromSpl?"NRRD":"DICOM"} mpr />
      : location && <div className="mpr-coordinate"><strong>Mira no volume</strong>{location.map((value, i) => <span key={i}>{'XYZ'[i]} {value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mm</span>)}</div>}
    <div className="mpr-measure-tools"><button aria-pressed={measureMode && tool === 'navigate'} onClick={() => { study.setTool('navigate'); setMeasureMode(value => tool !== 'navigate' || !value); setMeasureStart(null); setMeasureEnd(null); }}>{measureMode && tool === 'navigate' ? '✓ Medir distância' : 'Medir distância'}</button>{measureStart && <button onClick={() => { setMeasureStart(null); setMeasureEnd(null); }}>Limpar medida</button>}<output>{distance !== null ? `${distance.toFixed(1)} mm entre os pontos` : measureMode && tool === 'navigate' ? 'Clique em dois pontos no mesmo plano.' : fromSpl ? 'Grade NRRD em milímetros.' : 'Geometria DICOM em milímetros.'}</output></div>
    {onLesionSurface && <LesionControls study={study} slice={safeSlice} total={series.slices.length} canExport={exportable}
      onSlice={focusAcquired} onFocus={focusLesion} />}
    {onReferenceSurface && !fromSpl && <details className="acquisition-precision">
      <summary>Órgão ou estrutura segmentada no exame</summary>
      <p>Importe uma máscara DICOM SEG binária feita a partir desta mesma série. O órgão e a lesão usam as coordenadas da aquisição; não é o atlas genérico.</p>
      <div className="image-tools">
        <label className="lesion-upload">
          {reference.loading ? 'Verificando máscara anatômica…' : 'Importar DICOM SEG do órgão'}
          <input type="file" aria-label="Importar máscara DICOM SEG do órgão" disabled={reference.loading}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              if (file) void reference.importFile(file);
              event.currentTarget.value = '';
            }} />
        </label>
        {reference.segments.length > 0 && <>
          <label>Estrutura de referência
            <select value={reference.index} onChange={event => reference.setIndex(event.currentTarget.value)} disabled={reference.loading}>
              <option value="">Ocultar</option>
              {reference.segments.map(({ id, label }, i) => <option key={id} value={i}>{label}</option>)}
            </select>
          </label>
          <button onClick={reference.clear} disabled={reference.loading}>Remover máscara do órgão</button>
        </>}
      </div>
      {reference.reconstructing && <p role="status">Reconstruindo referência no espaço do exame…</p>}
      {reference.error && <p role="alert">{reference.error}</p>}
      <small>O app não detecta órgãos nem lesões automaticamente. O resultado depende da máscara usada e da resolução original.</small>
    </details>}
    {fromSpl&&reference.reconstructing&&<p role="status">Reconstruindo a superfície dos rótulos SPL…</p>}
    {fromSpl&&reference.error&&<p role="alert">{reference.error}</p>}
    <div className="mpr-grid">{views.map(view => {
      const size = viewDimensions(series, view);
      const [dx, dy] = brushSpacing(series, view, geometry.stepMm);
      const stroke = trail?.view === view ? trail.points : null;
      const horizontal = view === 'column' ? frame?.columnDirection : frame?.rowDirection;
      const vertical = view === 'source' ? frame?.columnDirection : frame?.normal;
      return <figure key={view} className={activePlane === view ? 'mpr-active-plane' : undefined}>
        <div className="mpr-image" style={{ aspectRatio: ratios[view], width: `min(100%, calc(var(--mpr-max-height, 260px) * ${ratios[view]}))` }}>
          <canvas ref={node => { canvases.current[view] = node; }} onClick={event => select(view, event)}
            onPointerDown={event => beginStroke(view, event)} onPointerMove={extendStroke}
            onPointerUp={event => endStroke(event, true)} onPointerCancel={event => endStroke(event, false)}
            onLostPointerCapture={event => endStroke(event, false)}
            style={tool === 'navigate' ? undefined : { touchAction: 'none' }}
            aria-label={`Reconstrução ${geometry.labels[view]}. Role para navegar pelos cortes.`} />
          {!ultrasound && horizontal && vertical && <>
            <span className="mpr-orientation left" aria-hidden="true">{axisLabels(horizontal, -1)}</span>
            <span className="mpr-orientation right" aria-hidden="true">{axisLabels(horizontal)}</span>
            <span className="mpr-orientation top" aria-hidden="true">{axisLabels(vertical, -1)}</span>
            <span className="mpr-orientation bottom" aria-hidden="true">{axisLabels(vertical)}</span>
          </>}
          {stroke && <svg className="lesion-preview" aria-hidden="true" viewBox={`0 0 ${size.width * dx} ${size.height * dy}`}>
            <polyline points={stroke.map(({ x, y }) => `${(x + .5) * dx},${(y + .5) * dy}`).join(' ')}
              fill="none" stroke={tool === 'paint' ? lesionColor : '#d3f9ff'} strokeWidth={study.radius * 2} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={(stroke[0].x + .5) * dx} cy={(stroke[0].y + .5) * dy} r={study.radius} fill={tool === 'paint' ? lesionColor : '#d3f9ff'} />
          </svg>}
        </div>
        <figcaption>{geometry.labels[view]} · {view === 'source' ? 'adquirida' : 'reconstruída'}</figcaption>
      </figure>;
    })}{spatialView && <div className="mpr-spatial"><div className="spatial-heading">Espaço do exame · 3D</div>{spatialView}</div>}</div>
    <small>As imagens usam o espaçamento físico dos voxels da série.</small>
  </section>;
}
