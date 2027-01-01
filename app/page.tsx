import StudyProfiles, { StudyAccountProvider, useStudyAccount } from './StudyProfiles';
import { readStudyValue, writeStudyValue } from './study-profiles';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Hand, Footprints,
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Bone,
  BookOpen,
  Brain,
  Bookmark,
  ChevronRight,
  CircleDot,
  Columns2,
  CircleHelp,
  Focus,
  Grid3X3,
  Heart,
  Home,
  Layers,
  Library,
  ListChecks,
  Menu,
  Move3D,
  Newspaper,
  RotateCcw,
  Search,
  ScanLine,
  SlidersHorizontal,
  Stethoscope,
  X,
} from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cases, lessonFor, lessons } from './content';
import { searchAtlasStructures } from './catalog';
import CaseStudy from './CaseStudy';
import Discoveries from './Discoveries';
import Install from './Install';
import { registerStudyTool, type Context } from './webmcp';
import './dashboard.css';
import './workspace.css';
import './study.css';
import StudyPanel from './StudyPanel';
import AnatomyDetails from './AnatomyDetails';
import { anatomyDisplayName } from './anatomy-details';
import StudyPaths from './StudyPaths';
import ImagingWorkbench from './ImagingWorkbench';
import UltrasoundSimulator from './UltrasoundSimulator';
import { ultrasoundZones, type UltrasoundCaseId, type UltrasoundZone } from './ultrasound-data';
import { useWipe } from './LayerWipe';
import type { AtlasGuide } from './atlas-slice';
import {regionStudios,type StudyAtlasRegion} from './regional-studio';
import {studioInitialLayers,studioLayerNames,studioCatalogLayer,studioVisibleIds,pelvicContext,abdominalContext,type UnifiedLayer} from './atlas-unified-catalog';
import { getDetailedCatalog, type DetailedCatalogEntry } from './detailed-catalog';
import { atlasSliceForSequence } from './image-integration';
import { heartOrgans } from './heart-model';
import type { ReviewDestination, VisualId } from './TrainingViews';
import type { LibraryCase } from './training-data';
import type { PlantaoReview, PlantaoStart } from './plantao-cases';
import type { PathStep } from './study-paths';
import './training.css';
import type { LabScale } from './lab3d-data';
import type { BrainScenarioId } from './brain-function';
import { recordWorkspace, type WorkspaceStop } from './workspace-trail';
import StudyHome from './StudyHome';
import { initialStudyRoute, integratedProgress, integratedProgressKey, type IntegratedProgress, type IntegratedReviewStep } from './study-home-state';

const IntegratedClinicalCase = lazy(() => import('./IntegratedClinicalCase'));
import {useDissection} from './DissectionTools';
import BloodPanel from './BloodPanel';
import {clinicalFocus,type Focus as ClinicalFocus} from './clinical-focus';
import {patterns,scenarios,type Scenario,type SavedModel} from './disease-model';
import CaseAdjustments,{modelOf} from './CaseAdjustments';
import { atlasFolders,matchingAtlasGuide,canonicalAtlasId,ultrasoundAtlasReference } from './atlas-guide';
import type {Detail} from './dissection';
const AtlasNavigator=lazy(()=>import('./AtlasGuide'));
const Atlas = lazy(() => import('./Atlas'));
const LegLab = lazy(() => import('./LegLab'));
const HandLab = lazy(() => import('./HandLab'));
const EcgLab = lazy(() => import('./EcgLab'));
const Lab3D = lazy(() => import('./Lab3D'));
const EchoSimulator = lazy(() => import('./EchoSimulator'));
const Plantao = lazy(() => import('./Plantao'));
const VisualTraining = lazy(() => import('./TrainingViews').then(module => ({ default: module.VisualTraining })));
const CaseLibrary = lazy(() => import('./TrainingViews').then(module => ({ default: module.CaseLibrary })));
const ReviewCenter = lazy(() => import('./TrainingViews').then(module => ({ default: module.ReviewCenter })));
const kneeOrgans = ['femur_r', 'tibia_r', 'patella_r'] as const;
const SemesterStudy = lazy(() => import('./SemesterStudy'));
type Workspace = 'semester5' | 'home' | 'integrated' | 'case' | 'study' | 'imaging' | 'ultrasound' | 'paths' | 'plantao' | 'lab' | 'visual' | 'library' | 'review';
const systems = [
  ['all', 'Corpo integrado', Layers],
  ['skeletal', 'Esquelético', Bone],
  ['muscular', 'Muscular', Activity],
  ['cardiovascular', 'Cardiovascular', Heart],
  ['nervous', 'Nervoso', Brain],
  ['respiratory', 'Respiratório', Activity],
  ['digestive', 'Digestório', Layers],
  ['urinary', 'Urinário', Layers],
  ['reproductive', 'Reprodutor', Activity],
  ['endocrine', 'Endócrino', Activity],
  ['lymphatic', 'Linfático', Layers],
  ['integumentary', 'Tegumentar', Layers],
] as const;
type Drawer =
  | 'lesson'
  | 'structures'
  | 'maps'
  | 'protocols'
  | 'questions'
  | 'lists'
  | null;

function readIntegratedProgress(): IntegratedProgress {
  try { return integratedProgress(readStudyValue(integratedProgressKey)); }
  catch { return 'new'; }
}

export default function App() {
  return <StudyAccountProvider><ScopedApp /></StudyAccountProvider>;
}

function ScopedApp() {
  const { scope } = useStudyAccount();
  return <ClinicalApp key={scope} />;
}

function ClinicalApp() {
  // Neither the home nor the case's opening mounts a WebGL scene.
  const [initialRoute] = useState(() => initialStudyRoute(typeof window === 'undefined' ? '' : window.location.hash));
  const [workspaceMode, setWorkspaceMode] = useState<Workspace>(initialRoute.workspace);
  const [semesterEntry, setSemesterEntry] = useState<{ id: string; practice: boolean } | undefined>(initialRoute.semesterId ? { id: initialRoute.semesterId, practice: false } : undefined);
  const [integratedReviewStep, setIntegratedReviewStep] = useState<IntegratedReviewStep | undefined>(initialRoute.reviewStep);
  const [ecgExercise, setEcgExercise] = useState(initialRoute.ecgExercise);
  const [guidedMotion, setGuidedMotion] = useState(initialRoute.guidedMotion ?? false);
  const [labMode, setLabMode] = useState<'ecg' | '3d' | 'hand' | 'leg'>(initialRoute.leg?'leg':initialRoute.hand?'hand':initialRoute.brainPreset ? '3d' : 'ecg');
  const [labScope, setLabScope] = useState<LabScale>(initialRoute.brainPreset ? 'brain' : 'heart');
  const [brainPreset, setBrainPreset] = useState<BrainScenarioId | undefined>(initialRoute.brainPreset);
  const [caseView, setCaseView] = useState<'overview' | 'atlas' | 'case' | 'publications'>(initialRoute.workspace==='case'?'atlas':'case');
  const [pathEntry, setPathEntry] = useState<{ id: string; step: PathStep; question?: number }>();
  const [studyTopic, setStudyTopic] = useState<string>();
  const [openCaseQuestion, setOpenCaseQuestion] = useState(false);
  const [plantaoVisited, setPlantaoVisited] = useState(initialRoute.workspace === 'plantao');
  const [plantaoAtlas, setPlantaoAtlas] = useState(false);
  const [plantaoReview, setPlantaoReview] = useState<PlantaoReview>();
  const [homeCaseArea, setHomeCaseArea] = useState('');
  const [plantaoStart, setPlantaoStart] = useState<PlantaoStart>();
  const plantaoRequest = useRef(0);
  const [visualTask, setVisualTask] = useState<VisualId | null>(null);
  const [visualSelection, setVisualSelection] = useState('');
  const [visualRevision, setVisualRevision] = useState(0);
  const [ultrasoundCase, setUltrasoundCase] = useState<UltrasoundCaseId>('148000');
  const [ultrasoundMode, setUltrasoundMode] = useState<'abdomen' | 'echo'>('abdomen');
  const [studyTab, setStudyTab] = useState<'topics' | 'vessels' | 'quiz'>('topics');
  const [modelVariant, setModelVariant] = useState<'male' | 'female'>('male');
  const [modelCatalog, setModelCatalog] = useState<DetailedCatalogEntry[]>([]);
  const [slice, setSlice] = useState<AtlasGuide | null>(null);
  const [guideMeshes,setGuideMeshes]=useState<string[]|undefined>();
  const [atlasPoint, setAtlasPoint] = useState<{ point: number[]; label: string; variant: 'male' | 'female' } | null>(null);
  const openStudy = (tab: typeof studyTab, topic?: string) => { setStudyTopic(topic); setStudyTab(tab); setWorkspaceMode('study'); setMobileNav(false); };
  const changeModel = (variant: typeof modelVariant) => {
    setStudioExtra([]);setStudioFocus([]);setStudioLayers(studioInitialLayers);setStudioReveal(false);
    setModelVariant(variant); resetAtlas(); setSelected(''); setName(variant === 'female' ? 'Tronco feminino' : 'Corpo masculino');
  };
  const [lessonTab, setLessonTab] = useState<'anatomia' | 'funcao' | 'clinica'>(
    'anatomia',
  );
  const [ankleInversion, setAnkleInversion] = useState(0);
  const [system, setSystem] = useState('all'),
    [period, setPeriod] = useState('2');
  const [selected, setSelected] = useState(initialRoute.workspace==='case'?'':'heart'),
    [name, setName] = useState(initialRoute.workspace==='case'?'':'Coração');
  const [isolatedId, setIsolatedId] = useState('');
  const isolate = Boolean(isolatedId);
  const [beating, setBeating] = useState(true);
  const {wipe, set: setWipe} = useWipe();
  const [atlasMarkers, setAtlasMarkers] = useState(false);
  const [explode, setExplode] = useState(0),
    [cut, setCut] = useState(0),
    [transparency, setTransparency] = useState(0);
  const [plane, setPlane] = useState('sagital'),
    [motion, setMotion] = useState(0),
    [ankleMotion, setAnkleMotion] = useState(0);
  const [layoutMode, setLayoutMode] = useState<'assembled' | 'layers' | 'grid'>(
    'assembled',
  );
  const [region, setRegion] = useState<'all' | 'arm' | 'ankle'>('all');
  const [reset, setReset] = useState(0),
    [caseId, setCaseId] = useState('87566');
  const [atlasMode,setAtlasMode]=useState<'body'|'focus'|'source'|'overview'|'overview-organs'|'atlas-abdomen'|'atlas-regional'>(initialRoute.workspace==='case'?'overview':'focus');
  const [studioLayers,setStudioLayers]=useState<UnifiedLayer[]>(studioInitialLayers);
  const [studioExtra,setStudioExtra]=useState<string[]>([]);
  const [studioReveal,setStudioReveal]=useState(false);
  const [studioMotion,setStudioMotion]=useState(false);
  const [studioFocus,setStudioFocus]=useState<string[]>([]);
  const [studioFrame,setStudioFrame]=useState(0);
  const [studyAtlasRegion,setStudyAtlasRegion]=useState<StudyAtlasRegion>('coracao');
  const [studyAtlasLayer,setStudyAtlasLayer]=useState(0);
  const [guideStart,setGuideStart]=useState({folder:'abdome',key:0});
  const op=useDissection();
  const [plate,setPlate]=useState(false);
  const [fine,setFine]=useState(true);
  const [guided,setGuided]=useState(false);
  const [scenario,setScenario]=useState<Scenario|undefined>(scenarios[0]);
  const [custom,setCustom]=useState<SavedModel>(()=>modelOf(scenarios[0]));
  const [placing,setPlacing]=useState(false);
  const [shiftId,setShiftId]=useState('');
  const [step,setStep]=useState({index:0,blind:false});
  const [normal,setNormal]=useState(false);
  const [nearby,setNearby]=useState(true);
  const onClinicalStep=useCallback((index:number,blind:boolean)=>{
    setStep({index,blind});
    if (!blind && openCaseQuestion) setAtlasMode('focus');
  },[openCaseQuestion]);
  const [pathology, setPathology] = useState(''),
    [query, setQuery] = useState(''),
    [hidden, setHidden] = useState<string[]>([]);
  const [drawer, setDrawer] = useState<Drawer>(null),
    [mobileNav, setMobileNav] = useState(false),
    [saved, setSaved] = useState<string[]>([]);
  const workspaceTitles: Record<Workspace, string> = {
    home: 'Início', semester5: 'Áreas de estudo', integrated: 'Caso de AVC', case: caseView === 'atlas' ? 'Atlas 3D' : caseView === 'publications' ? 'Publicações' : 'Caso clínico',
    study: studyTab === 'quiz' ? 'Questões' : studyTab === 'vessels' ? 'Artérias e territórios' : 'Roteiro', imaging: 'Imagens',
    ultrasound: ultrasoundMode === 'echo' ? 'Ecocardiografia' : 'Ultrassom', paths: 'Percurso de estudo',
    plantao: 'Plantão', lab: labMode==='leg'?'Perna ao vivo':labMode === 'hand'?'Mão ao vivo':labMode === 'ecg' ? 'ECG e Holter' : labScope === 'brain' ? 'Encéfalo 3D' : 'Laboratório 3D',
    visual: 'Treino visual', library: 'Casos e prática', review: 'Minha revisão',
  };
  // Preserve the opening context across areas. The trail is a breadcrumb, not
  // a repository for imported DICOM data or a promise to preserve every widget.
  const workspaceState = { atlasMode, guided,shiftId, workspaceMode, caseId, caseView, studyTab, studyTopic, pathEntry, semesterEntry, integratedReviewStep,
    labMode, guidedMotion, labScope, ecgExercise, brainPreset, plantaoReview, plantaoStart, plantaoAtlas, visualTask, visualSelection, ultrasoundMode, ultrasoundCase,
    selected, name, isolatedId, modelVariant, system, cut, plane, explode, motion, ankleMotion, ankleInversion, layoutMode,
    transparency, hidden, region, pathology, beating };
  type StudyStop = WorkspaceStop<typeof workspaceState>;
  const workspaceStop: StudyStop = {
    key: workspaceMode + ':' + (workspaceMode === 'case' ? caseView + ':' + caseId
      : workspaceMode === 'ultrasound' ? ultrasoundMode
      : workspaceMode === 'study' ? studyTab : ''),
    title: workspaceTitles[workspaceMode],
    state: workspaceState,
  };
  const workspaceBefore = useRef(workspaceStop);
  const returning = useRef(false);
  const [workspaceTrail, setWorkspaceTrail] = useState<readonly StudyStop[]>([]);
  useEffect(() => {
    const before = workspaceBefore.current;
    workspaceBefore.current = workspaceStop;
    if (before.key === workspaceStop.key) return;
    if (returning.current) { returning.current = false; return; }
    if (workspaceStop.state.workspaceMode === 'home') { setWorkspaceTrail([]); return; }
    setWorkspaceTrail(items => recordWorkspace(items, before, workspaceStop));
  });
  const previousWorkspace = workspaceTrail.at(-1);
  function returnToStudy() {
    if (!previousWorkspace) { openStudyHome(); return; }
    const point = previousWorkspace.state;
    returning.current = true;
    setWorkspaceTrail(items => items.slice(0, -1));
    setAtlasMode(point.atlasMode);setGuided(point.guided);setShiftId(point.shiftId);setNormal(false);setPlacing(false);
    setWorkspaceMode(point.workspaceMode);
    setCaseId(point.caseId); setCaseView(point.caseView); setStudyTab(point.studyTab); setStudyTopic(point.studyTopic);
    setPathEntry(point.pathEntry); setSemesterEntry(point.semesterEntry); setIntegratedReviewStep(point.integratedReviewStep); setLabMode(point.labMode); setGuidedMotion(point.guidedMotion); setLabScope(point.labScope); setEcgExercise(point.ecgExercise);
    setBrainPreset(point.brainPreset); setPlantaoReview(point.plantaoReview); setPlantaoStart(point.plantaoStart); setPlantaoAtlas(point.plantaoAtlas);
    setVisualTask(point.visualTask); setVisualSelection(point.visualSelection); setUltrasoundMode(point.ultrasoundMode); setUltrasoundCase(point.ultrasoundCase);
    setSelected(point.selected); setName(point.name); setIsolatedId(point.isolatedId); setModelVariant(point.modelVariant); setSystem(point.system);
    setCut(point.cut); setPlane(point.plane); setExplode(point.explode); setMotion(point.motion); setAnkleMotion(point.ankleMotion);
    setAnkleInversion(point.ankleInversion); setLayoutMode(point.layoutMode); setTransparency(point.transparency); setHidden(point.hidden);
    setRegion(point.region); setPathology(point.pathology); setBeating(point.beating);
    setDrawer(null); setMobileNav(false); setSlice(null); setAtlasPoint(null);
    window.scrollTo({ top: 0 });
  }
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawer(null);
        setMobileNav(false);
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);
  const n = Number(period),
    lesson = lessons.find((l) => selected.includes(l.id)),
    activeCase = cases.find((c) => c.id === caseId) ?? cases[0];
  const clinicalPage=workspaceMode==='case' && caseView!=='publications';
  const inShift=workspaceMode==='plantao' && plantaoAtlas;
  const linked:ClinicalFocus|undefined=inShift? clinicalFocus(shiftId):clinicalPage ? (guided?custom:step.blind?undefined:clinicalFocus(activeCase.id,step.index)) :undefined;
  const operating=op.enabled&&clinicalPage;
  const finding=!operating&&atlasMode==='focus'?linked:undefined;
  const atlasStudio=clinicalPage&&caseView==='atlas'&&!operating;
  const regionalStudy=regionStudios[studyAtlasRegion];
  const regionalLayer=regionalStudy.layers[studyAtlasLayer];
  const regionFocusIds=useMemo(()=>{
    const folder=guideStart.folder;
    if(folder==='pelve')return pelvicContext(modelVariant);
    if(folder==='abdome')return abdominalContext(modelVariant);
    if(Object.hasOwn(regionStudios,folder))return modelVariant==='male'?regionalLayer.male:[];
    const group=atlasFolders[folder]?.groups[0];
    return group?matchingAtlasGuide(modelCatalog,group).slice(0,group.limit??32).flatMap(entry=>entry.sourceId?[entry.sourceId]:[]):[];
  },[guideStart.folder,modelVariant,regionalLayer,modelCatalog]);
  const builtIn=!atlasStudio&&(clinicalPage||inShift)&&atlasMode!=='source' && !(finding&&(fine||guided&&clinicalPage&&!scenario));
  const focusOrgans=useMemo(()=>{
    if (atlasStudio)return undefined;
    if (finding && !builtIn) return Array.from(new Set([finding.target, ...(finding.secondary?[finding.secondary]:[]), ...finding.context]));
    if(atlasMode==='source'&&(clinicalPage||workspaceMode==='ultrasound')&&guideMeshes?.length)return guideMeshes;
  },[atlasStudio,finding?.target,finding?.secondary,finding?.context,builtIn,atlasMode,clinicalPage,workspaceMode,guideMeshes]);
  const studioVisible=useMemo(()=>{
    if(!atlasStudio)return undefined;
    const selectedEntry=modelCatalog.find(e=>e.id===selected||e.aliases.includes(selected));
    return studioVisibleIds(modelCatalog,modelVariant,studioLayers,
      [...studioExtra,...(selectedEntry?.sourceId?[selectedEntry.sourceId]:[])],studioReveal);
  },[atlasStudio,modelCatalog,modelVariant,selected,studioLayers,studioExtra,studioReveal]);
  const variant=finding?(finding.female?'female':'male'):modelVariant;
  const catalogStructure = modelCatalog.find(entry => entry.id === selected) ??
    modelCatalog.find(entry => entry.aliases.includes(selected));
  const showAtlasSlice = workspaceMode === 'imaging' ||
    (workspaceMode === 'case' && activeCase.acquisition?.kind === 'ordered-series');
  const sliceMatchesHeart = slice?.region === 'thorax' || slice?.region === 'body';
  const visibleSlice = showAtlasSlice && (isolatedId !== 'heart' || sliceMatchesHeart) ? slice : null;
  const atlasExercise = workspaceMode === 'visual' && visualTask === 'atlas-patella';
  const echoWorkspace = workspaceMode === 'ultrasound' && ultrasoundMode === 'echo';
  const trainingWorkspace = echoWorkspace || ['home', 'semester5', 'integrated', 'plantao', 'lab', 'visual', 'library', 'review'].includes(workspaceMode);
  const showAtlas = !trainingWorkspace || atlasExercise || (workspaceMode === 'plantao' && plantaoAtlas);
  const needsModelCatalog = showAtlas || query.trim().length > 0 || drawer === 'structures';
  useEffect(() => {
    let active = true;
    if (!needsModelCatalog) return;
    setModelCatalog([]);
    getDetailedCatalog(modelVariant).then(items => { if (active) setModelCatalog(items); }).catch(console.error);
    return () => { active = false; };
  }, [modelVariant, needsModelCatalog]);

  const syncSequenceSlice = useCallback((index: number, total: number) => {
    const next = atlasSliceForSequence(activeCase.acquisition, index, total);
    if (next) setSlice(next);
  }, [activeCase]);
  const searchResults = useMemo(
    () => searchAtlasStructures(query, system, 60, [
      { id: 'heart', name: 'Coração', system: 'cardiovascular', objectCount: heartOrgans.length },
      ...modelCatalog.map(entry => ({
        ...entry,
        name: anatomyDisplayName(entry.id, entry.name, entry.sourceId),
      })),
    ]),
    [query, system, modelCatalog],
  );

  useEffect(() => {
    try {
      const p = readStudyValue('mapa-period'),
        s = readStudyValue('mapa-saved');
      if (p && Number(p) >= 1 && Number(p) <= 12) setPeriod(p);
      if (s && Array.isArray(JSON.parse(s))) setSaved(JSON.parse(s));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      writeStudyValue('mapa-period', period);
      writeStudyValue('mapa-saved', JSON.stringify(saved));
    } catch {}
  }, [period, saved]);
  const choose = (id: string, title: string) => {
    setSelected(id);
    setName(anatomyDisplayName(id, title));
    setPathology('');
  };
  const focusStructure = (id: string, title: string) => {
    setWorkspaceMode(current => ['home', 'integrated', 'lab', 'library', 'review', 'visual'].includes(current) ? 'case' : current);
    setCaseView('atlas');
    setGuideMeshes(undefined);
    op.open(false);setAtlasMode('source');setGuided(false);setNormal(false);
    if (workspaceMode === 'plantao') setPlantaoAtlas(true);
    if (id === 'heart') setModelVariant('male');
    choose(id, title);
    setSystem('all');
    setRegion('all');
    setLayoutMode('assembled');
    setCut(0);
    setIsolatedId(id);
    setHidden([]);
    setDrawer(null);
    setMobileNav(false);
  };
  const syncUltrasoundRegion = useCallback((zone: UltrasoundZone) => {
    const target=ultrasoundZones[zone], ids=ultrasoundAtlasReference[zone];
    setModelVariant('male');setAtlasMode('source');setGuideMeshes([...ids]);
    setSystem('all');setSelected(canonicalAtlasId(ids[0]));setName(target.label);
    setRegion('all');setIsolatedId('');setPathology('');setHidden([]);
  }, []);
  const openPaths = (entry?: typeof pathEntry) => {
    setPathEntry(entry);
    setWorkspaceMode('paths');
    setMobileNav(false);
    setDrawer(null);
    requestAnimationFrame(() => document.getElementById('study-paths')?.scrollIntoView({ block: 'nearest' }));
  };
  const openUltrasound = (id: UltrasoundCaseId = '148000') => {
    setUltrasoundCase(id);
    setUltrasoundMode('abdomen');
    setWorkspaceMode('ultrasound');
    setMobileNav(false);
    setSlice(null);
  };
  const openEcho = () => {
    openUltrasound();
    setUltrasoundMode('echo');
  };
  const focusPathStructure = (id: string, label: string, maleOnly?: boolean) => {
    if (maleOnly) setModelVariant('male');
    setExplode(0);
    setTransparency(0);
    setMotion(0);
    setAnkleMotion(0);
    setAnkleInversion(0);
    focusStructure(id, label);
    if (window.matchMedia('(max-width: 850px)').matches) {
      document.getElementById('atlas-panel')?.scrollIntoView({ block: 'start' });
    }
  };
  const resetAtlas = () => {
    setGuideMeshes(undefined);
    op.open(false);
    setNormal(false);setNearby(true);setPlacing(false);
    setWipe(undefined);
    setReset((v) => v + 1);
    setIsolatedId('');
    setCut(0);
    setExplode(0);
    setTransparency(0);
    setMotion(0);
    setAnkleMotion(0);
    setAnkleInversion(0);
    setLayoutMode('assembled');
    setRegion('all');
    setPathology('');
    setHidden([]);
    setSystem('all');
  };
  function openStudyHome() {
    if (initialStudyRoute(window.location.hash).workspace !== 'home') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    setWorkspaceMode('home');
    setMobileNav(false);
    setDrawer(null);
    window.scrollTo({ top: 0 });
  }
  function openSemester(id?: string, practice = false) {
    setSemesterEntry(id ? { id, practice } : undefined);
    setWorkspaceMode('semester5');
    setMobileNav(false);
    setDrawer(null);
    window.scrollTo({top:0});
  }
  function openIntegrated(reviewStep?: IntegratedReviewStep) {
    setIntegratedReviewStep(reviewStep);
    setWorkspaceMode('integrated');
    setMobileNav(false);
    setDrawer(null);
    window.scrollTo({ top: 0 });
  }
  function openTraining(view: 'plantao' | 'lab' | 'visual' | 'library' | 'review', review?: PlantaoReview) {
    if (view === 'plantao') {
      setPlantaoVisited(true);
      setPlantaoAtlas(false);
      setPlantaoReview(review);
      if (review) setPlantaoStart(undefined);
    }
    setWorkspaceMode(view);
    setMobileNav(false);
    setDrawer(null);
    window.scrollTo({ top: 0 });
  }
  function startPlantao(area: string, random: boolean) {
    setPlantaoStart({ area, random, request: ++plantaoRequest.current });
    openTraining('plantao');
  }
  function openImmersive(scope: LabScale = 'heart') {
    setLabScope(scope);
    openLab('3d');
  }
  function openFunctionalBrain(preset: BrainScenarioId = 'normal') {
    setBrainPreset(preset); setLabScope('brain'); setLabMode('3d'); openTraining('lab');
  }
  function openLab(mode = labMode, guided = false) {
    setGuidedMotion(guided);
    setBrainPreset(undefined);
    setLabMode(mode);
    openTraining('lab');
  }
  function openEcg(exercise?: string) {
    setEcgExercise(exercise);
    openLab('ecg');
  }
  function openCase(id?: string, question = false) {
    if (id) setCaseId(id);
    resetAtlas();setSelected('');setName('Corpo integrado');setAtlasMode(question?'body':'focus');setStep({index:0,blind:question});setGuided(false);setSlice(null);
    setOpenCaseQuestion(question);
    setWorkspaceMode('case');
    setCaseView('case');
    setMobileNav(false);
  }
  function openAtlas(view: typeof caseView = 'atlas') {
    openCase();
    setAtlasMode(view==='atlas'?'overview':'source');setSelected('');setName('Referência anatômica');
    setCaseView(view);
    if (view === 'publications') {
      requestAnimationFrame(() => document.querySelector('.publication-column')?.scrollIntoView({ behavior: 'smooth' }));
    } else {
      window.scrollTo({ top: 0 });
    }
  }
  function revealAtlasStructures(ids:readonly string[], id='', label=''){
    setIsolatedId('');
    setStudioExtra(previous=>[...new Set([...previous,...ids])]);
    const layers=modelCatalog.flatMap(e=>e.sourceId&&ids.includes(e.sourceId)&&studioCatalogLayer(e.system)?[studioCatalogLayer(e.system)!]:[]);
    setStudioLayers(previous=>[...new Set([...previous,...layers])]);
    if(id)setSelected(id);
    if(label)setName(label);
  }
  function frameAtlasStructures(ids:readonly string[]){
    revealAtlasStructures(ids);
    setStudioFocus([...ids]);setStudioFrame(n=>n+1);
  }
  function viewGuide(ids:string[], id:string, label:string, frame=false) {
    if(atlasStudio){
      revealAtlasStructures(ids,id,label);
      if(frame)frameAtlasStructures(ids);
    }else{
      resetAtlas();
      setAtlasMode('source');setGuided(false);setName(label);setSelected(id);
      setGuideMeshes(ids);
    }
    if(window.matchMedia('(max-width:850px)').matches)
      requestAnimationFrame(()=>document.getElementById('atlas-panel')?.scrollIntoView({block:'start'}));
  }
  function openRegionalStudy(region:StudyAtlasRegion,layer=0){
    setStudyAtlasRegion(region);setStudyAtlasLayer(layer);
    if(guideStart.folder!==region)setGuideStart(s=>({folder:region,key:s.key+1}));
  }
  function viewAbdominalDissection(detail:Detail, segment=0){
    resetAtlas();setAtlasMode('body');op.open(true,detail,segment);
    setName('Dissecção abdominal');
    requestAnimationFrame(()=>document.getElementById('atlas-panel')?.scrollIntoView({block:'nearest'}));
  }
  function viewCaseReference(source:string,label:string) {
    setModelVariant('male');
    viewGuide([source],canonicalAtlasId(source),label);
    setCaseView('case');
  }
  function openImaging() {
    setWorkspaceMode('imaging');
    setMobileNav(false);
    resetAtlas();
  }
  function openSplImaging() {
    openImaging();
    requestAnimationFrame(()=>{
      const details=document.querySelector<HTMLDetailsElement>('#spl-abdomen-import');
      if(details){details.open=true;details.querySelector('summary')?.focus({preventScroll:true});details.scrollIntoView({block:'start'});}
    });
  }

  function openNavDrawer(panel: Drawer) {
    setDrawer(panel);
    setMobileNav(false);
  }
  const navItem = (label: string, Icon: typeof Home, action: () => void, current = false, modifier = '') => (
    <button className={`nav-item ${modifier}`} aria-current={current ? 'page' : undefined} onClick={action}>
      <Icon /> {label}
    </button>
  );
  function chooseVisual(id: VisualId | null) {
    setVisualTask(id);
    setVisualSelection('');
    setVisualRevision(value => value + 1);
  }
  function openLibraryCase(item: LibraryCase) {
    if (item.id === '2604') openIntegrated();
    else if (item.destination === 'case') openCase(item.id);
    else if (item.destination === 'path') openPaths({ id: 'joelho', step: 'Caso' });
    else openUltrasound(item.id);
  }
  function openReview(destination: ReviewDestination) {
    switch (destination.kind) {
      case 'semester5': openSemester(destination.id, destination.practice ?? true); break;
      case 'ecg': openEcg(destination.id); break;
      case 'path': openPaths({ id: destination.id, step: 'Questões', question: destination.question }); break;
      case 'case': openCase(destination.id, true); break;
      case 'curriculum': openStudy('quiz', destination.id); break;
      case 'visual': chooseVisual(destination.id); openTraining('visual'); break;
      case 'plantao': openTraining('plantao', destination.review); break;
      case 'integrated': openIntegrated(destination.id === 'image' ? 1 : 2); break;
    }
  }
  const locate = () => {
    if (activeCase.id==='PMC13855788-tc') {viewAbdominalDissection('hepatic',7);return;}
    if(clinicalPage){
      resetAtlas();setStep(old=>({...old,blind:false}));setAtlasMode('focus');
      document.getElementById('atlas-panel')?.scrollIntoView({block:'nearest'});return;
    }
    setRegion('all');
    setLayoutMode('assembled');
    setTransparency(0);
    setSystem(activeCase.system);
    setSelected(activeCase.region);
    setName(activeCase.region === 'cerebrum' ? 'Encéfalo' : 'Metacarpos');
    setIsolatedId(activeCase.region);
    setPathology(
      activeCase.id === '2604'
        ? 'cerebrum@right'
        : activeCase.id === '87566'
          ? 'cerebrum@left'
          : activeCase.region,
    );
    setHidden([]);
    setCut(0);
    setExplode(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  useEffect(
    () =>
      registerStudyTool(
        (document as Document & { modelContext?: Context }).modelContext,
        (id, p) =>
          flushSync(() => {
            const item = lessons.find((l) => l.id === id)!;
            focusStructure(id, item.name);
            setPeriod(String(p));
          }),
        lessons.map((l) => l.id),
      ),
    [],
  );

  return (
    <div className="clinical-dashboard" id="top">
      <header className="clinical-topbar">
        <button
          className="mobile-menu"
          aria-label={mobileNav ? 'Fechar navegação' : 'Abrir navegação'}
          aria-expanded={mobileNav}
          aria-controls="clinical-navigation"
          onClick={() => setMobileNav(!mobileNav)}
        >
          {mobileNav ? <X /> : <Menu />}
        </button>
        <a className="clinical-brand" href="#top" onClick={(event) => { event.preventDefault(); openStudyHome(); }}>
          <span>
            <Activity />
          </span>
          <strong>
            Mapa Clínico<small>Do corpo à clínica</small>
          </strong>
        </a>
        <div className="search-wrap">
          <label className="global-search">
            <Search />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => query && setDrawer('structures')}
              aria-label="Buscar no catálogo"
              placeholder="Buscar estruturas do atlas…"
            />
          </label>
          {query && (
            <button onClick={() => setDrawer('structures')}>
              {searchResults.length} {searchResults.length === 1 ? 'resultado' : 'resultados'}
            </button>
          )}
        </div>
        <button className="saved-button" onClick={() => setDrawer('lists')}>
          <BookOpen /> Minhas listas <span>{saved.length || ''}</span>
        </button>
        <button
          className="icon-button"
          title="Itens salvos"
          onClick={() => setDrawer('lists')}
        >
          <Bookmark />
        </button>
        <div className="period">
          <span>Meu período</span>
          <Select value={period} onValueChange={(v) => setPeriod(v || '2')}>
            <SelectTrigger aria-label="Período da faculdade">
              <SelectValue>{period}º período</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => (
                <SelectItem key={i} value={String(i + 1)}>
                  {i + 1}º período
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <StudyProfiles />
      </header>
      <div className="clinical-body">
        <nav id="clinical-navigation" aria-label="Navegação principal" className={`clinical-sidebar${mobileNav ? ' open' : ''}`}>
          {navItem('Início', Home, openStudyHome, workspaceMode === 'home', 'nav-overview')}
          {navItem('Casos e prática', Library, () => openTraining('library'), workspaceMode === 'library' || workspaceMode === 'integrated' || workspaceMode === 'plantao')}
          {navItem('Áreas de estudo', BookOpen, () => openSemester(), workspaceMode === 'semester5')}
          {navItem('Minha revisão', ListChecks, () => openTraining('review'), workspaceMode === 'review')}
          {navItem('Atlas 3D', Layers, () => openAtlas(), workspaceMode === 'case' && caseView === 'atlas')}
          <details className="clinical-tools">
            <summary className="nav-item"><Layers /> Ferramentas de estudo <ChevronRight className="nav-chevron" /></summary>
            <div>
              <h2 className="nav-heading">Anatomia e imagem</h2>
              {navItem('Encéfalo funcional', Brain, () => openFunctionalBrain(), workspaceMode === 'lab' && labScope === 'brain' && brainPreset !== undefined)}
              <details className="nav-systems">
                <summary className="nav-item"><Heart /> Sistemas do corpo <ChevronRight className="nav-chevron" /></summary>
                <div>
                  {systems.map(([id, label, Icon]) => (
                    <button key={id} className="nav-item" aria-pressed={system === id} onClick={() => {
                      if (!showAtlas || atlasExercise) openAtlas();
                      setSystem(id);
                      setIsolatedId('');
                      setMobileNav(false);
                      document.getElementById('atlas-panel')?.scrollIntoView({ block: 'nearest' });
                    }}><Icon /> {label}</button>
                  ))}
                </div>
              </details>
              {navItem('Imagens (TC, RM, RX)', ScanLine, openImaging, workspaceMode === 'imaging')}
              {navItem('Simulador de USG', Activity, () => openUltrasound(), workspaceMode === 'ultrasound' && !echoWorkspace)}
              {navItem('Simulador de ecocardiografia', Activity, openEcho, echoWorkspace)}
              {navItem('Artérias e territórios', Activity, () => openStudy('vessels'), workspaceMode === 'study' && studyTab === 'vessels')}
              <h2 className="nav-heading">Prática</h2>
              {navItem('Caso integrado · AVC', Brain, () => openIntegrated(), workspaceMode === 'integrated')}
              {navItem('Caso em estudo', Focus, () => openCase(), workspaceMode === 'case' && caseView === 'case')}
              {navItem('Modo Plantão', Stethoscope, () => openTraining('plantao'), workspaceMode === 'plantao')}
              {navItem('Percursos de estudo', BookOpen, () => openPaths(), workspaceMode === 'paths')}
              {navItem('Laboratório integrado', Activity, () => openLab(), workspaceMode === 'lab')}
              {navItem('Treino visual', Focus, () => openTraining('visual'), workspaceMode === 'visual')}
              {navItem('Simulados e questões', ListChecks, () => openStudy('quiz'), workspaceMode === 'study' && studyTab === 'quiz')}
              <h2 className="nav-heading">Material de consulta</h2>
              {navItem('Minhas listas', Bookmark, () => openNavDrawer('lists'))}
              {navItem('Mapas mentais', Brain, () => openNavDrawer('maps'))}
              {navItem('Publicações', Newspaper, () => openAtlas('publications'), workspaceMode === 'case' && caseView === 'publications')}
              {navItem('Protocolos e diretrizes', Library, () => openNavDrawer('protocols'))}
              {navItem('Roteiro da faculdade', BookOpen, () => openStudy('topics'), workspaceMode === 'study' && studyTab === 'topics')}
            </div>
          </details>
        </nav>
        <main className={`dashboard-stage workspace-${workspaceMode}${atlasStudio ? ' workspace-atlas-studio' : ''}${trainingWorkspace ? ' workspace-training' : ''}${showAtlas && trainingWorkspace ? ' training-with-atlas' : ''}`}>
          {workspaceMode !== 'home' && <div className="study-waypoint" aria-label="Local atual e retorno">
            <button type="button" onClick={returnToStudy}><ArrowLeft size={16} aria-hidden="true" /> {previousWorkspace && previousWorkspace.state.workspaceMode !== 'home' ? `Voltar: ${previousWorkspace.title}` : 'Voltar ao início'}</button>
            <span aria-current="page">{workspaceStop.title}</span>
          </div>}
          {showAtlas && (atlasExercise ? (
            <section className="atlas-column training-atlas" id="atlas-panel" aria-label="Modelo do joelho sem rótulos">
              <Suspense fallback={<p className="atlas-loading">Preparando joelho 3D…</p>}>
                <Atlas key="training-knee" modelVariant="male" organs={kneeOrgans} selected={visualSelection}
                  system="all" isolate={false} explode={0} cut={0} plane="axial" beating={false} motion={0}
                  pathology="" hidden={[]} reset={visualRevision} onSelect={setVisualSelection} />
              </Suspense>
              <div className="atlas-help"><Move3D /> Arraste para girar · clique para selecionar</div>
            </section>
          ) : <section className={'atlas-column'+(operating?' operating':'')+(clinicalPage||inShift?' has-clinical-mode':'')+(atlasStudio?' atlas-studio':'')} id="atlas-panel">
            <div className="column-tabs">
              <button className="active" onClick={() => setDrawer(null)}>
                Atlas 3D
              </button>
              {(
                [
                  ['anatomia', 'Anatomia'],
                  ['funcao', 'Função'],
                  ['clinica', 'Clínica'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => {
                    setLessonTab(id);
                    setDrawer('lesson');
                  }}
                >
                  {label}
                </button>
              ))}
              {(selected === 'heart' || selected === 'cerebrum') && <button className="atlas-lab-link"
                aria-label="Explorar no Laboratório 3D" onClick={() => openImmersive(selected === 'heart' ? 'heart' : 'brain')}><Layers size={14}/> Lab 3D</button>}
            </div>
            {atlasStudio&&<>
              <div className="atlas-studio-intro"><small>ACERVO ANATÔMICO</small><h2>Atlas 3D integrado</h2>
                <p>{variant==='female'?'NIH HRA · tronco e pelve · estruturas disponíveis':'Z-Anatomy / BodyParts3D · um corpo, várias camadas'}</p>
              </div>
              <nav className="atlas-studio-layers unified-layers" aria-label="Mostrar ou ocultar camadas">
                {(Object.keys(studioLayerNames) as UnifiedLayer[]).map(layer=><button type="button" key={layer}
                  aria-pressed={studioLayers.includes(layer)} disabled={variant==='female'&&layer==='muscular'}
                  onClick={()=>setStudioLayers(prev=>prev.includes(layer)?prev.filter(item=>item!==layer):[...prev,layer])}>{studioLayerNames[layer]}</button>)}
                <button type="button" aria-pressed={studioReveal}
                  onClick={()=>{if(!studioReveal)setStudioLayers(['skeletal','muscular','organs']);else setStudioLayers(studioInitialLayers);setStudioReveal(v=>!v);}}>{studioReveal?'Voltar às principais':'Revelar tudo'}</button>
              </nav>
              <div className="atlas-unified-navigation">
                <label>Modelo <select aria-label="Modelo do corpo" value={modelVariant} onChange={e=>changeModel(e.target.value==='female'?'female':'male')}><option value="male">Masculino</option><option value="female">Feminino · tronco e pelve</option></select></label>
                <label>Estudar região
                  <select aria-label="Estudar região no corpo" value={guideStart.folder} onChange={e=>{
                    const folder=e.target.value;
                    if(Object.hasOwn(regionStudios,folder))openRegionalStudy(folder as StudyAtlasRegion);
                    else {setGuideStart(s=>({folder,key:s.key+1}));if(folder==='pelve')revealAtlasStructures(pelvicContext(variant),'','Pelve e vias urinárias');}
                  }}>
                    <option value="abdome">Abdômen</option><option value="pelve">Pelve e vias urinárias</option>
                    {Object.entries(atlasFolders).filter(([region])=>region!=='abdome'&&region!=='pelve').map(([region,entry])=><option key={region} value={region}>{entry.label}</option>)}
                  </select>
                </label>
                <button type="button" disabled={!regionFocusIds.length} onClick={()=>frameAtlasStructures(regionFocusIds)}>Focar região</button>
                <button type="button" onClick={()=>{setStudioFocus([]);setStudioFrame(n=>n+1);}}>Recentrar</button>
              </div>
              {guideStart.folder==='pelve'&&<p className="atlas-studio-note">{variant==='female'?'Bexiga, útero, reto, sigmoide e partes dos rins no mesmo corpo.':'Bexiga, próstata, sigmoide e rins no mesmo corpo. Sem malha íntegra de reto neste acervo.'}</p>}
              {variant==='female'&&!regionFocusIds.length&&<p className="atlas-studio-note">Esta região não está disponível no tronco feminino. Selecione o modelo masculino para estudar a região.</p>}
              {variant==='male'&&Object.hasOwn(regionStudios,guideStart.folder)&&<details className="atlas-unified-study">
                <summary>{regionalStudy.label} · estruturas e simulações</summary>
                <div className="atlas-studio-regions" aria-label="Roteiros que revelam estruturas neste corpo">
                    {regionalStudy.layers.map((layer,index)=><button key={layer.label} aria-pressed={studyAtlasLayer===index} onClick={()=>{setStudyAtlasLayer(index);revealAtlasStructures(layer.male,'',layer.label);}}>{layer.label}</button>)}
                </div>
                <p className="atlas-studio-note">{regionalLayer.note}</p>
                <nav className="atlas-studio-regional-links" aria-label="Estudo associado">
                  {studyAtlasRegion==='coracao'&&<><button onClick={()=>openImmersive('heart')}>Ciclo cardíaco · simulação</button><button onClick={openEcho}>Ecocardiografia · simulador</button></>}
                  {studyAtlasRegion==='encefalo'&&<><button onClick={()=>openImmersive('brain')}>Função cerebral · simulação</button><button onClick={()=>openCase('2604')}>Caso de AVC · TC</button></>}
                  <a href={regionalStudy.reference} target="_blank" rel="noreferrer">Referência anatômica</a>
                </nav>
              </details>}
              <p className="atlas-studio-note">Não há pele registrada nestes modelos. <a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noreferrer">Pele BodyParts3D · referência externa</a>.</p>
            </>}
            {atlasStudio&&guideStart.folder==='abdome'&&<div className="atlas-studio-simulator"><button onClick={()=>viewAbdominalDissection('abdomen')}>Simulador de incisão · separado</button></div>}
            {(clinicalPage||inShift)&&<div className="clinical-mode">


              {clinicalPage&&!atlasStudio&&<button aria-pressed={operating} onClick={()=>{resetAtlas();setAtlasMode('body');op.open(!operating)}}>{caseView==='atlas'?'Fechar simulador':'Dissecar'}</button>}
              {clinicalPage&&<button onClick={()=>openLab('hand')}>Mão ao vivo</button>}
              {clinicalPage&&<button onClick={()=>openLab('leg')}>Perna ao vivo</button>}
              {!operating&&<button aria-pressed={plate} onClick={()=>setPlate(v=>!v)}>Legendas</button>}
              {!atlasStudio&&<button aria-pressed={builtIn&&!finding} onClick={()=>{resetAtlas();setAtlasMode('body')}}>Corpo 3D</button>}
              {linked&&caseView!=='atlas'&&<button aria-pressed={!!finding} onClick={()=>{resetAtlas();setAtlasMode('focus')}}>Achado do caso</button>}
              {!atlasStudio&&<button aria-pressed={atlasMode==='source'} onClick={()=>{resetAtlas();setAtlasMode('source')}}>Referência</button>}
            </div>}
            {clinicalPage&&caseView==='atlas'&&!operating&&guideMeshes?.length ? <div className="clinical-mode"><button type="button" onClick={()=>{const section=document.getElementById('atlas-plane-current')??document.getElementById('atlas-guide-title');section?.focus({preventScroll:true});section?.scrollIntoView({block:'start'});}}>Voltar à camada estudada</button></div> : null}
            {operating?op.controls:finding?<div className="clinical-focus-title"><strong>{finding.title||patterns[finding.kind].label}</strong>
            <span>{finding.region}{finding.phase?' · '+finding.phase:''}</span></div>:<>
            <div className="atlas-search-row">
              <label>
                <Search />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setDrawer('structures');
                  }}
                  aria-label="Buscar estrutura no modelo"
                  placeholder="Buscar estrutura + Enter…"
                />
              </label>
              {!atlasStudio&&<><button className={'body-option ' + (modelVariant === 'male' ? 'active' : '')} aria-label="Modelo masculino" onClick={() => changeModel('male')}>♂</button>
              <button className={'body-option ' + (modelVariant === 'female' ? 'active' : '')} aria-label="Modelo feminino: tronco" onClick={() => changeModel('female')}>♀</button></>}
            </div>
            {!atlasStudio&&<div className="atlas-system-select">
              <span>Sistema</span>
              <Select
                value={system}
                onValueChange={(v) => {
                  setSystem(v || 'all');
                  setIsolatedId('');
                }}
              >
                <SelectTrigger>
                  <SelectValue>
                    {systems.find((s) => s[0] === system)?.[1]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {systems.map(([id, label]) => (
                    <SelectItem value={id} key={id}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>}
            </>}
            <Suspense
              fallback={
                <div className="atlas-loading">Preparando visualização 3D…</div>
              }
            >
              <Atlas studio={atlasStudio} unified={atlasStudio} visibleStructures={studioVisible}
                frameRequest={atlasStudio?studioFrame:undefined} frameStructures={atlasStudio?studioFocus:undefined}
                surgery={operating?op.state:undefined}
                plate={!operating&&plate&&(clinicalPage||inShift)&&!placing&&(!atlasStudio||!!selected)}
                originalBody={builtIn}
                organs={focusOrgans}
                disease={finding&&{...finding,amount:normal?0:finding.amount,showContext:nearby,
                  onAnchor:guided&&placing?(anchor)=>{setCustom(m=>({...m,anchor}));setPlacing(false)}:undefined}}
                modelVariant={variant}
                slice={clinicalPage&&(guided||!finding&&!(guideMeshes?.length&&caseView==='case'))?null:visibleSlice}
                system={atlasStudio?'all':system}
                selected={selected}
                isolate={isolate}
                isolateSelection={isolatedId}
                markers={!operating&&!finding && atlasMarkers && !wipe}
                wipe={!finding && wipe ? (isolate || system !== 'all' || region !== 'all' ? {...wipe,mode:'scan'} : wipe) : undefined}
                onWipe={setWipe}
                onDetails={(id, label) => { choose(id, label); setLessonTab('anatomia'); setDrawer('lesson'); }}
                explode={explode}
                cut={cut}
                plane={plane}
                beating={atlasStudio?studioMotion:beating}
                motion={motion}
                pathology={pathology}
                hidden={hidden}
                reset={reset}
                onSelect={choose}
                onLandmark={workspaceMode === 'imaging' ? setAtlasPoint : undefined}
                transparency={transparency}
                layoutMode={layoutMode}
                region={atlasStudio?'all':region}
                ankleMotion={ankleMotion}
                ankleInversion={ankleInversion}
              />
            </Suspense>
            {operating?null:finding?<div className="clinical-focus-actions">
              <small>{placing?'Clique no órgão para posicionar o foco':'Ilustração anatômica · localização aproximada'}</small>
              <div>{(!guided||scenario)&&<button aria-pressed={fine} onClick={()=>setFine(v=>!v)}>{fine?'Malha detalhada':'Malha autoral'}</button>}<button aria-pressed={normal} onClick={()=>setNormal(v=>!v)}>{normal?'Mostrar alteração':'Ver sem alteração'}</button>
              {!!finding.context.length&&<button aria-pressed={nearby} onClick={()=>setNearby(v=>!v)}>{nearby?'Isolar':'Ver vizinhos'}</button>}
              <button onClick={()=>setReset(r=>r+1)}>Recentrar</button></div>
            </div>:<>
            <div className="atlas-float-tools">
              <button type="button" className={wipe ? 'active' : ''} aria-pressed={!!wipe}
                onClick={() => setWipe(wipe ? undefined : { mode: 'skeleton', percent: 50 })}>
                <Columns2 /><span>Comparar</span>
              </button>
              <button type="button" className={atlasMarkers && !wipe ? 'active' : ''} aria-pressed={atlasMarkers && !wipe}
                onClick={() => { if (wipe) {setWipe(undefined); setAtlasMarkers(true);} else setAtlasMarkers(value => !value); }}>
                <CircleDot />
                <span>Marcadores</span>
              </button>
              {selected && <button type="button" onClick={() => { setLessonTab('anatomia'); setDrawer('lesson'); }}>
                <BookOpen />
                <span>Ficha</span>
              </button>}
              <button
                disabled={!selected}
                className={isolate ? 'active' : ''}
                onClick={() => setIsolatedId(isolate ? '' : selected)}
              >
                <Focus />
                <span>Isolar</span>
              </button>
              <button
                disabled={!selected}
                onClick={() => {
                  setHidden([...hidden, selected]);
                  setIsolatedId('');
                }}
              >
                <Activity />
                <span>Ocultar</span>
              </button>
              <button
                className={(atlasStudio?studioMotion:beating) ? 'active' : ''}
                onClick={() => atlasStudio?setStudioMotion(!studioMotion):setBeating(!beating)}
              >
                <Heart />
                <span>Movimento</span>
              </button>
              <button onClick={resetAtlas}>
                <RotateCcw />
                <span>Resetar</span>
              </button>
            </div>
            <div className="atlas-help">
              <Move3D /> Arraste para girar
              <br />
              <span>Role para ampliar · Clique para selecionar</span>
            </div>
            <details className="dissection-panel">
              <summary>
                <SlidersHorizontal /> Dissecação e movimentos
              </summary>
              <div>
                <button type="button" onClick={() => openLab(region === 'ankle' ? 'leg' : 'hand', true)}>Animações guiadas e esforço muscular</button>
                <label>
                  Região
                  <Select
                    value={region}
                    onValueChange={(v) => {
                      setRegion((v || 'all') as typeof region);
                      setIsolatedId('');
                      setSystem('all');
                      setHidden([]);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue>
                        {
                          {
                            all: 'Corpo inteiro',
                            arm: 'Braço',
                            ankle: 'Tornozelo',
                          }[region]
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Corpo inteiro</SelectItem>
                      <SelectItem value="arm">Braço</SelectItem>
                      <SelectItem value="ankle">Tornozelo</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
                <label>
                  Organização
                  <div className="layout-buttons">
                    <button
                      className={layoutMode === 'assembled' ? 'active' : ''}
                      onClick={() => setLayoutMode('assembled')}
                    >
                      Corpo
                    </button>
                    <button
                      className={layoutMode === 'layers' ? 'active' : ''}
                      onClick={() => setLayoutMode('layers')}
                    >
                      Camadas
                    </button>
                    <button
                      className={layoutMode === 'grid' ? 'active' : ''}
                      onClick={() => setLayoutMode('grid')}
                    >
                      <Grid3X3 />
                      Grade
                    </button>
                  </div>
                </label>
                <label>
                  Transparência {transparency}%
                  <Slider
                    value={[transparency]}
                    onValueChange={(v) =>
                      setTransparency(Array.isArray(v) ? v[0] : v)
                    }
                  />
                </label>
                {region === 'ankle' && (
                  <label>
                    Movimento do tornozelo {ankleMotion}°
                    <Slider
                      min={-35}
                      max={45}
                      value={[ankleMotion]}
                      onValueChange={(v) =>
                        setAnkleMotion(Array.isArray(v) ? v[0] : v)
                      }
                    />
                  </label>
                )}
                {region === 'ankle' && (
                  <label>
                    Inversão / eversão {ankleInversion}°
                    <Slider
                      min={-20}
                      max={20}
                      value={[ankleInversion]}
                      onValueChange={(v) =>
                        setAnkleInversion(Array.isArray(v) ? v[0] : v)
                      }
                    />
                  </label>
                )}
                {region === 'arm' && (
                  <label>
                    Flexão do cotovelo esquerdo {motion}°
                    <Slider
                      min={0}
                      max={120}
                      value={[motion]}
                      onValueChange={(v) =>
                        setMotion(Array.isArray(v) ? v[0] : v)
                      }
                    />
                  </label>
                )}
                <label>
                  Afastamento {explode}%
                  <Slider
                    value={[explode]}
                    onValueChange={(v) =>
                      setExplode(Array.isArray(v) ? v[0] : v)
                    }
                  />
                </label>
                <label>
                  Plano de corte
                  <select
                    aria-label="Plano de corte"
                    value={plane}
                    onChange={(e) => setPlane(e.target.value)}
                  >
                    <option value="sagital">Sagital</option>
                    <option value="coronal">Coronal</option>
                    <option value="axial">Axial</option>
                  </select>
                </label>
                <label>
                  Corte anatômico {cut}%
                  <Slider
                    value={[cut]}
                    onValueChange={(v) => setCut(Array.isArray(v) ? v[0] : v)}
                  />
                </label>
                <small>
                  Movimentos geométricos aproximados; não simulam tensão ou
                  deformação dos tecidos.
                </small>
              </div>
            </details>
            <div className="atlas-selection" aria-live="polite">{name||'Toque em uma estrutura para explorar'}<small>{builtIn?'Corpo clínico · modelo didático':modelVariant === 'female' ? 'Modelo feminino real · tronco e pelve' : 'Modelo masculino detalhado'}</small></div>
            {!atlasStudio&&<div className="model-switch">
              <button className={modelVariant === 'male' ? 'active' : ''} onClick={() => changeModel('male')}>Masculino</button>
              <button className={modelVariant === 'female' ? 'active' : ''} onClick={() => changeModel('female')}>{builtIn?'Feminino':'Feminino · tronco'}</button>
            </div>}
            </>}
            {workspaceMode === 'paths' && <a className="path-atlas-return" href="#study-paths">Voltar ao percurso</a>}
          </section>)}
          <section className="case-column">
            {plantaoVisited && <div hidden={workspaceMode !== 'plantao'}><Suspense fallback={<p className="training-screen">Carregando plantão…</p>}>
              <Plantao key={plantaoReview ? plantaoReview.caseId + '/' + (plantaoReview.clinical ? 'clinical/' : '') + plantaoReview.decision : plantaoStart?.request ?? 'full'} review={plantaoReview} start={plantaoStart} visible={workspaceMode === 'plantao'}
                onAtlas={(id, label, encounter) => {
                  focusPathStructure(id, label, true);
                  setShiftId(encounter);setAtlasMode(clinicalFocus(encounter)?'focus':'source');setNearby(true);
                  requestAnimationFrame(() => document.getElementById('atlas-panel')?.scrollIntoView({ block: 'nearest' }));
                }}
                onCloseAtlas={() => setPlantaoAtlas(false)}
                onUltrasound={() => openUltrasound('27525')}
                onIntegrated={() => openIntegrated()}
                onVisual={id => { chooseVisual(id); openTraining('visual'); }} />
            </Suspense></div>}
            {workspaceMode === 'home' ? <StudyHome progress={readIntegratedProgress()} area={homeCaseArea} setArea={setHomeCaseArea} onCase={() => openIntegrated()} onSemester={() => openSemester()} onEcg={() => openEcg()}
              onEcho={openEcho} onAtlas={() => openAtlas()} onImaging={openImaging} onPlantao={startPlantao}
              onReview={() => openTraining('review')} onLibrary={() => openTraining('library')} />
            : workspaceMode === 'semester5' ? <Suspense fallback={<p role="status">Carregando áreas de estudo…</p>}>
              <SemesterStudy key={semesterEntry?.id ?? 'browse'} initialId={semesterEntry?.id} practice={semesterEntry?.practice} />
            </Suspense>
            : workspaceMode === 'integrated' ? <Suspense fallback={<p className="training-screen" role="status">Abrindo o caso de AVC…</p>}>
              <IntegratedClinicalCase key={integratedReviewStep ?? 'session'}
                reviewStep={integratedReviewStep} period={n} />
            </Suspense>
            : workspaceMode === 'lab' ? <section className="integrated-lab" aria-labelledby="integrated-lab-title">
              <header className="integrated-lab-header">
                <span className="training-icon"><Activity size={23} /></span>
                <h1 id="integrated-lab-title">Laboratório integrado</h1>
                <nav aria-label="Ferramentas do laboratório">
                  <button type="button" aria-pressed={labMode === 'ecg'} onClick={() => setLabMode('ecg')}><Activity size={16} /> ECG e Holter</button>
                  <button type="button" aria-pressed={labMode === '3d'} onClick={() => setLabMode('3d')}><Layers size={16} /> Anatomia 3D</button>
                  <button type="button" aria-pressed={labMode==='hand'} onClick={()=>{setGuidedMotion(false);setLabMode('hand')}}><Hand size={16}/> Mão ao vivo</button>
                  <button type="button" aria-pressed={labMode==='leg'} onClick={()=>{setGuidedMotion(false);setLabMode('leg')}}><Footprints size={16}/> Perna ao vivo</button>
                  <button type="button" onClick={openEcho}><Activity size={16} /> Ecocardiografia</button>
                </nav>
              </header>
              <Suspense fallback={<p className="training-screen" role="status">Carregando laboratório…</p>}>
                {labMode==='leg'?<LegLab guided={guidedMotion} setGuided={setGuidedMotion}/>:labMode === 'hand'?<HandLab guided={guidedMotion} setGuided={setGuidedMotion}/>:labMode === 'ecg' ? <EcgLab key={ecgExercise ?? 'learn'} initialExercise={ecgExercise} onAnatomy={() => openImmersive('heart')} />
                : <Lab3D key={brainPreset ?? 'anatomy'} initialBrainScenario={brainPreset} scope={labScope} setScope={setLabScope} period={n} onImaging={openImaging} onEcg={() => openEcg()}
                    onStroke={() => openIntegrated(integratedReviewStep)}
                    onAtlas={scope => focusPathStructure(scope === 'heart' ? 'heart' : 'cerebrum', scope === 'heart' ? 'Coração' : 'Encéfalo', true)} />}
              </Suspense>
            </section>
            : workspaceMode === 'plantao' ? null
            : workspaceMode === 'visual' || workspaceMode === 'library' || workspaceMode === 'review' ? (
              <Suspense fallback={<p className="training-screen">Carregando área de estudo…</p>}>
                {workspaceMode === 'visual' ? <VisualTraining taskId={visualTask} setTaskId={chooseVisual}
                    atlasSelection={visualSelection} selectAtlas={setVisualSelection} atlasRevision={visualRevision} />
                  : workspaceMode === 'library' ? <CaseLibrary onOpen={openLibraryCase} onIntegrated={() => openIntegrated()} onEcg={() => openEcg()} onPractice={mode => openTraining(mode)} />
                  : <ReviewCenter onOpen={openReview} />}
              </Suspense>
            )
            : workspaceMode === 'paths' ? (
              <StudyPaths period={n} entry={pathEntry} modelVariant={modelVariant} onLocate={focusPathStructure}
                onOpenBiliary={() => openUltrasound('27525')}
                onOpenStroke={() => openIntegrated()} />
            ) : workspaceMode==='case'&&caseView==='atlas' ? <Suspense fallback={<p role="status">Abrindo regiões do Atlas…</p>}>
                <AtlasNavigator key={guideStart.key} initialFolder={guideStart.folder} onFolderChange={folder=>{
                  setGuideStart(s=>({...s,folder}));
                  if(Object.hasOwn(regionStudios,folder)){setStudyAtlasRegion(folder as StudyAtlasRegion);setStudyAtlasLayer(0);}
                  if(folder==='pelve')revealAtlasStructures(pelvicContext(variant),'','Pelve e vias urinárias');
                }} model={modelVariant} catalog={modelCatalog} selected={selected}
                  onView={viewGuide} onAbdominalDissection={viewAbdominalDissection} onUltrasound={openUltrasound} onModel={changeModel} onCase={id=>id?openCase(id):openTraining('library')} onImaging={openImaging} onSplImaging={openSplImaging}
                  onLab={id=>{if(id==='hand'||id==='leg')openLab(id);else openImmersive(id);}} />
               </Suspense> : workspaceMode === 'study' ? <StudyPanel key={studyTopic ?? 'browse'} initialTopic={studyTopic} modelVariant={modelVariant} period={n} onLocate={focusStructure} initialTab={studyTab} /> : workspaceMode === 'imaging' ? <ImagingWorkbench onBackToAtlas={()=>openAtlas()} onSlice={setSlice} casePreview={activeCase} period={n} onLocateCase={locate} onSelectCase={setCaseId} onFocusStructure={(id, label) => { if (modelVariant === 'female') setModelVariant('male'); focusStructure(id, label); }} onPreviewModality={modality => { const match = cases.find(item => item.modality === modality); if (match) setCaseId(match.id); }} dicomFiles={activeCase.acquisition?.kind === 'dicom-series' ? activeCase.acquisition.files : undefined} atlasPoint={atlasPoint} modelVariant={modelVariant} /> : workspaceMode === 'ultrasound' ? (echoWorkspace ? <Suspense fallback={<p role="status">Preparando simulador de eco…</p>}><EchoSimulator /></Suspense> : <UltrasoundSimulator key={ultrasoundCase} initialCaseId={ultrasoundCase} onSelectRegion={syncUltrasoundRegion} />) : <>
            <div className="case-switcher">
              <Select
                value={guided?'guided-'+(scenario?.target??'custom'):caseId}
                onValueChange={(v) => {
                  const next=scenarios.find(s=>'guided-'+s.target===v);
                  if(!next){openCase(v||cases[0].id);return;}
                  openCase();setGuided(true);setScenario(next);setCustom(modelOf(next));
                }}
              >
                <SelectTrigger>
                  <SelectValue>{guided?scenario?.title||custom.title||custom.region:activeCase.title}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {cases.map((c) => (
                    <SelectItem value={c.id} key={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                  {scenarios.map(s=><SelectItem value={'guided-'+s.target} key={s.target}>Estudo · {s.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {operating&&<BloodPanel key={op.state.field} field={op.state.field} title={guided?custom.title:activeCase.title} female={modelVariant==='female'} />}
            {guided?<CaseAdjustments scenario={scenario} setScenario={setScenario} model={custom} setModel={action=>{op.open(false);setCustom(action);setNormal(false);setAtlasMode('focus')}} placing={placing} setPlacing={setPlacing}
                onAtlas={(id,label,female)=>{setModelVariant(female?'female':'male');focusStructure(id,label)}}/>:<CaseStudy
              onClinicalStep={onClinicalStep}
              key={caseId + String(openCaseQuestion)}
              item={activeCase}
              period={n}
              openQuestion={openCaseQuestion}
              onOpenDicom={openImaging}
              onLocate={locate}
              onAtlasReference={viewCaseReference}
              onHepaticSegment={()=>viewAbdominalDissection('hepatic',7)}
              caseIndex={cases.indexOf(activeCase)}
              caseCount={cases.length}
              onPreviousCase={() =>
                openCase(
                  cases[
                    (cases.indexOf(activeCase) + cases.length - 1) %
                      cases.length
                  ].id,
                )
              }
              onNextCase={() =>
                openCase(
                  cases[(cases.indexOf(activeCase) + 1) % cases.length].id,
                )
              }
              onSequenceSlice={syncSequenceSlice}
            />}
            </>}
          </section>
          {!trainingWorkspace && <section className="publication-column">
            <Discoveries />
          </section>}
        </main>
      </div>
      {showAtlas && <section className="clinical-bottom">
        <div>
          <BookOpen />
          <span>
            <strong>Uma estrutura. Muitos caminhos.</strong>
            <small>Integre anatomia, imagem, casos e evidências.</small>
          </span>
        </div>
        <div>
          <Layers />
          <span>
            <strong>{modelCatalog.length.toLocaleString('pt-BR')}</strong>
            <small>Estruturas catalogadas</small>
          </span>
        </div>
        <div>
          <ScanLine />
          <span>
            <strong>{modelCatalog.reduce((sum, item) => sum + item.objectCount, 0).toLocaleString('pt-BR')}</strong>
            <small>Objetos anatômicos 3D</small>
          </span>
        </div>
        <div>
          <Newspaper />
          <span>
            <strong>PubMed</strong>
            <small>Publicações atualizadas</small>
          </span>
        </div>
        <b>
          Conhecimento aplicado
          <br />
          para um cuidado melhor.
        </b>
      </section>}
      {drawer && (
        <div className="drawer-backdrop" onClick={() => setDrawer(null)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Painel de estudo"
            className="feature-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              aria-label="Fechar painel"
              className="drawer-close"
              onClick={() => setDrawer(null)}
            >
              <X />
            </button>
            {drawer === 'lesson' ? (
              <>
                <h2>{name}</h2>
                <AnatomyDetails
                  key={selected + ':' + lessonTab}
                  id={selected}
                  name={name}
                  metadata={catalogStructure}
                  initial={lessonTab}
                  period={n}
                  showTitle={false}
                />
              </>
            ) : (
              <DrawerContent
                drawer={drawer}
                results={searchResults}
                saved={saved}
                setSaved={setSaved}
                focus={focusStructure}
                currentName={name}
                currentLesson={lesson}
                selectCase={(id) => {
                  openCase(id);
                  setDrawer(null);
                  setTimeout(
                    () =>
                      document
                        .querySelector('.case-column')
                        ?.scrollIntoView({ behavior: 'smooth' }),
                    10,
                  );
                }}
              />
            )}
          </section>
        </div>
      )}
      <footer className="atlas-credits">Atlas: <a href="/models/detailed/LICENSE" target="_blank" rel="noreferrer">Z-Anatomy / BodyParts3D · CC BY-SA 4.0; feminino NIH HRA · CC BY 4.0</a> · Visualização e organização adaptadas · Ensino não comercial</footer>
      <Install />
    </div>
  );
}

function DrawerContent({
  drawer,
  results,
  saved,
  setSaved,
  focus,
  selectCase,
  currentName,
  currentLesson,
}: {
  currentName: string;
  currentLesson?: (typeof lessons)[number];
  drawer: Drawer;
  results: ReturnType<typeof searchAtlasStructures>;
  saved: string[];
  setSaved: (v: string[]) => void;
  focus: (id: string, name: string) => void;
  selectCase: (id: string) => void;
}) {
  if (drawer === 'questions')
    return (
      <>
        <h2>Simulados e questões</h2>
        <p>Escolha um caso e responda antes de revelar os achados.</p>
        <div className="drawer-grid">
          {cases.map((item) => (
            <button key={item.id} onClick={() => selectCase(item.id)}>
              <CircleHelp />
              {item.title}
              <ChevronRight />
            </button>
          ))}
        </div>
      </>
    );
  if (drawer === 'protocols')
    return (
      <>
        <h2>Protocolos e referências</h2>
        <p>Fontes educacionais revisadas por estrutura.</p>
        <div className="drawer-grid">
          {lessons.map((item) => (
            <a
              key={item.id}
              href={item.source}
              target="_blank"
              rel="noreferrer"
            >
              {item.name}
              <ArrowUpRight />
            </a>
          ))}
        </div>
      </>
    );
  if (drawer === 'maps')
    return (
      <>
        <h2>Mapa de conexões</h2>
        <p>Conecte anatomia, função, clínica e radiologia.</p>
        <div className="connection-map">
          <strong>{currentName}</strong>
          {currentLesson && (
            <>
              {[
                ['Anatomia', currentLesson.anatomia],
                ['Função', currentLesson.funcao],
                ['Clínica', currentLesson.clinica],
                ['Radiologia', currentLesson.bridge],
              ].map(([title, text]) => (
                <article key={title}>
                  <b>{title}</b>
                  <p>{text}</p>
                </article>
              ))}
            </>
          )}
        </div>
        <div className="drawer-grid">
          {lessons.map((item) => (
            <button key={item.id} onClick={() => focus(item.id, item.name)}>
              <Brain />
              {item.name}
              <ChevronRight />
            </button>
          ))}
        </div>
      </>
    );
  if (drawer === 'lists')
    return (
      <>
        <h2>Minhas listas</h2>
        <p>Estruturas salvas neste navegador.</p>
        <div className="drawer-grid">
          {lessons.map((item) => {
            const picked = saved.includes(item.id);
            return (
              <button
                className={picked ? 'saved' : ''}
                key={item.id}
                onClick={() =>
                  setSaved(
                    picked
                      ? saved.filter((id) => id !== item.id)
                      : [...saved, item.id],
                  )
                }
              >
                <Bookmark />
                {item.name}
                <span>{picked ? 'Salvo' : 'Salvar'}</span>
              </button>
            );
          })}
        </div>
      </>
    );
  return (
    <>
      <h2>Estruturas do atlas</h2>
      <p>
        {results.length
          ? 'Selecione uma estrutura no catálogo.'
          : 'Nenhum resultado. Tente outro termo.'}{' '}
        O acervo atual contém apenas o modelo masculino; as variantes feminina e
        pediátrica ainda estão indisponíveis.
      </p>
      <div className="drawer-grid">
        {results.map((item) => (
          <button key={item.id} onClick={() => focus(item.id, item.name)}>
            {item.name}
            <small>
              {item.system} · {item.objectCount} objeto(s)
            </small>
            <ChevronRight />
          </button>
        ))}
      </div>
    </>
  );
}
