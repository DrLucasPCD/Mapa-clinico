import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import {
  catalogueLayout,
  inAtlasRegion,
  isFootStructure,
  type AtlasGroup,
} from './atlas-layout';
import LayerWipe, {type Wipe} from './LayerWipe';
import { styleSurface, surfaceControls, inComparison } from './anatomy-surface';
import {anatomyPlate} from './plate';
import {dissection,fields,wall,detailLabels,inDetail,type Surgery} from './dissection';
import {clinicalBody} from './clinical-body';
import {diseaseGeometry} from './disease-geometry';
import type {Effect} from './disease-model';
import AtlasSurface from './AtlasSurface';
import { loadDetailedModel, detailedStructureMatches, loadStandaloneSkin, getDetailedCatalog, detailedModelBounds } from './detailed-models';
import { keyForAtlasScope, pendingUnifiedFiles, unifiedFilter, type UnifiedEntry } from './atlas-unified';
import { relativeSlice, type AtlasGuide } from './atlas-slice';
import { atlasMetricCut, atlasMetricPlanes, atlasMetricRange, type AtlasMetricPlane } from './atlas-metric';
import './atlas-metric.css';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { heartLighting, isHeartStructure } from './heart-model';
import { prepareHeartMotion, type HeartRig } from './heart-motion';
import { heartCycle } from './heart-cycle';
import AnatomyMarkers, { type AnatomyMarker } from './AnatomyMarkers';
import { createAnatomyMarkerProjection } from './anatomy-marker-projection';
import { anatomyDisplayName, chamberOrBrainMarkers, getAnatomyDetail } from './anatomy-details';
export type AtlasProps = {
  plate?: boolean;
  surgery?:Surgery;
  originalBody?: boolean;
  sourceOverview?: string;
  studio?: boolean;
  frameRegion?: boolean;
  /** Assemble one reference body; visibility does not rebuild the viewer. */
  unified?: boolean;
  visibleSystems?: readonly string[];
  visibleStructures?: readonly string[];
  /** Increment only on explicit ‘frame visible structures’ action. */
  frameRequest?: number;
  frameStructures?: readonly string[];
  studioSkin?: boolean;
  standaloneSkinUrl?: string;
  studioSkeleton?: boolean;
  disease?: Effect & {context:string[]; secondary?:string; lateral:boolean; showContext:boolean; onAnchor?:(index:number)=>void};
  wipe?: Wipe;
  onWipe?: (next: Wipe | undefined) => void;
  modelVariant?: 'male' | 'female';
  slice?: AtlasGuide | null;
  system: string;
  selected: string;
  isolate: boolean;
  isolateSelection?: string;
  markers?: boolean;
  explode: number;
  cut: number;
  plane: string;
  beating: boolean;
  motion: number;
  pathology: string;
  hidden: string[];
  reset: number;
  organs?: readonly string[];
  /** Optional exploration modes used by the compact atlas controls. */
  transparency?: number;
  layoutMode?: 'assembled' | 'layers' | 'grid';
  region?: 'all' | 'arm' | 'ankle';
  /** Simplified ankle motion, in degrees. It rotates the available ankle/foot geometry. */
  ankleMotion?: number;
  /** Inversion/eversion of the foot, in degrees. */
  ankleInversion?: number;
  onSelect: (id: string, name: string) => void;
  onDetails?: (id: string, name: string) => void;
  onLandmark?: (landmark: { point: number[]; label: string; variant: 'male' | 'female' }) => void;
};
export default function Atlas(props: AtlasProps) {
  const labels=useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null),
    current = useRef(props);
  current.current = props;
  const buildOrgansKey=props.unified?keyForAtlasScope(props.organs):props.organs;
  const metricBounds = useRef<((selection: string) => T.Box3 | null) | null>(null);
  const metricClip = useRef<{ plane: AtlasMetricPlane; metres: number } | null>(null);
  const [metricRevision, setMetricRevision] = useState(0);
  const [metric, setMetric] = useState(false);
  const [metricPlane, setMetricPlane] = useState<AtlasMetricPlane>('axial');
  const [metricOffset, setMetricOffset] = useState<number | null>(null);
  const [status, setStatus] = useState('Carregando atlas anatômico…');
  const [contextUnavailable, setContextUnavailable] = useState(false);
  const [rendererAttempt, setRendererAttempt] = useState(0);
  const [points, setPoints] = useState<AnatomyMarker[]>([]);
  const [activeMarker, setActiveMarker] = useState('');
  const markerElements = useRef(new Map<string, HTMLDivElement>());
  useEffect(() => {
    if (!host.current) return;
    let disposed = false,
      contextIsLost = false,
      frame = 0;
    const el = host.current;
    metricClip.current=null;
    setPoints([]);
    metricBounds.current = null;
    setContextUnavailable(false);
    setStatus('Carregando modelo anatômico detalhado…');
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setStatus(
        'Seu dispositivo não disponibilizou WebGL. Use a lista de estruturas para estudar.',
      );
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.localClippingEnabled = true;
    renderer.outputColorSpace = T.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const surface = surfaceControls();
    let lastMode = '';
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(34, 1, 0.01, 1000);
    camera.position.set(0, 0.95, 3.7);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.enableDamping = true;
    controls.minDistance = props.disease ? .003 : .032;
    if (props.disease) { camera.near = .0001; camera.updateProjectionMatrix(); }
    controls.maxDistance = 500;
    const studio=!!props.studio;
    if(studio) {renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;}
    const ambient = new T.HemisphereLight(studio?0xfff4e4:0xdff7ff,studio?0xa7b6c0:0x31404c,studio?1.5:3);
    scene.add(ambient);
    const key = new T.DirectionalLight(studio?0xfff5e6:0xffffff,studio?2.2:3);
    key.position.set(2, 3, 4);
    scene.add(key);
    const rim = new T.DirectionalLight(studio?0xe9f1ff:0x72e1e2,studio?1.25:2);
    rim.position.set(-2, 1, -2);
    scene.add(rim);
    const slicePlane = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x32dced, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false }));
    slicePlane.visible = false;
    scene.add(slicePlane);
    let renderedSlice: AtlasGuide | null | undefined;
    const meshes: T.Mesh[] = [],
      clip = new T.Plane(new T.Vector3(1, 0, 0), 10),
      ray = new T.Raycaster(),
      pointer = new T.Vector2();
    let plate:ReturnType<typeof anatomyPlate>|undefined;
    let lastPlate=0;
    let studioLabel='';
    let operation:ReturnType<typeof dissection>|undefined;
    let lastEmpty: boolean | undefined;
    let lastReset = -1,
      lastFocus = '',
      model: T.Group;
    const groupCenters = new Map<string, T.Vector3>(),
      gridOffsets = new Map<string, T.Vector3>(),
      anklePivots = new Map<'left' | 'right', T.Vector3>();
    let simulation: ReturnType<typeof diseaseGeometry> | undefined;
    let affected: T.Mesh | undefined;
    let secondary: T.Mesh | undefined;
    let additional: ReturnType<typeof diseaseGeometry> | undefined;
    let heartRig: HeartRig | undefined;
    let lastHeartTime = -1;
    let heartLightingActive = false;
    const markerProjection = createAnatomyMarkerProjection();
    let markerKey = '';
    let focusedMarker = '';
    let markerMeshes = new Map<string, T.Mesh>();
    let visibleMarkerMeshes: T.Mesh[] = [];
    const match = (m: T.Mesh, id: string) =>
      detailedStructureMatches(m, id);
    const unified=Boolean(props.unified&&!props.surgery&&!props.originalBody&&!props.disease&&!props.standaloneSkinUrl&&!props.studioSkin);
    const variant=props.modelVariant??'male';
    const loadPriority = (p:AtlasProps)=>({systems:p.visibleSystems,structures:p.visibleStructures,system:p.system});
    let catalog:UnifiedEntry[]=[];
    let askingCatalog=false, catalogError=false, pendingLayer=false, requestedFilterChanged=false;
    let oldSystems:AtlasProps['visibleSystems'],oldStructures:AtlasProps['visibleStructures'],oldSystem:string|undefined;
    const residentFiles=new Set<string>(),failedFiles=new Set<string>();
    let layerPredicate:ReturnType<typeof unifiedFilter>|null=null;
    let framedRequest=props.frameRequest??0;
    let meshRevision=0,visibilitySignature="";
    if(unified)renderer.domElement.dataset.atlasModel=variant;
    const loadBase = () => props.standaloneSkinUrl ? loadStandaloneSkin(props.standaloneSkinUrl) : props.studioSkin ? Promise.resolve().then(()=>{
      const [skin,...otherLayers]=wall('abdomen');
      otherLayers.forEach(m=>{m.geometry.dispose();(Array.isArray(m.material)?m.material:[m.material]).forEach(mat=>mat.dispose());});
      const group=new T.Group();group.add(skin);return group;
    }) : props.originalBody ? Promise.resolve().then(() => clinicalBody(props.modelVariant === 'female')) : loadDetailedModel(props.modelVariant ?? 'male', (message) => { if (!disposed) setStatus(message); }, props.organs, props.sourceOverview, props.studioSkeleton, ()=>disposed);
    function acceptGroup(group:T.Group,first:boolean) {
        if (disposed) { group.traverse((o) => { if (o instanceof T.Mesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } }); return; }
        const incoming=group.children.slice();
        if(first){
          model=group;
          lastReset=-1;
          scene.add(model);
        }else{
          model.add(...group.children.slice());
        }
        if(first&&props.surgery){
          for(const layer of wall(props.surgery.field))model.add(layer);
          operation=dissection(renderer.domElement,camera,model,meshes,()=>current.current.surgery);
        }
        model.updateMatrixWorld(true);
        const batch=first?model.children:incoming;
        for(const obj of batch)obj.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          const m = o as T.Mesh;
          const source = Array.isArray(m.material) ? m.material : [m.material];
          const material = source.map((value) => {
            const cloned = value as T.MeshStandardMaterial;
            m.userData.surface = styleSurface(m, cloned, surface);
            cloned.clippingPlanes = [clip];
            cloned.side = T.DoubleSide;
            return cloned;
          });
          m.material = Array.isArray(m.material) ? material : material[0];
          m.userData.referenceMatrix = m.matrixWorld.clone();
          m.userData.original = m.position.clone();
          m.userData.scale = m.scale.clone();
          m.userData.quaternion = m.quaternion.clone();
          m.userData.materials = material;
          m.userData.colors = material.map((value) => value.color.clone());
          m.userData.opacities = material.map((value) => value.opacity);
          m.userData.isHeart = isHeartStructure(String(m.userData.anatomyId));
          m.geometry.computeBoundingBox();
          m.userData.center = m.geometry
            .boundingBox!.getCenter(new T.Vector3())
            .applyMatrix4(m.matrixWorld);
          if(unified)m.userData.unifiedEntry={
            sourceId:m.userData.sourceId,id:m.userData.anatomyId,
            system:m.userData.anatomySystem,aliases:m.userData.aliases,envelope:Boolean(m.userData.isEnvelope),
          };
          meshes.push(m);
        });
        // The GLB contains several mesh fragments per selectable structure.
        // Derive their bounds from the loaded geometry, then move each whole
        // structure as a unit when the catalogue/grid view is requested.
        const grouped = new Map<string, T.Box3>();
        if(!unified)meshes.forEach((mesh) => {
          const id = String(mesh.userData.anatomyId || mesh.uuid);
          const box = grouped.get(id) ?? new T.Box3();
          box.expandByObject(mesh);
          grouped.set(id, box);
        });
        metricBounds.current = selection => {
          const bounds = new T.Box3();
          for (const m of meshes) {
            if (m.geometry.boundingBox && match(m, selection)) bounds.union(m.geometry.boundingBox);
          }
          return bounds.isEmpty() ? null : bounds;
        };
        setMetricRevision(revision => revision + 1);
        const disease = current.current.disease;
        if (disease) {
          affected = meshes.find(mesh => mesh.userData.sourceId === disease.target);
          if (affected) simulation = diseaseGeometry(affected, disease.lateral, disease.kind);
          if(disease.secondary){
            secondary=meshes.find(mesh=>mesh.userData.sourceId===disease.secondary);
            if(secondary) additional=diseaseGeometry(secondary,disease.lateral,disease.kind);
          }
        } else if(!props.surgery && !heartRig && meshes.some(mesh=>mesh.userData.isHeart))
          heartRig = prepareHeartMotion(meshes.filter(mesh => mesh.userData.isHeart));
        ++meshRevision;
        const groups: AtlasGroup[] = [];
        grouped.forEach((box, id) => {
          const center = box.getCenter(new T.Vector3());
          groupCenters.set(id, center);
          const size = box.getSize(new T.Vector3());
          groups.push({ id, center, size });
          if (/talus/.test(id))
            anklePivots.set(
              id.endsWith('left') ? 'left' : 'right',
              center.clone(),
            );
        });
        catalogueLayout(groups).forEach((target, id) => {
          const center = groupCenters.get(id)!;
          gridOffsets.set(
            id,
            new T.Vector3(target.x, target.y, target.z).sub(center),
          );
        });
    }
    function showFailure(error:unknown){
      if(disposed)return;
      console.error('Falha no modelo anatômico',error);
      setStatus('Não foi possível carregar o modelo. Verifique a conexão e tente novamente.');
    }
    if(unified){
      acceptGroup(new T.Group(),true);
      askingCatalog=true;
      const selection=props.organs&&new Set(props.organs);
      getDetailedCatalog(variant).then(rows=>{
        if(disposed)return;
        catalog=selection?rows.filter(row=>selection.has(row.sourceId)):rows;
        askingCatalog=false;
        refreshUnified();
      }).catch(error=>{askingCatalog=false;catalogError=true;showFailure(error);});
    }else loadBase().then(group=>{acceptGroup(group,true);if(!disposed)setStatus('');}).catch(showFailure);
    function refreshUnified(){
      if(!unified||askingCatalog||catalogError||pendingLayer||disposed)return;
      const filter=loadPriority(current.current);
      const next=pendingUnifiedFiles(catalog,filter,residentFiles,failedFiles)[0];
      if(!next)return;
      pendingLayer=true;
      lastEmpty=undefined;
      setStatus('Carregando camadas do mesmo modelo…');
      loadDetailedModel(variant,undefined,catalog.filter(row=>row.sourceFile===next).map(row=>row.sourceId!),undefined,false,()=>disposed).then(group=>{
        if(disposed)return acceptGroup(group,false);
        acceptGroup(group,false);
        residentFiles.add(next);
      }).catch(error=>{
        if(disposed)return;
        failedFiles.add(next);console.warn('Camada anatômica indisponível',next,error);
      }).finally(()=>{
        pendingLayer=false;
        if(disposed)return;
        lastEmpty=undefined;
        refreshUnified();
      });
    }
    const resize = () => {
      if (contextIsLost) return;
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    let down = [0, 0];
    const start = (e: PointerEvent) => {
      down = [e.clientX, e.clientY];
    };
    const hitTest = () => ray.intersectObjects(meshes.filter(m => m.visible &&
      ((pointer.x+1)*renderer.domElement.width*.5 >= surface.split.value || m.userData.surface.halfVisible.value)))
      .find(hit => clip.distanceToPoint(hit.point) >= 0);
    const pick = (e: PointerEvent) => {
      if(current.current.surgery)return;
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = el.getBoundingClientRect();
      pointer.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        (-(e.clientY - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(pointer, camera);
      const effect = current.current.disease;
      if (effect?.onAnchor) {
        if (effect.onAnchor && affected) {
          const hit = ray.intersectObject(affected, false)[0];
          if (hit?.face && hit.barycoord) {
            const {x,y,z} = hit.barycoord;
            effect.onAnchor(x >= y && x >= z ? hit.face.a : y >= z ? hit.face.b : hit.face.c);
          }
        }
        return;
      }
      const hit = hitTest();
      if (hit) {
        const m = hit.object;
        if (m instanceof T.Mesh && current.current.markers) {
          markerProjection.capture(m, hit);
          setActiveMarker(m.userData.anatomyId);
        }
        const referencePoint = m.worldToLocal(hit.point.clone());
        if (m instanceof T.Mesh && m.morphTargetInfluences?.some(value => value !== 0) && hit.barycoord && hit.face) {
          // Interpolate the rest-pose triangle so registration uses the reference atlas.
          const base = m.geometry.getAttribute('position');
          const { a,b,c } = hit.face;
          const { x,y,z } = hit.barycoord;
          const vertex = new T.Vector3();
          referencePoint.fromBufferAttribute(base,a).multiplyScalar(x)
            .addScaledVector(vertex.fromBufferAttribute(base,b),y)
            .addScaledVector(vertex.fromBufferAttribute(base,c),z);
        }
        referencePoint.applyMatrix4(m.userData.referenceMatrix);
        current.current.onLandmark?.({
          point: [referencePoint.x * 1000, -referencePoint.z * 1000, referencePoint.y * 1000],
          label: m.userData.sourceName || m.name,
          variant: current.current.modelVariant ?? 'male',
        });
        current.current.onSelect(m.userData.anatomyId, anatomyDisplayName(m.userData.anatomyId, m.userData.sourceName || m.name, m.userData.sourceId));
      }
    };
    const doublePick = (e: MouseEvent) => {
      if (current.current.disease || current.current.surgery) return;
      const r = el.getBoundingClientRect();
      pointer.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        (-(e.clientY - r.top) / r.height) * 2 + 1,
      );
      ray.setFromCamera(pointer, camera);
      const hit = hitTest();
      if (!hit) return;
      const box = new T.Box3().setFromObject(hit.object);
      if (box.isEmpty()) return;
      const center = box.getCenter(new T.Vector3());
      const distance = Math.max(
        box.getSize(new T.Vector3()).length() * 1.8,
        0.045,
      );
      controls.target.copy(center);
      camera.position.copy(center).add(new T.Vector3(0, 0, distance));
      controls.update();
      setActiveMarker(hit.object.userData.anatomyId);
      current.current.onSelect(hit.object.userData.anatomyId, anatomyDisplayName(hit.object.userData.anatomyId, hit.object.userData.sourceName || hit.object.name, hit.object.userData.sourceId));
    };
    const contextLost = (e: Event) => {
      e.preventDefault();
      contextIsLost = true;
      cancelAnimationFrame(frame);
      setContextUnavailable(true);
    };
    const contextRestored = () => {
      if (disposed || !contextIsLost) return;
      contextIsLost = false;
      resize();
      setContextUnavailable(false);
      frame = requestAnimationFrame(animate);
    };
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      contextRestored,
    );
    renderer.domElement.addEventListener('pointerdown', start);
    renderer.domElement.addEventListener('pointerup', pick);
    renderer.domElement.addEventListener('dblclick', doublePick);
    const keyboard = (e: KeyboardEvent) => {
      const offset = camera.position.clone().sub(controls.target),
        s = new T.Spherical().setFromVector3(offset);
      if (e.key === 'ArrowLeft') s.theta -= 0.12;
      else if (e.key === 'ArrowRight') s.theta += 0.12;
      else if (e.key === 'ArrowUp') s.phi = Math.max(0.1, s.phi - 0.12);
      else if (e.key === 'ArrowDown')
        s.phi = Math.min(Math.PI - 0.1, s.phi + 0.12);
      else if (e.key === '+' || e.key === '=') s.radius *= 0.9;
      else if (e.key === '-') s.radius *= 1.1;
      else return;
      e.preventDefault();
      camera.position
        .copy(controls.target)
        .add(new T.Vector3().setFromSpherical(s));
    };
    el.addEventListener('keydown', keyboard);
    const animate = (time: number) => {
      if (disposed || contextIsLost) return;
      frame = requestAnimationFrame(animate);
      const p = current.current;
      controls.enabled=!p.surgery||p.surgery.tool==='orbit';
      operation?.tick(time);
      if (p.disease) {simulation?.update(p.disease);additional?.update(p.disease);}
      const isolated = p.isolate ? p.isolateSelection ?? p.selected : '';
      const focusOnHeart = isolated === 'heart';
      if (focusOnHeart !== heartLightingActive) {
        heartLightingActive = focusOnHeart;
        ambient.color.setHex(focusOnHeart ? heartLighting.ambient.sky : 0xdff7ff);
        ambient.groundColor.setHex(focusOnHeart ? heartLighting.ambient.ground : 0x31404c);
        ambient.intensity = focusOnHeart ? heartLighting.ambient.intensity : 3;
        key.color.setHex(focusOnHeart ? heartLighting.key.color : 0xffffff);
        key.intensity = focusOnHeart ? heartLighting.key.intensity : 3;
        key.position.fromArray(focusOnHeart ? heartLighting.key.position : [2, 3, 4]);
        rim.color.setHex(focusOnHeart ? heartLighting.rim.color : 0x72e1e2);
        rim.intensity = focusOnHeart ? heartLighting.rim.intensity : 2;
        rim.position.fromArray(focusOnHeart ? heartLighting.rim.position : [-2, 1, -2]);
      }
      const heartTime = p.beating && (!p.layoutMode || p.layoutMode === 'assembled') && !p.explode ? time/1000 : 0;
      if (heartRig && (lastHeartTime !== heartTime)) {
        heartRig.update(heartCycle(heartTime));
        lastHeartTime = heartTime;
      }
      clip.normal.set(
        p.plane === 'sagital' ? 1 : 0,
        p.plane === 'axial' ? 1 : 0,
        p.plane === 'coronal' ? 1 : 0,
      );
      clip.constant =
        p.cut === 0
          ? 10
          : p.plane === 'axial'
            ? -((p.cut / 100) * 1.8)
            : 0.4 - (p.cut / 100) * 0.8;
      if (metricClip.current) {
        const active = metricClip.current;
        clip.normal.set(active.plane === 'sagital' ? 1 : 0,
          active.plane === 'axial' ? 1 : 0, active.plane === 'coronal' ? 1 : 0);
        clip.constant = -active.metres;
      }
      slicePlane.visible = Boolean(p.slice) && !metricClip.current && (!p.layoutMode || p.layoutMode === 'assembled');
      if (p.slice && p.slice !== renderedSlice) {
        if ('patientCorners' in p.slice) {
          const patientToAtlas = new T.Matrix4().fromArray(p.slice.atlasToPatient).invert();
          const [first, second, third, fourth] = p.slice.patientCorners.map(corner => {
            const { x, y, z } = new T.Vector3(...corner).applyMatrix4(patientToAtlas);
            return new T.Vector3(x / 1000, z / 1000, -y / 1000);
          });
          const u = second.sub(first), v = fourth.sub(first);
          slicePlane.position.copy(first).add(third).multiplyScalar(.5);
          slicePlane.scale.set(u.length(), v.length(), 1);
          u.normalize(); v.normalize();
          slicePlane.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u, v, new T.Vector3().crossVectors(u, v).normalize()));
        } else {
          const { axis, position, bounds } = relativeSlice(p.slice);
          const center = new T.Vector3((bounds.x[0]+bounds.x[1])/2, (bounds.y[0]+bounds.y[1])/2, (bounds.z[0]+bounds.z[1])/2);
          center[axis] = position;
          slicePlane.position.copy(center);
          slicePlane.rotation.set(axis === 'y' ? -Math.PI/2 : 0, axis === 'x' ? Math.PI/2 : 0, 0);
          slicePlane.scale.set(axis === 'x' ? bounds.z[1]-bounds.z[0] : bounds.x[1]-bounds.x[0], axis === 'y' ? bounds.z[1]-bounds.z[0] : bounds.y[1]-bounds.y[0], 1);
        }
      }
      renderedSlice = p.slice;
      if(unified&&(oldSystems!==p.visibleSystems||oldStructures!==p.visibleStructures||oldSystem!==p.system||!layerPredicate)){
        oldSystems=p.visibleSystems;oldStructures=p.visibleStructures;oldSystem=p.system;
        layerPredicate=unifiedFilter(loadPriority(p));
        ++meshRevision;
        lastEmpty=undefined;
        requestedFilterChanged=true;
        refreshUnified();
      }
      surface.split.value = p.wipe ? renderer.domElement.width * p.wipe.percent / 100 : -1;
      if (meshes.length && p.wipe && lastMode !== p.wipe.mode) {
        lastMode = p.wipe.mode;
        for (const m of meshes) m.userData.surface.halfVisible.value = Number(inComparison(p.wipe.mode, m.userData.anatomySystem));
      }
      for (const m of meshes) {
        const id = String(m.userData.anatomyId),
          sys = m.userData.anatomySystem,
          materials = m.userData.materials as T.MeshStandardMaterial[],
          center = groupCenters.get(id) ?? (m.userData.center as T.Vector3),
          inRegion = inAtlasRegion(p.region, id, center);
        m.visible =
          (unified&&layerPredicate
            ?layerPredicate(m.userData.unifiedEntry as UnifiedEntry)
            :p.system === 'all' ? (!m.userData.isEnvelope || p.isolate) : sys === p.system) &&
          inRegion &&
          (!p.isolate || match(m, isolated)) &&
          !p.hidden.some((id) => match(m, id));
        const sourceId=String(m.userData.sourceId);
        const calmerOverview=studio&&p.originalBody&&p.system==='all'&&!p.wipe&&!p.isolate&&!p.explode;
        if(calmerOverview&&/^(eye|iris|pupil)-/.test(id)&&!match(m,p.selected))m.visible=false;
        if(p.surgery)m.visible=!m.userData.lifted&&(!p.surgery.deep||inDetail(p.surgery.detail??p.surgery.field,sourceId,sys));
        if(m.userData.territory && p.surgery?.detail!=='hepatic')m.visible=false;
        if(p.surgery?.detail==='hepatic'&&p.surgery.segment){
          const n=p.surgery.segment;
          m.visible=m.visible && (m.userData.territory===n || sourceId==='segmental_portal_'+n || sourceId==='portal_vein' || (n>1&&sourceId===(n<=4?'left_portal_branch':'right_portal_branch')));
        }
        if (p.disease) m.visible = m === affected || m === secondary || (p.disease.showContext && p.disease.context.includes(m.userData.sourceId));
        if(unified&&!m.visible)continue;
        m.position.copy(m.userData.original);
        m.scale.copy(m.userData.scale);
        m.quaternion.copy(m.userData.quaternion);
        if (p.explode) {
          const v = (m.userData.center as T.Vector3)
            .clone()
            .sub(new T.Vector3(0, 0.9, 0));
          v.y *= 0.2;
          m.position.addScaledVector(v, p.explode / 100);
        }
        if (p.layoutMode === 'layers') {
          const layerOrder: Record<string, number> = {
            muscular: -2,
            skeletal: -1,
            nervous: 0,
            cardiovascular: 1,
            lymphatic: 2,
          };
          m.position.x += (layerOrder[sys] ?? 3) * 0.55;
        } else if (p.layoutMode === 'grid') {
          // `gridOffsets` is calculated per anatomyId, so a named structure
          // remains intact even when it is made of many GLB mesh fragments.
          m.position.add(gridOffsets.get(id) ?? new T.Vector3());
        }
        if (
          p.motion &&
          /radius|ulna|carpal|metacarp|phalanx.*(hand|finger|thumb)|scaphoid|lunate|triquetr|pisiform|trapezium|trapezoid|capitate|hamate/.test(
            id,
          ) &&
          id.endsWith('left')
        ) {
          const pivot = new T.Vector3(0.229, 1.096, -0.024),
            q = new T.Quaternion().setFromAxisAngle(
              new T.Vector3(1, 0, 0),
              (-p.motion * Math.PI) / 180,
            );
          m.position.sub(pivot).applyQuaternion(q).add(pivot);
          m.quaternion.premultiply(q);
        }
        if (
          (p.ankleMotion || p.ankleInversion) &&
          (isFootStructure(id) || center.y < 0.085)
        ) {
          const side = center.x >= 0 ? 'left' : 'right';
          const pivot = anklePivots.get(side) ?? center;
          const q = new T.Quaternion().setFromAxisAngle(
            new T.Vector3(1, 0, 0),
            ((p.ankleMotion ?? 0) * Math.PI) / 180,
          );
          if (p.ankleInversion)
            q.premultiply(
              new T.Quaternion().setFromAxisAngle(
                new T.Vector3(0, 0, 1),
                (p.ankleInversion * Math.PI) / 180,
              ),
            );
          m.position.sub(pivot).applyQuaternion(q).add(pivot);
          m.quaternion.premultiply(q);
        }
        const ghost=p.surgery?.translucent && (p.surgery.detail==='hepatic'&&m.userData.territory || p.surgery.detail==='peritoneum'&&sourceId.startsWith('fold_') ||p.surgery.detail==='foregut'&&['pancreas','stomach'].includes(sourceId))
        const opacity = ghost?(p.surgery?.detail==='hepatic'?.33:.48):p.surgery?.detail==="renal" && m.userData.sourceId?.startsWith("kidney") ? .23 :
          p.disease && m !== affected && m !== secondary ? .54 : 1 - (Math.min(100, Math.max(0, p.transparency ?? 0)) / 100) * 0.82;
        materials.forEach((mat, index) => {
          mat.color.copy(m.userData.colors[index]);
          if(calmerOverview){
            const tone=mat.color.getHSL({h:0,s:0,l:0});
            mat.color.setHSL(tone.h,tone.s*.58,tone.l*.91);
          }
          mat.transparent = opacity < 0.999;
          mat.opacity = (m.userData.opacities[index] ?? 1) * opacity;
          mat.depthWrite = opacity > 0.98;
          mat.emissive.setHex(focusOnHeart ? 0x270911 : match(m, p.selected) ? 0x136d72 : 0);
          mat.emissiveIntensity = focusOnHeart ? .16 : .35;
          if (p.disease) mat.emissiveIntensity = 0;
          if (p.pathology && match(m, p.pathology)) {
            mat.color.set('#ff655f');
            mat.emissive.set('#a51818');
            mat.emissiveIntensity = 0.35 + 0.15 * Math.sin(time * 0.003);
          }
        });
      }
      if(unified){
        const signature=[meshRevision,p.isolate?isolated:'',p.region,p.hidden.join(',')].join(':');
        if(signature!==visibilitySignature){
          visibilitySignature=signature;
          const visible=meshes.filter(mesh=>mesh.visible);
          // Same-source public atlas metadata: useful for update/interaction QA,
          // without sending transforms or causing React to re-render the viewer.
          renderer.domElement.dataset.atlasVisibleCount=String(visible.length);
          renderer.domElement.dataset.atlasVisibleSystems=Array.from(new Set(visible.map(mesh=>String(mesh.userData.anatomySystem)))).join(',');
          if(p.visibleStructures)renderer.domElement.dataset.atlasVisibleStructures=visible.map(mesh=>String(mesh.userData.sourceId)).join(',');
          else delete renderer.domElement.dataset.atlasVisibleStructures;
        }
      }
      if ((!unified&&meshes.length)||(unified&&!pendingLayer&&!askingCatalog&&!catalogError)) {
        const empty = !meshes.some(m => m.visible);
        if (empty !== lastEmpty||requestedFilterChanged) {
          lastEmpty=empty;requestedFilterChanged=false;
          const requestedFailures=unified&&failedFiles.size&&catalog.some(entry=>
            Boolean(entry.sourceFile&&failedFiles.has(entry.sourceFile))&&(layerPredicate?.(entry)??false));
          setStatus(requestedFailures
            ?'Uma camada deste modelo não carregou. As demais permanecem disponíveis.'
            :empty?'Nenhuma estrutura disponível com estes filtros.':'');
        }
      }
      if (lastReset !== p.reset) {
        lastReset = p.reset;
        controls.target.set(0, 0.9, 0);
        camera.position.set(0, 0.95, 3.7);
        if(unified||studio&&meshes.length){
          const box=new T.Box3();
          if(unified){box.copy(detailedModelBounds(variant));
          }else meshes.filter(m=>!m.userData.isEnvelope).forEach(m=>box.expandByObject(m));
          if(!box.isEmpty()){
            const size=box.getSize(new T.Vector3()), center=box.getCenter(new T.Vector3());
            const halfFov=T.MathUtils.degToRad(camera.fov*0.5);
            const dist=Math.max(size.y,size.x/camera.aspect)*.57/Math.tan(halfFov)+size.z*.55;
            controls.target.copy(center);
            camera.position.copy(center).add(new T.Vector3(dist*.13,dist*.01,dist));
          }
        }
        lastFocus = '';
      }
      const focusKey = p.isolate
        ? isolated
        : p.layoutMode && p.layoutMode !== 'assembled'
          ? p.layoutMode
          : p.region && p.region !== 'all'
            ? p.region
            : p.organs ? 'selected-organs' : '';
      const focus = [focusKey,p.surgery?.detail,p.surgery?.segment, p.region, p.layoutMode, p.system].join(':');
      if(unified && !pendingLayer && !askingCatalog && p.frameRequest!==undefined && p.frameRequest!==framedRequest){
        framedRequest=p.frameRequest;
        const box=new T.Box3();
        const targets=p.frameStructures&&unifiedFilter({structures:p.frameStructures});
        const visible=meshes.filter(m=>m.visible);
        const focused=targets?visible.filter(m=>targets(m.userData.unifiedEntry as UnifiedEntry)):visible;
        (focused.length?focused:visible).forEach(m=>box.expandByObject(m));
        if(!box.isEmpty()){
          const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
          const distance=Math.max(size.y,size.x/camera.aspect)*.62/Math.tan(T.MathUtils.degToRad(camera.fov*.5))+size.z*.65;
          const direction=camera.position.clone().sub(controls.target).normalize();
          controls.target.copy(center);camera.position.copy(center).addScaledVector(direction,Math.max(.06,distance));
        }
      }
      if (!unified && focus !== lastFocus) {
        if(p.surgery && plate){plate.dispose();plate=undefined;}
        if (focus) {
          const box = new T.Box3();
          if (affected) {
            box.copy(affected.geometry.boundingBox!);
            if (secondary) box.union(secondary.geometry.boundingBox!);
            if (p.disease?.lateral || p.disease?.kind==='fracture') for (const m of meshes) if (m.visible) box.union(m.geometry.boundingBox!);
          }
          else meshes.filter((m) => m.visible).forEach((m) => box.expandByObject(m));
          if (!box.isEmpty()) {
            lastFocus = focus;
            const c = box.getCenter(new T.Vector3()),
              size = box.getSize(new T.Vector3()).length();
            if(p.surgery){
              const view=fields[p.surgery.field];
              c.fromArray(view.center);
              if(p.surgery.detail==='hepatic')c.set(-.043,1.185,.027);
              if(p.surgery.detail==='foregut')c.set(.038,1.151,.026);
              if(p.surgery.detail==='bowel'||p.surgery.detail==='renal')c.set(0,1.027,.035);
              if(p.surgery.field==='hand')c.set(props.modelVariant==='female'?-.265:-.283,.76,.025);
              if(p.surgery.detail==='abdomen')c.set(-.008,1.146,.034);
              if(p.surgery.deep && p.surgery.field==='chest')c.set(0,1.38,0);
            }
            const extent=box.getSize(new T.Vector3());
            const fitted=p.frameRegion
              ? Math.max(extent.y,extent.x/camera.aspect)*.59/Math.tan(T.MathUtils.degToRad(camera.fov/2))+extent.z*.6
              : size*1.7;
            controls.target.copy(c);
            camera.position
              .copy(c)
              .add(p.surgery ? new T.Vector3(0,0,(p.surgery.deep?(p.surgery.detail==="abdomen"?.22:p.surgery.detail==="hepatic"||p.surgery.detail==="foregut"?.29:p.surgery.field==="hand"?.26:.44):fields[p.surgery.field].height)*1.65/Math.min(1,camera.aspect)) : p.disease
                ? new T.Vector3(p.disease.lateral ? (p.disease.target.endsWith("_l") ? 1 : -1) : 0, 0, p.disease.lateral ? 0 : 1)
                  .multiplyScalar(Math.max(size * (p.originalBody ? 2.45 : 2.8) / Math.min(1, camera.aspect), .005))
                : new T.Vector3(0, 0, Math.max(fitted, 0.06)));
          }
        } else lastFocus = '';
      }
      controls.update();
      try {
        renderer.render(scene, camera);
        if((p.plate||p.surgery?.deep&&p.surgery.tool==='orbit')&&labels.current&&meshes.length){
          const ids=p.surgery?.detail==='hepatic'&&p.surgery.segment?['couinaud_'+p.surgery.segment,'segmental_portal_'+p.surgery.segment,'portal_vein']:p.surgery?.deep?detailLabels[p.surgery.detail??p.surgery.field]:p.disease?[p.disease.target,...p.disease.context]:studio?meshes.filter(m=>m.visible&&(m.userData.anatomyId===p.selected||match(m,p.selected))).slice(0,1).map(m=>m.userData.sourceId):undefined;
          if(studio&&studioLabel!==p.selected){plate?.dispose();plate=undefined;studioLabel=p.selected;}
          plate??=anatomyPlate(labels.current,camera,meshes,ids,(id,label)=>{
            if(p.surgery?.detail==='hepatic'){
              const part=Number(id.match(/(\d+)$/)?.[1]??0);
              current.current.surgery?.onSegment?.(part===p.surgery.segment?0:part);
            }else current.current.onDetails?.(id,label);
          });
          if(time-lastPlate>50){plate.draw();lastPlate=time;}
        } else if(plate){plate.dispose();plate=undefined;}
        if (p.markers && meshes.length) {
          const key = [p.selected, isolated, p.system, p.region, p.hidden.join(','), p.reset,meshRevision].join(':');
          if (markerKey !== key) {
            markerKey = key;
            visibleMarkerMeshes = meshes.filter(m => m.visible);
            const selectedMesh = visibleMarkerMeshes.find(m => m.userData.anatomyId === p.selected)
              ?? visibleMarkerMeshes.find(m => match(m, p.selected) && getAnatomyDetail(m.userData.anatomyId))
              ?? visibleMarkerMeshes.find(m => match(m, p.selected));
            focusedMarker = selectedMesh?.userData.anatomyId ?? '';
            const candidates = visibleMarkerMeshes.filter(m => {
              const id = String(m.userData.anatomyId);
              return m === selectedMesh
                || (isolated === 'heart' || isolated.startsWith('cerebr')) && chamberOrBrainMarkers(id);
            });
            markerMeshes = new Map(candidates.map(m => [String(m.userData.anatomyId), m]));
            setPoints([...markerMeshes].map(([id, mesh]) => ({
              id,
              name: anatomyDisplayName(id, mesh.userData.sourceName, mesh.userData.sourceId),
              short: getAnatomyDetail(id)?.short,
              color: mesh.userData.colors[0].getStyle(),
            })));
          }
          markerProjection.update({
            elements: markerElements.current, meshes: markerMeshes,
            visible: visibleMarkerMeshes, camera, clip, time,
            width: el.clientWidth, height: el.clientHeight, active: focusedMarker,
            translucent: Boolean(p.transparency && p.transparency >= 35),
          });
        } else if (markerKey) {
          markerKey = '';
          setPoints([]);
        }
      } catch (error) {
        cancelAnimationFrame(frame);
        console.error('Atlas render failed', error);
        setStatus(
          'Não foi possível desenhar o atlas neste navegador. Recarregue a página ou tente outro navegador com suporte a WebGL 2.',
        );
      }
    };
    animate(0);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      el.removeEventListener('keydown', keyboard);
      renderer.domElement.removeEventListener('pointerdown', start);
      renderer.domElement.removeEventListener('pointerup', pick);
      renderer.domElement.removeEventListener('dblclick', doublePick);
      operation?.dispose();
      plate?.dispose();
      simulation?.dispose();
      additional?.dispose();
      controls.dispose();
      meshes.forEach((m) => {
        m.geometry.dispose();
        (m.userData.materials as T.Material[]).forEach((material) =>
          material.dispose(),
        );
      });
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        contextRestored,
      );
      slicePlane.geometry.dispose();
      slicePlane.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [props.modelVariant, buildOrgansKey, props.unified, props.originalBody, props.sourceOverview, props.studio, props.studioSkin, props.standaloneSkinUrl, props.studioSkeleton, props.surgery?.field, props.disease?.target, props.disease?.secondary, props.disease?.lateral, props.disease?.kind, rendererAttempt]);
  const metricSelection = props.isolate ? props.isolateSelection ?? props.selected : props.selected;
  const metricAxis = atlasMetricPlanes[metricPlane];
  const metricAvailable = !props.explode && !props.beating && !props.motion && !props.ankleMotion &&
    !props.ankleInversion && (!props.layoutMode || props.layoutMode === 'assembled');
  const metricBox = useRef<{ key: string; box: T.Box3 | null }>({ key: '', box: null });
  const metricKey = [metricRevision, metricSelection, props.modelVariant, rendererAttempt].join(':');
  if (metric && metricBounds.current && metricBox.current.key !== metricKey)
    metricBox.current = { key: metricKey, box: metricBounds.current(metricSelection) };
  const box = metricBox.current.key === metricKey ? metricBox.current.box : null;
  const range = box ? atlasMetricRange(box.min[metricAxis.axis], box.max[metricAxis.axis]) : null;
  const sample = range && atlasMetricCut(range, metricOffset ?? range.lengthMm / 2);
  useEffect(() => { setMetricOffset(null); }, [metricSelection, metricPlane, props.modelVariant]);
  metricClip.current = metric && metricAvailable && sample ? { plane: metricPlane, metres: sample.metres } : null;
  const active = props.selected === activeMarker ? activeMarker : '';
  const currentPoint = points.find(point => point.id === active);
  const displayedStatus = contextUnavailable
    ? 'O navegador pausou o Atlas 3D. Ele volta assim que a renderização for restaurada.'
    : status;
  return <>
    <AtlasSurface
      surfaceRef={host}
      status={displayedStatus}
      onRetry={(contextUnavailable || displayedStatus.startsWith('Não foi possível carregar')) ? () => setRendererAttempt(attempt => attempt + 1) : undefined}
    >
      <div ref={labels} className="atlas-plate"/>
      {props.wipe && props.onWipe && !displayedStatus && <LayerWipe value={props.wipe} onChange={props.onWipe}
        modes={props.system === 'all' && !props.isolate && props.region === 'all' ? ['skeleton','vessels','organs','scan'] : ['scan']} />}
      {props.markers && !displayedStatus && <AnatomyMarkers
        points={points}
        active={active}
        elements={markerElements}
        onSelect={(id, label) => { setActiveMarker(id); props.onSelect(id, label); }}
        onClose={() => setActiveMarker('')}
        onDetails={props.onDetails && currentPoint ? () => props.onDetails?.(currentPoint.id, currentPoint.name) : undefined}
      />}
    </AtlasSurface>
    {!props.disease && !props.originalBody && !props.studioSkin && !props.standaloneSkinUrl && <details className="atlas-metric-panel" open={metric} onToggle={event => setMetric(event.currentTarget.open)}>
      <summary>Cortes em milímetros · modelo de referência</summary>
      {metric && <div>
        <p>Passo de 1 mm no <strong>modelo genérico</strong>. Essa é a posição do plano de corte na malha, não uma medida do paciente nem a resolução anatômica do modelo.</p>
        {!metricAvailable ? <p>Volte ao corpo montado e pause o movimento ou afastamento das estruturas para medir nesta vista.</p>
        : !range || !sample ? <p>Selecione uma estrutura do Atlas para definir os limites do corte.</p>
        : <>
          <div className="atlas-metric-controls">
            <label>Plano <select value={metricPlane} onChange={event => setMetricPlane(event.target.value as AtlasMetricPlane)}>
              <option value="axial">Axial</option><option value="coronal">Coronal</option><option value="sagital">Sagital</option>
            </select></label>
            <button type="button" onClick={() => setMetricOffset(Math.round(sample.mm) - 1)} disabled={sample.mm <= 0} aria-label="Recuar 1 mm">−1 mm</button>
            <label>Posição em milímetros <input type="range" min="0" max={range.lastStep} step="1" value={Math.min(range.lastStep, Math.round(sample.mm))} onChange={event => setMetricOffset(event.target.valueAsNumber)} /></label>
            <button type="button" onClick={() => setMetricOffset(Math.round(sample.mm) + 1)} disabled={sample.mm >= range.lengthMm} aria-label="Avançar 1 mm">+1 mm</button>
          </div>
          <output>{sample.mm.toLocaleString('pt-BR',{ maximumFractionDigits: 1 })} / {range.lengthMm.toLocaleString('pt-BR',{ maximumFractionDigits: 1 })} mm · {metricAxis.origin} → {metricAxis.destination}</output>
          {props.slice && <p>O guia do exame fica oculto enquanto o corte métrico estiver ativo.</p>}
        </>}
      </div>}
    </details>}
    {props.slice && !metricClip.current && <div className="atlas-slice-caption">Plano {props.slice.plane}<br/>{'patientCorners' in props.slice
      ? 'Plano DICOM · ajuste aproximado por marcos'
      : `Referência didática · posição relativa ${Math.round(props.slice.fraction * 100)}%`}</div>}
  </>;
}
