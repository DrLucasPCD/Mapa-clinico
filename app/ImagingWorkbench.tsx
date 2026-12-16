import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { groupDicomSeries, parseDicomFiles, type DicomSeries, type Region } from './dicom';
import type { ClinicalCase } from './content';
import { atlasSliceForSequence, imageIntegration } from './image-integration';
import './study.css';
import { validateCtSegmentation } from './ct-segmentation';
import { pixelCenter, sliceFrame } from './patient-geometry';
import { correspondingCursor, mprGeometry, mprPlaneCorners, regularVolumeGrid, type MprCursor, type MprView } from './mpr';
import type { AtlasGuide } from './atlas-slice';
import type { LesionSurface } from './lesion-mask';
import type { DicomReferenceSurface } from './useDicomReference';
import { cardiacPhaseLabel, cineCandidates, createCardiacCine } from './cardiac-cine';
import LandmarkPanel from './LandmarkPanel';
import RadiologyStudyGuide from './RadiologyStudyGuide';
import CaseJourney from './CaseJourney';
import {splArchive,splSource,splLicense,splSize,splSegment,type SplExam} from './spl-reference';
import {representativeLesionVoxel} from './acquired-planes';
import type { OverlayClip, OverlaySystem } from './registered-overlay';

type AtlasPoint = {point:number[]; label:string; variant:'male'|'female'};
type Props = { onBackToAtlas?:()=>void; caseEmbedded?: boolean; atlasPoint?: AtlasPoint | null; modelVariant?: 'male'|'female'; dicomFiles?: string[]; casePreview?: ClinicalCase; period?: number; onLocateCase?: () => void; onSelectCase?: (id: string) => void; onFocusStructure?: (id: string, label: string) => void; onPreviewModality?: (modality: 'TC'|'RM'|'RX') => void; onSlice: (location: AtlasGuide | null) => void };
const CardiacCineViewer = lazy(() => import('./CardiacCineViewer'));
const PatientVolume = lazy(() => import('./PatientVolume'));
const PatientSlices = lazy(() => import('./PatientSlices'));
const TriPlanarViewer = lazy(() => import('./TriPlanarViewer'));
const MAX_DICOM_BYTES = 500 * 1024 * 1024;

function intensityRange(series: DicomSeries) {
  let low = Infinity, high = -Infinity;
  for (const slice of series.slices) for (const raw of slice.pixels) {
    const value = raw * slice.slope + slice.intercept;
    if (value < low) low = value;
    if (value > high) high = value;
  }
  return [low, high] as const;
}

export default function ImagingWorkbench({ onBackToAtlas, onSlice, dicomFiles, casePreview, period = 2, onLocateCase, onSelectCase, onFocusStructure, onPreviewModality, atlasPoint, modelVariant = 'male', caseEmbedded = false }: Props) {
  const [spl,setSpl]=useState<SplExam|null>(null);
  const [splId,setSplId]=useState(3);
  const [splCursor,setSplCursor]=useState<MprCursor>();
  const [series, setSeries] = useState<DicomSeries[]>([]);
  const [seriesIndex, setSeriesIndex] = useState(0);
  const [sliceIndex, setSliceIndex] = useState(0);
  const [region, setRegion] = useState<Region>('body');
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [seriesRevision, setSeriesRevision] = useState(0);
  const [center, setCenter] = useState<number | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const [threshold, setThreshold] = useState(300);
  const [surface, setSurface] = useState<{positions:Float32Array;indices:Uint32Array}|null>(null);
  const [segmenting, setSegmenting] = useState(false);
  const [segmentationError, setSegmentationError] = useState('');
  const [targetPixel, setTargetPixel] = useState<{slice:typeof selected; row:number;col:number}|null>(null);
  const [targetPoint, setTargetPoint] = useState<number[]|null>(null);
  const [mprPoint, setMprPoint] = useState<number[]|null>(null);
  const [transferred, setTransferred] = useState<{ series: DicomSeries; cursor: MprCursor | null } | null>(null);
  const [activePlane, setActivePlane] = useState<MprView>('source');
  const [lesion, setLesion] = useState<{ series: DicomSeries; surface: LesionSurface } | null>(null);
  const updateLesion = useCallback((source: DicomSeries, result: LesionSurface | null) =>
    setLesion(result ? { series: source, surface: result } : null), []);
  const [organReference, setOrganReference] = useState<{ series: DicomSeries; reference: DicomReferenceSurface } | null>(null);
  const updateOrganReference = useCallback((source: DicomSeries, reference: DicomReferenceSurface | null) =>
    setOrganReference(reference ? { series: source, reference } : null), []);
  const [registration, setRegistration] = useState<{matrix:number[];modelVariant:'male'|'female'}|null>(null);
  const [overlaySystems, setOverlaySystems] = useState<OverlaySystem[]>(['nervous', 'cardiovascular']);
  const [overlayClip, setOverlayClip] = useState<OverlayClip>('volume');
  const [spatialMode, setSpatialMode] = useState<'slices'|'volume'>('slices');
  const [cineOpen, setCineOpen] = useState(false);
  const [relatedPhaseIds, setRelatedPhaseIds] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);
  const previewHost = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker|null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const loadRevision = useRef(0);
  const automaticLoad = useRef<AbortController | null>(null);
  const current = series[seriesIndex];
  const activeSpl=spl?.series===current?spl:null;
  const splSelection=useMemo(()=>activeSpl?splSegment(activeSpl,splId):undefined,[activeSpl,splId]);
  const selected = current?.slices[sliceIndex];
  const initialCursor = transferred?.series === current ? transferred?.cursor : null;
  const switchSeries = (index: number) => {
    const target = series[index];
    const cursor = current && target && mprPoint ? correspondingCursor(current, target, mprPoint) : null;
    setTransferred(target ? { series: target, cursor } : null);
    setSeriesIndex(index);
    setSliceIndex(cursor?.slice ?? Math.floor((target?.slices.length ?? 1) / 2));
  };
  const previewIntegration = casePreview ? imageIntegration(casePreview.images, casePreview.acquisition) : null;
  const canRenderVolume = useMemo(() => Boolean(current && regularVolumeGrid(current)), [current]);
  const anatomicalPlanes = useMemo(() => current ? mprGeometry(current) : null, [current]);
  const selectSourceSlice = (index: number) => { setActivePlane('source'); setSliceIndex(index); };
  const automaticPhases = useMemo(() => current ? cineCandidates(series,current,false) : [], [current,series]);
  const relatedPhases = useMemo(() => current ? cineCandidates(series,current,true)
    .filter(item => !automaticPhases.includes(item)) : [], [automaticPhases,current,series]);
  const cine = useMemo(() => createCardiacCine([...automaticPhases,
    ...relatedPhases.filter(item => relatedPhaseIds.includes(item.id))]),
    [automaticPhases,relatedPhaseIds,relatedPhases]);
  const encodedVelocity = Boolean(current?.slices.some(item=>item.velocity));
  const canOpenCine = Boolean(cine || encodedVelocity);
  const showCine = cineOpen && canOpenCine;
  const onCineSlice = useCallback(() => onSlice(null), [onSlice]);
  const eligibility = useMemo(() => current ? validateCtSegmentation(current) : {eligible:false}, [current]);
  useEffect(() => {
    worker.current?.terminate(); worker.current = null;
    const middle = current ? pixelCenter(
      current.slices[initialCursor?.slice ?? Math.floor(current.slices.length / 2)], initialCursor?.row ?? Math.floor(current.rows / 2), initialCursor?.column ?? Math.floor(current.columns / 2)) ?? null : null;
    setRelatedPhaseIds([]); setCineOpen(false);
    setSpatialMode('slices'); setSurface(null); setLesion(null); setOrganReference(null); setActivePlane('source'); setSegmenting(false); setSegmentationError(''); setTargetPoint(null); setTargetPixel(null); setMprPoint(middle); setRegistration(null);
    return () => { worker.current?.terminate(); worker.current = null; };
  }, [current, initialCursor]);
  useEffect(() => { setRegistration(null); }, [modelVariant]);
  const generateSurface = () => {
    if (!current || !eligibility.eligible) return;
    worker.current?.terminate();
    const task = new Worker(new URL('./ct-segmentation.worker.ts', import.meta.url), {type:'module'});
    setSpatialMode('slices');
    worker.current = task; setSegmenting(true); setSegmentationError(''); setSurface(null);
    task.onmessage = event => {
      if (worker.current !== task) return;
      if (event.data.error) setSegmentationError(event.data.error);
      else if (!event.data.surface.indices.length) setSegmentationError('Nenhuma estrutura acima deste limiar. Reduza o valor e tente novamente.');
      else setSurface(event.data.surface);
      setSegmenting(false); task.terminate(); worker.current = null;
    };
    task.onerror = () => { setSegmentationError('O processamento local falhou.'); setSegmenting(false); task.terminate(); worker.current = null; };
    task.postMessage({series:current, threshold});
  };
  const range = useMemo(() => current ? intensityRange(current) : [0, 1] as const, [current]);
  const defaultWindow = useMemo(() => {
    if (!current) return { center: 0, width: 1 };
    const slice = current.slices[0];
    return { center: slice.windowCenter ?? (range[0] + range[1]) / 2, width: slice.windowWidth ?? Math.max(1, range[1] - range[0]) };
  }, [current, range]);
  const wc = center ?? defaultWindow.center;
  const ww = Math.max(1, width ?? defaultWindow.width);

  useEffect(() => {
    if(activeSpl)return;
    setSliceIndex(initialCursor?.slice ?? Math.floor((current?.slices.length ?? 1) / 2));
    setCenter(null);
    setWidth(null);
  }, [current, initialCursor, seriesRevision, activeSpl]);
  useEffect(() => {
    if (!current) {
      onSlice(atlasSliceForSequence(casePreview?.acquisition, previewIndex, casePreview?.images.length ?? 0));
      return;
    }
    if (showCine || !registration || registration.modelVariant !== modelVariant) { onSlice(null); return; }
    const patientCorners = mprPlaneCorners(current, activePlane, sliceIndex, mprPoint);
    const plane = anatomicalPlanes?.labels[activePlane] ??
      (activePlane === 'source' ? 'de aquisição' : activePlane === 'row' ? 'ortogonal 1' : 'ortogonal 2');
    onSlice(patientCorners ? { plane, patientCorners, region, atlasToPatient: registration.matrix } : null);
  }, [activePlane, anatomicalPlanes, casePreview, current, modelVariant, mprPoint, onSlice, previewIndex, region, registration, sliceIndex, showCine]);
  useEffect(() => { setPreviewIndex(0); }, [casePreview?.id]);
  useEffect(() => {
    const target = previewHost.current;
    if (!target || current || !casePreview?.images.length) return;
    let distance = 0;
    const navigate = (event: WheelEvent) => {
      event.preventDefault(); event.stopPropagation(); distance += event.deltaY || event.deltaX;
      if (Math.abs(distance) < 24) return;
      const direction = distance > 0 ? 1 : -1; distance = 0;
      setPreviewIndex(value => Math.max(0, Math.min(casePreview.images.length - 1, value + direction)));
    };
    target.addEventListener('wheel', navigate, {passive:false});
    return () => target.removeEventListener('wheel', navigate);
  }, [casePreview, current]);
  useEffect(() => {
    const target = canvas.current;
    if (!target || !selected || showCine) return;
    target.width = selected.columns;
    target.height = selected.rows;
    const context = target.getContext('2d');
    if (!context) return;
    const image = context.createImageData(selected.columns, selected.rows);
    const lower = wc - ww / 2;
    for (let i = 0; i < selected.pixels.length; i++) {
      let gray = Math.round(((selected.pixels[i] * selected.slope + selected.intercept - lower) / ww) * 255);
      gray = Math.max(0, Math.min(255, gray));
      if (selected.invert) gray = 255 - gray;
      image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = gray;
      image.data[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    if (targetPixel?.slice === selected) {
      context.strokeStyle = '#00ffff'; context.lineWidth = Math.max(0.2, selected.columns / 250);
      const {row, col} = targetPixel, arm = Math.max(1, selected.columns / 35);
      context.beginPath(); context.moveTo(col + .5 - arm, row + .5); context.lineTo(col + .5 + arm, row + .5);
      context.moveTo(col + .5, row + .5 - arm); context.lineTo(col + .5, row + .5 + arm); context.stroke();
    }
  }, [selected, wc, ww, targetPixel,showCine]);
  useEffect(() => {
    const target = canvas.current;
    if (!target || !current || showCine) return;
    const navigate = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const delta = event.deltaY || event.deltaX;
      if (!delta) return;
      setActivePlane('source');
      setSliceIndex((value) =>
        Math.max(
          0,
          Math.min(current.slices.length - 1, value + (delta > 0 ? 1 : -1)),
        ),
      );
    };
    target.addEventListener('wheel', navigate, { passive: false });
    return () => target.removeEventListener('wheel', navigate);
  }, [current,showCine]);

  const openFiles = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    automaticLoad.current?.abort();
    automaticLoad.current = null;
    const revision = ++loadRevision.current;
    setLoading(true);
    try {
      const result = await parseDicomFiles(Array.from(fileList));
      if (revision !== loadRevision.current) return;
      setTransferred(null);
      setSpl(null);
      setSeries(result.series);
      setSeriesRevision(revision);
      setSeriesIndex(0);
      setErrors(result.errors);
    } catch (error) {
      if (revision === loadRevision.current)
        setErrors([error instanceof Error ? error.message : 'Falha ao carregar os arquivos.']);
    } finally { if (revision === loadRevision.current) setLoading(false); }
  };
  useEffect(() => {
    const revision = ++loadRevision.current;
    automaticLoad.current?.abort();
    automaticLoad.current = null;
    if (!dicomFiles?.length) { setLoading(false); return; }
    const controller = new AbortController();
    automaticLoad.current = controller;
    let active = true;
    setLoading(true); setErrors([]); setSeries([]); setSpl(null); setSliceIndex(0);
    void (async () => {
      try {
        if (dicomFiles.length > 400 || !dicomFiles.every(path => /^\/radiology\/[a-zA-Z0-9/_-]+\.dcm$/.test(path))) throw new Error('Lista de arquivos DICOM inválida.');
        const files: File[] = []; let total = 0;
        for (const path of dicomFiles) {
          const response = await fetch(path, { signal: controller.signal });
          if (!response.ok) throw new Error('Não foi possível carregar a série deste caso.');
          const declared = Number(response.headers.get('content-length'));
          if (Number.isFinite(declared) && declared > MAX_DICOM_BYTES - total) throw new Error('A série excede o limite de 500 MB.');
          if (!response.body) {
            const bytes = await response.arrayBuffer(); total += bytes.byteLength;
            if (total > MAX_DICOM_BYTES) throw new Error('A série excede o limite de 500 MB.');
            files.push(new File([bytes], path.split('/').pop()!, {type:'application/dicom'}));
            continue;
          }
          const reader = response.body.getReader(); const chunks: Uint8Array<ArrayBuffer>[] = [];
          while (true) { const {done, value} = await reader.read(); if (done) break; total += value.byteLength; if (total > MAX_DICOM_BYTES) { await reader.cancel(); throw new Error('A série excede o limite de 500 MB.'); } chunks.push(value as Uint8Array<ArrayBuffer>); }
          files.push(new File(chunks, path.split('/').pop()!, {type:'application/dicom'}));
        }
        const result = await parseDicomFiles(files);
        if (active && revision === loadRevision.current) { setTransferred(null); setSeries(result.series); setSeriesRevision(revision); setSeriesIndex(0); setErrors(result.errors); }
      } catch (error) { if (active && revision === loadRevision.current && !(error instanceof DOMException && error.name === 'AbortError')) setErrors([error instanceof Error ? error.message : 'Falha ao carregar a série.']); }
      finally { if (active && revision === loadRevision.current) setLoading(false); }
    })();
    return () => {
      active = false;
      controller.abort();
      if (automaticLoad.current === controller) automaticLoad.current = null;
    };
  }, [dicomFiles]);
  const clear = () => {
    ++loadRevision.current;
    automaticLoad.current?.abort();
    automaticLoad.current = null;
    setTransferred(null); setLoading(false); setSeries([]); setSeriesIndex(0); setSliceIndex(0);
    setErrors([]); setCenter(null); setWidth(null); setSpl(null);
  };
  const focusSpl=(exam:SplExam,id:number)=>{
    const segment=splSegment(exam,id);
    setSplId(id);
    const cursor=segment?representativeLesionVoxel(segment.mask,exam.series):null;
    if(cursor){setSplCursor(cursor);setSliceIndex(cursor.slice);setMprPoint(pixelCenter(exam.series.slices[cursor.slice],cursor.row,cursor.column)??null);}
  };
  const openSpl=async(file:File)=>{
    automaticLoad.current?.abort();automaticLoad.current=null;
    const revision=++loadRevision.current;
    setLoading(true);setErrors([]);
    try{
      if(file.size!==splSize)throw new Error('Selecione o ZIP oficial de 34,9 MB, sem extrair.');
      const {readSplArchive}=await import('./spl-abdomen');
      const exam=await readSplArchive(await file.arrayBuffer());
      if(revision!==loadRevision.current)return;
      setTransferred(null);setSpl(exam);setSeries([exam.series]);setSeriesIndex(0);setSeriesRevision(revision);setCenter(45);setWidth(350);
      focusSpl(exam,exam.labels.some(item=>item.id===3)?3:exam.labels[0].id);
    }catch(error){if(revision===loadRevision.current)setErrors([error instanceof Error?error.message:'Falha ao abrir a demonstração SPL.']);}
    finally{if(revision===loadRevision.current)setLoading(false);}
  };
  const move = (delta: number) => {
    setActivePlane('source');
    setSliceIndex(value => Math.max(0, Math.min((current?.slices.length ?? 1) - 1, value + delta)));
  };
  const toggleOverlay = (system: OverlaySystem) => setOverlaySystems((currentSystems) =>
    currentSystems.includes(system)
      ? currentSystems.filter((item) => item !== system)
      : [...currentSystems, system],
  );

  return <section className="imaging-workbench" aria-label="Leitor local de DICOM">
    {caseEmbedded ? <p>Examine uma série DICOM local sem trocar de tela. O arquivo que você importar é independente da tomografia didática acima.</p> :
      <header><small>DO CORPO À IMAGEM</small><h2>Atlas e imagens integrados</h2><p>Explore o caso e a anatomia lado a lado. Importe DICOM para ver os cortes e o volume. Fases cardíacas compatíveis habilitam o cine.</p></header>}
    <div className="image-tools">
      <label className="dicom-upload">Importar exame de TC / RM<input aria-label="Selecionar arquivos DICOM" type="file" multiple onChange={(event) => { void openFiles(event.target.files); event.target.value = ''; }} /></label>
      {loading && <span>Processando localmente…</span>}
      {current && <button onClick={clear}>Limpar imagens</button>}
      {current && !showCine && <><button onClick={() => move(-1)} disabled={sliceIndex === 0}>← Corte anterior</button><button onClick={() => move(1)} disabled={sliceIndex === current.slices.length - 1}>Próximo corte →</button></>}
    </div>
    <p className="dicom-private">Selecione os arquivos DICOM da aquisição, inclusive se estiverem sem extensão. O exame e as marcações são processados neste navegador e ficam disponíveis enquanto a série estiver aberta.</p>
    {!caseEmbedded&&<details id="spl-abdomen-import" className="advanced-imaging" open={activeSpl?true:undefined}>
      <summary>Abdome SPL · tomografia e órgãos da mesma aquisição</summary>
      <p>Abra um exame didático com rótulos anatômicos do mesmo conjunto. Os cortes e a superfície 3D compartilham os voxels da grade publicada, sem ajuste com outro corpo.</p>
      <p><a href={splArchive} target="_blank" rel="noreferrer">Baixar ZIP oficial (34,9 MB) ↗</a> · <a href={splSource} target="_blank" rel="noreferrer">Créditos e fonte</a> · <a href={splLicense} target="_blank" rel="noreferrer">Termos da licença, parte B</a></p>
      <p>Talos, Jakab e Kikinis · Surgical Planning Laboratory, Brigham and Women’s Hospital. Ao importar, use conforme os termos da fonte. O app não hospeda nem envia o ZIP. Importação local, apenas para estudo.</p>
      {onBackToAtlas&&<button type="button" onClick={onBackToAtlas}>Voltar ao Atlas do abdome</button>}
      <label className="dicom-upload">Abrir ZIP oficial no navegador<input type="file" aria-label="Abrir ZIP oficial do SPL" accept=".zip,application/zip" disabled={loading} onChange={(event)=>{const file=event.currentTarget.files?.[0];if(file)void openSpl(file);event.currentTarget.value='';}}/></label>
      {activeSpl&&<div className="image-tools">
        <label>Estrutura segmentada no SPL <select aria-label="Estrutura segmentada no SPL" value={splId} onChange={(event)=>focusSpl(activeSpl,Number(event.currentTarget.value))}>
          <option value={0}>Sem máscara</option>{activeSpl.labels.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <p role="status">{activeSpl.labels.length} rótulos presentes na TC NRRD. Grade original: 0,94 × 0,94 × 1,50 mm. Verde: máscara da estrutura. A reconstrução 3D aproxima os limites dos voxels, não certifica detalhe submilimétrico nem valida para diagnóstico.</p>
      </div>}
    </details>}
    {errors.length > 0 && <div className="error" role="alert">{errors.map((error) => <div key={error}>{error}</div>)}</div>}
    {!current && casePreview && <section className="case-imaging-preview" aria-label="Imagens do caso selecionado">
      <nav className="modality-tabs" aria-label="Modalidades">{(['TC','RM','RX'] as const).map(modality => <button key={modality} className={casePreview.modality === modality ? 'active' : ''} onClick={() => onPreviewModality?.(modality)}>{modality}</button>)}<button disabled>USG</button><button disabled>PET</button></nav>
      <div className="preview-title"><div><small>CASO REAL · RADIOPAEDIA</small><h3>{casePreview.title}</h3></div><button onClick={() => document.getElementById('case-journey')?.scrollIntoView({behavior:'smooth',block:'start'})}>Estudar este caso ↓</button><span>{previewIndex + 1} / {casePreview.images.length}</span></div>
      <div className="preview-stage" ref={previewHost}>
        <img src={casePreview.images[previewIndex]?.src} alt={`${casePreview.images[previewIndex]?.label}. Caso ${casePreview.id}, ${casePreview.author}, Radiopaedia.org.`} />
        <span className="preview-plane">{casePreview.images[previewIndex]?.label}</span>
        <span className="preview-orientation top">A</span><span className="preview-orientation bottom">P</span><span className="preview-orientation left">R</span><span className="preview-orientation right">L</span>
      </div>
      <div className="preview-filmstrip">{casePreview.images.map((image, index) => <button key={image.src} className={index === previewIndex ? 'active' : ''} onClick={() => setPreviewIndex(index)} aria-label={`Abrir ${image.label}`}><img src={image.src} alt="" /><span>{index + 1}</span></button>)}</div>
      {casePreview.acquisition?.kind !== 'dicom-series' && <p className="plane-status">As imagens de página do Radiopaedia podem ser estudadas em sequência quando disponível. Para gerar volume ou reconstruir planos do paciente, importe o DICOM original.</p>}
      {previewIntegration && <div className="preview-notice"><strong>{previewIntegration.title}</strong><p>{previewIntegration.description}</p><a href={casePreview.source} target="_blank" rel="noreferrer">Abrir caso original ↗</a></div>}
    </section>}
    {!current && casePreview && onLocateCase && onSelectCase && onFocusStructure && <CaseJourney item={casePreview} period={period} onLocate={onLocateCase} onSelectCase={onSelectCase} onFocusStructure={onFocusStructure} />}
    {!current && !casePreview && <p className="plane-status">Selecione todos os arquivos de uma aquisição para agrupá-los por série e ordená-los pela posição física quando disponível.</p>}
    {current && <>
      {series.length > 1 && <label> Série <select aria-label="Selecionar série DICOM" value={seriesIndex} onChange={(event) => switchSeries(Number(event.target.value))}>{series.map((item, index) => <option value={index} key={item.id}>{item.modality} · série {index + 1} · {item.slices.length} {item.slices.length===1?'corte':'cortes'}{item.cardiacPhase ? ' · '+cardiacPhaseLabel(item) : ''}{item.slices.some(slice=>slice.velocity) ? ' · velocidade' : ''}</option>)}</select></label>}
      {!activeSpl && transferred?.series === current && <p className="plane-status">
        {initialCursor ? 'A mira foi levada ao voxel mais próximo na série que compartilha o mesmo referencial.' :
          'A nova série foi aberta no centro. A transferência exige o mesmo referencial DICOM e cobertura do ponto escolhido.'}
      </p>}
      {(canOpenCine || current.cardiacPhase) && <div className="cine-entry">
        {canOpenCine && <button onClick={()=>setCineOpen(value=>!value)} aria-pressed={showCine}>
          {showCine ? 'Voltar à série estática' : cine ? 'Abrir cine cardíaco' : 'Abrir mapa de velocidade'}
        </button>}
        {!canOpenCine && <p>Para abrir o cine, importe fases cardíacas com a mesma geometria e marcação temporal DICOM.</p>}
        {relatedPhases.length>0 && <details><summary>Combinar fases de séries do mesmo exame</summary>
          <p>Selecione as séries que pertencem à mesma aquisição cardíaca.</p>
          {relatedPhases.map(item=><label key={item.id}><input type="checkbox" checked={relatedPhaseIds.includes(item.id)}
            onChange={event=>{
              setCineOpen(false);
              const checked=event.target.checked;
              setRelatedPhaseIds(ids=>checked ? [...ids,item.id] : ids.filter(id=>id!==item.id));
            }}/>
            Série {series.indexOf(item)+1} · {cardiacPhaseLabel(item)}
          </label>)}
          {relatedPhaseIds.length>0 && !cine && <p>Escolha uma série por fase cardíaca para abrir o cine.</p>}
        </details>}
      </div>}
      {showCine ? <Suspense fallback={<p>Preparando cine cardíaco…</p>}>
        <CardiacCineViewer key={current.id} reference={current} cine={cine} onSpatialPoint={onCineSlice}
          onReference={onFocusStructure ? ()=>onFocusStructure('heart','Coração') : undefined}/>
      </Suspense> : <>
      <details className="source-image-panel"><summary>Imagem adquirida · selecionar marco para alinhamento</summary><div className="series-image">
        <canvas className="dicom-canvas" ref={canvas} onClick={event => {
          if (!selected || !sliceFrame(selected)) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const col = Math.max(0, Math.min(selected.columns-1, Math.floor((event.clientX-bounds.left)/bounds.width*selected.columns)));
          const row = Math.max(0, Math.min(selected.rows-1, Math.floor((event.clientY-bounds.top)/bounds.height*selected.rows)));
          setTargetPixel({slice:selected, row, col});
          setActivePlane('source');
          const point = pixelCenter(selected, row, col) ?? null;
          setTargetPoint(point); setMprPoint(point);
        }} aria-label={`Imagem ${current.modality}, corte ${sliceIndex + 1} de ${current.slices.length}`} />
      </div></details>
      <div className="slice-controls">
        <label>Corte {sliceIndex + 1} de {current.slices.length}<input aria-label="Selecionar corte" type="range" min="0" max={Math.max(0, current.slices.length - 1)} value={sliceIndex} onChange={(event) => selectSourceSlice(event.currentTarget.valueAsNumber)} /></label>
        <label>Centro da janela {Math.round(wc)}<input aria-label="Centro da janela" type="range" min={Math.floor(range[0])} max={Math.ceil(range[1])} value={wc} onChange={(event) => setCenter(Number(event.target.value))} /></label>
        <label>Largura da janela {Math.round(ww)}<input aria-label="Largura da janela" type="range" min="1" max={Math.max(1, Math.ceil(range[1] - range[0]))} value={ww} onChange={(event) => setWidth(Number(event.target.value))} /></label>
      </div>
      <Suspense fallback={<p className="plane-status">Preparando reconstruções…</p>}>
        <TriPlanarViewer key={current.id+'-'+seriesIndex+'-'+seriesRevision+(activeSpl?'-'+splId:'')} nativeReference={splSelection} fromSpl={Boolean(activeSpl)} series={current} slice={sliceIndex} windowCenter={wc} windowWidth={ww} onSlice={setSliceIndex}
          onPatientPoint={setTargetPoint} onCursorChange={setMprPoint} initialPosition={activeSpl?splCursor:initialCursor ?? undefined} activePlane={activePlane} onActivePlane={setActivePlane} onLesionSurface={updateLesion} onReferenceSurface={updateOrganReference} spatialView={<>
            <div className="spatial-view-tabs" aria-label="Visualização do exame em 3D">
              <button aria-pressed={spatialMode==='slices' || !canRenderVolume} onClick={()=>setSpatialMode('slices')}>Pilhas e fusão</button>
              <button disabled={!canRenderVolume} aria-pressed={spatialMode==='volume' && canRenderVolume} onClick={()=>setSpatialMode('volume')}>Volume do exame</button>
            </div>
            <Suspense fallback={<p>Preparando visualização espacial…</p>}>
              {spatialMode==='volume' && canRenderVolume
                ? <PatientVolume key={current.id} series={current} point={mprPoint} center={wc} width={ww} lesion={lesion?.series === current ? lesion.surface : null} organReference={organReference?.series === current ? organReference.reference : null}
                    onReference={!activeSpl && onFocusStructure ? () => { setRegion('thorax'); onFocusStructure('heart','Coração'); } : undefined} />
                : <PatientSlices series={current} index={sliceIndex} windowCenter={wc} windowWidth={ww} onIndex={selectSourceSlice}
                    surface={surface ?? undefined} lesion={lesion?.series === current ? lesion.surface : null} organReference={organReference?.series === current ? organReference.reference : null} registration={registration} cursorPoint={mprPoint} overlaySystems={overlaySystems} overlayClip={overlayClip} />}
            </Suspense>
          </>} />
      </Suspense>
      <RadiologyStudyGuide ct={current.modality === 'CT'} onWindow={(level, span) => { setCenter(level); setWidth(span); }} />
      {!caseEmbedded && !activeSpl && <section className="overlay-panel" aria-label="Sobreposição anatômica registrada">
        <h3>Sobreposição neurovascular 3D</h3>
        <p role="status" className="plane-status">
          {registration ? 'Atlas com ajuste aproximado por marcos no visor espacial.'
            : 'Atlas em referência anatômica. Adicione marcos para ajustar a sobreposição.'}
        </p>
        <p>Escolha as estruturas do atlas que aparecerão no espaço do exame após o ajuste por marcos.</p>
        <div className="overlay-systems">
          {([['nervous', 'Encéfalo e nervos'], ['cardiovascular', 'Artérias e vasos'], ['skeletal', 'Esqueleto']] as const).map(([system, label]) => <button key={system} aria-pressed={overlaySystems.includes(system)} className={overlaySystems.includes(system) ? `active ${system}` : ''} onClick={() => toggleOverlay(system)}>{label}</button>)}
        </div>
        {anatomicalPlanes && <label>Recorte anatômico<select aria-label="Plano de recorte da sobreposição" value={overlayClip} onChange={(event) => setOverlayClip(event.target.value as OverlayClip)}><option value="volume">Volume completo</option><option value="axial">Lâmina axial</option><option value="coronal">Lâmina coronal</option><option value="sagital">Lâmina sagital</option></select></label>}
        {registration && <p className="plane-status">Mova a mira nas reconstruções para deslocar o recorte selecionado.</p>}
      </section>}
      {!activeSpl&&<details className="advanced-imaging"><summary>Superfície de alta densidade · ajustes</summary><div className="segmentation-panel">
        <h3>Superfície 3D da TC</h3>
        <p>Separa voxels de alta densidade, como osso. Contraste e outros materiais também podem aparecer. A superfície acompanha as coordenadas dos cortes; não identifica órgãos automaticamente.</p>
        <label>Limiar de densidade (HU) <input aria-label="Limiar de densidade" type="number" min="-1000" max="3000" value={threshold} onChange={event => setThreshold(Number(event.target.value))} /></label>
        <div className="image-tools"><button disabled={!eligibility.eligible || segmenting || !Number.isFinite(threshold)} onClick={generateSurface}>{segmenting ? 'Gerando superfície…' : 'Gerar superfície 3D'}</button>
        {segmenting && <button onClick={() => {worker.current?.terminate();worker.current=null;setSegmenting(false);}}>Cancelar</button>}
        {surface && <button onClick={() => setSurface(null)}>Ocultar superfície</button>}</div>
        {!eligibility.eligible && <p>{eligibility.reason}</p>}
        {segmentationError && <p role="alert">{segmentationError}</p>}
        {surface && <p>Superfície gerada · {(surface.indices.length/3).toLocaleString('pt-BR')} triângulos. Amostragem limitada a 128 voxels por eixo; detalhes pequenos podem se fundir ou aumentar.</p>}
      </div></details>}
      {!caseEmbedded && !activeSpl && <><LandmarkPanel series={current} atlasPoint={atlasPoint} targetPoint={targetPoint} modelVariant={modelVariant} onRegistration={setRegistration} />
      <label>Região de referência no atlas<select aria-label="Selecionar região no atlas" value={region} onChange={(event) => setRegion(event.target.value as Region)}><option value="head">Cabeça</option><option value="thorax">Tórax</option><option value="abdomen">Abdome</option><option value="body">Corpo</option></select></label>
      <p className="plane-status">No visor 3D do exame, os cortes seguem a posição registrada no DICOM. Para projetar o plano no corpo genérico do Atlas, ajuste os marcos correspondentes. A correspondência anatômica no Atlas é aproximada.</p></>}
      </>}
    </>}
  </section>;
}

export { groupDicomSeries };
