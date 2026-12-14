import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadDetailedManifest, loadDetailedModel } from './detailed-models';
import { inComparison, showActivation, styleSurface, surfaceControls } from './anatomy-surface';
import type { Wipe } from './LayerWipe';
import { makeCardiacSection } from './cardiac-section';
import { heartLighting } from './heart-model';
import { makeEchoHeartBeam } from './echo-heart-beam';
import type { EchoBeam } from './echo-windows';
import {
  labLayers,
  labOrganLayer,
  labOrganName,
  type LabAxis,
  type LabCamera,
  type LabScale,
  type LabView,
} from './lab3d-data';
import { makeMolecule, makeNeuron, type Molecule } from './lab3d-geometry';
import { makeCoronaryDemo } from './lab3d-coronary';
import { prepareHeartMotion, type HeartRig } from './heart-motion';
import { heartCycle } from './heart-cycle';
import { makeHeartIndicators } from './heart-indicators';
import { makeCoronaryFlow, type HeartFlowOptions } from './heart-coronary-flow';
import { leadColor, makeHeartElectrical, type HeartElectricalOptions } from './heart-ecg-overlay';
import { ecgActivation, ecgBeats, electricalVector, type LeadId } from './ecg-model';
import './lab3d.css';
import AnatomyMarkers, { type AnatomyMarker } from './AnatomyMarkers';
import { createAnatomyMarkerProjection } from './anatomy-marker-projection';
import { anatomyDisplayName, chamberOrBrainMarkers, getAnatomyDetail } from './anatomy-details';
import type { AnatomyMetadata } from './AnatomyDetails';
import { makeBrainFunctionalOverlay } from './brain-functional-overlay';
import type { BrainOverlayState } from './brain-function';

export type LabPart = { id: string; name: string; layer: string; metadata?: AnatomyMetadata; color: string };
type Props = {
  scope: LabScale;
  wipe?: Wipe;
  chamberOpening?: number;
  section?: boolean;
  regurgitation?: boolean;
  mitralFocus?: boolean;
  inactive?: boolean;
  molecule: Molecule;
  view: LabView;
  layers: string[];
  spread: number;
  cut: number;
  metricOffsetMm?: number;
  brainFunction?: BrainOverlayState;
  onReferenceSize?: (size: [number, number, number] | null) => void;
  axis: LabAxis;
  selected: string;
  markers?: boolean;
  onDetails?: () => void;
  focus: number;
  camera: LabCamera;
  cameraReset: number;
  lookAtLesion: boolean;
  pointCloud: boolean;
  showHydrogen: boolean;
  flow: HeartFlowOptions;
  coronaryBranch?: string;
  electrical?: HeartElectricalOptions;
  echo?: EchoBeam | null;
  echoCut?: boolean;
  echoTime?: () => number | null;
  stage: number;
  progress: number;
  playing: boolean;
  bpm: number;
  time?: RefObject<number>;
  lockedCamera: boolean;
  vectors: boolean;
  chamberView: 'all' | 'atria' | 'ventricles';
  onSelect: (id: string) => void;
  onParts: (parts: LabPart[]) => void;
};

function ghostMaterial(color: T.Color, clip: T.Plane) {
  return new T.ShaderMaterial({
    clipping: true,
    clippingPlanes: [clip],
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { tint: { value: color.clone() }, density: { value: 0.75 } },
    vertexShader: `
      varying vec3 eye;
      varying vec3 n;
      #include <clipping_planes_pars_vertex>
      #include <morphtarget_pars_vertex>
      void main() {
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
        eye=normalize(-mvPosition.xyz);
        n=normalize(normalMatrix*objectNormal);
        gl_Position=projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      varying vec3 eye;
      varying vec3 n;
      uniform vec3 tint;
      uniform float density;
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        float rim=pow(1.-abs(dot(normalize(n),normalize(eye))),2.4);
        float glow=pow(rim,1.8);
        gl_FragColor=vec4(mix(tint,vec3(.70,.93,1.),glow*.90),min(.77,density*(.08+.75*rim)));
        #include <colorspace_fragment>
      }`,
  });
}
const tissue = new T.Color('#d49b89');
const selection = new T.Color('#68f5ff');
const axisIndex = { sagital: 'x', axial: 'y', coronal: 'z' } as const;
const direction = {
  frontal: [0, 0.07, 1],
  lateral: [1, 0.08, 0.03],
  superior: [0, 1, 0.025],
  oblique: [0.62, 0.28, 1],
} as const;
const disposeObject = (root: T.Object3D) =>
  root.traverse((object) => {
    if (
      !(
        object instanceof T.Mesh ||
        object instanceof T.Line ||
        object instanceof T.Points
      )
    )
      return;
    object.geometry.dispose();
    (Array.isArray(object.material)
      ? object.material
      : [object.material]
    ).forEach((m: T.Material) => m.dispose());
    if (object instanceof T.InstancedMesh) object.dispose();
  });

export default function Lab3dScene(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const leadLabels = useRef(new Map<LeadId, HTMLButtonElement>());
  const current = useRef(props);
  useLayoutEffect(() => { current.current = props; }, [props]);
  const [status, setStatus] = useState('');
  const [parts, setParts] = useState<LabPart[]>([]);
  const [dismissed, setDismissed] = useState('');
  const markerElements = useRef(new Map<string, HTMLDivElement>());
  const { scope, molecule } = props;

  useEffect(() => {
    const container = host.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setStatus('Este navegador não disponibilizou WebGL.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
    renderer.localClippingEnabled = true;
    container.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const surface = surfaceControls();
    const camera = new T.PerspectiveCamera(36, 1, 0.03, 30);
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.minDistance = 0.35;
    orbit.maxDistance = 18;
    const { ambient, key, rim } = heartLighting;
    scene.add(
      new T.HemisphereLight(ambient.sky, ambient.ground, ambient.intensity),
    );
    for (const lightConfig of [key, rim]) {
      const light = new T.DirectionalLight(
        lightConfig.color,
        lightConfig.intensity,
      );
      light.position.fromArray(lightConfig.position);
      scene.add(light);
    }
    const clip = new T.Plane(new T.Vector3(0, 0, 1), 10);
    const clips = [clip];
    const pivot = new T.Group();
    scene.add(pivot);
    let base: T.Group;
    let coronary: ReturnType<typeof makeCoronaryDemo> | undefined;
    let section: ReturnType<typeof makeCardiacSection> | undefined;
    let heartRig: HeartRig | undefined;
    let brainOverlay: ReturnType<typeof makeBrainFunctionalOverlay> | undefined;
    let indicators: ReturnType<typeof makeHeartIndicators> | undefined;
    let blood: ReturnType<typeof makeCoronaryFlow> | undefined;
    let electrical: ReturnType<typeof makeHeartElectrical> | undefined;
    const echo = scope === 'heart' && current.current.echo !== undefined ? makeEchoHeartBeam() : null;
    if (echo) pivot.add(echo.group);
    let previousBeam: EchoBeam | null | undefined = undefined;
    let previousBeamRig: HeartRig | undefined;
    let neuralPath: T.Curve<T.Vector3> | undefined;
    const impulse = new T.Mesh(
      new T.SphereGeometry(0.073, 16, 9),
      new T.MeshBasicMaterial({ color: '#e1fff4', depthTest: false }),
    );
    impulse.visible = false;
    impulse.renderOrder = 5;
    pivot.add(impulse);
    let disposed = false,
      frame = 0;
    const origin = new T.Vector3(),
      modelSize = new T.Vector3(2.45, 2.45, 2.45);
    type PartMesh = {
      mesh: T.Mesh;
      id: string;
      layer: string;
      name: string;
      original: T.Vector3;
      center: T.Vector3;
      offset: T.Vector3;
      skin?: ReturnType<typeof styleSurface>;
      solid: T.MeshStandardMaterial;
      ghost: T.ShaderMaterial;
      color: T.Color;
      cloud?: T.Points;
    };
    const meshes: PartMesh[] = [];
    const markerProjection = createAnatomyMarkerProjection();
    const markerMeshes = new Map<string, T.Mesh>();
    let visibleMarkerMeshes: T.Mesh[] = [];
    const layerColors = new Map(
      labLayers[scope].map((item) => [item.id, new T.Color(item.color)]),
    );
    let scale = 1,
      cameraKey = '',
      stateKey = '';
    const tagPoint = new T.Vector3();
    let tracked: { mesh:T.Mesh; face:T.Face; weights:T.Vector3 } | undefined;
    const vertex = new T.Vector3();
    const moveCamera = (preset: LabCamera, target = origin, close = false) => {
      if(current.current.mitralFocus) {
        target=new T.Vector3(.36,.25,-.09);
        preset='frontal';
        close=true;
      }
      camera.position
        .fromArray(direction[preset])
        .setLength(close ? (current.current.mitralFocus ? Math.max(2.05,1.5/camera.aspect) : 1.45) : Math.max(4.55, (current.current.section ? 4.0 : 3.4) / camera.aspect) *
          (current.current.electrical?.visibleLeads.length ? 1.27 : 1))
        .add(target);
      orbit.target.copy(target);
      orbit.update();
    };
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = container;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (!base || current.current.section) moveCamera(current.current.camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    setStatus('Carregando modelo 3D…');
    setParts([]);
    current.current.onParts([]);
    current.current.onReferenceSize?.(null);
    async function load() {
      let model: T.Group;
      if (scope === 'neuron') {
        const { group, axon } = makeNeuron();
        model = group;
        neuralPath = axon;
      } else if (scope === 'molecule') model = makeMolecule(molecule);
      else {
        const manifest = await loadDetailedManifest('male');
        const sources = new Map(
          manifest.organs.flatMap((organ) => {
            const layer = labOrganLayer(organ, scope);
            return layer ? [[organ.organ_id, layer] as const] : [];
          }),
        );
        model = await loadDetailedModel('male', undefined, [...sources.keys()]);
        for (const child of model.children) {
          const id = String(child.userData.anatomyId);
          const sourceId = id
            .replace(/-left$/, '-l')
            .replace(/-right$/, '-r')
            .replaceAll('-', '_');
          child.userData.layer =
            sources.get(sourceId) ?? sources.get(id.replaceAll('-', '_'));
          child.userData.sourceName = labOrganName(
            id,
            child.userData.sourceName,
          );
        }
      }
      if (disposed) {
        disposeObject(model);
        return;
      }
      if (!model.children.length) throw new Error('empty model');
      base = model;
      const box = new T.Box3();
      if (scope === 'brain') {
        // Center the brain on intracranial anatomy even when a cranial nerve
        // model extends through the neck or into the thorax.
        for (const child of model.children) {
          if (!['cranial','cerebralArteries','duralSinuses'].includes(child.userData.layer)) box.expandByObject(child);
        }
      } else box.setFromObject(model);
      const center = box.getCenter(new T.Vector3());
      const size = box.getSize(new T.Vector3());
      scale = 2.45 / Math.max(size.x, size.y, size.z);
      modelSize.copy(size).multiplyScalar(scale);
      if (scope === 'heart' || scope === 'brain') current.current.onReferenceSize?.([size.x, size.y, size.z]);
      pivot.position.copy(center).multiplyScalar(-scale);
      pivot.scale.setScalar(scale);
      pivot.add(model);
      if (scope === 'heart') {
        coronary = makeCoronaryDemo(model);
        pivot.add(coronary.group);
        heartRig = prepareHeartMotion(model.children.filter((object):object is T.Mesh=>object instanceof T.Mesh));
        if (heartRig) {
          coronary.bind(heartRig);
          indicators = makeHeartIndicators(heartRig,model);
          blood = makeCoronaryFlow(heartRig, model);
          electrical = makeHeartElectrical(model, heartRig);
          pivot.add(indicators.group, blood.group, electrical.group);
        }
      }
      const entries = new Map<string, LabPart>();
      const partCenter = new T.Vector3();
      for (const object of model.children) {
        if (!(object instanceof T.Mesh)) continue;
        const { anatomyId: id, sourceName: name, layer } = object.userData;
        if (!layer) continue;
        const material = object.material as T.MeshStandardMaterial;
        material.clippingPlanes = clips;
        material.side = T.DoubleSide;
        const skin = object.userData.sourceId ? styleSurface(object, material, surface) : undefined;
        object.userData.skin = skin;
        const color = material.color.clone();
        const groupColor = layerColors.get(layer) ?? color;
        const ghost = ghostMaterial(groupColor, clip);
        const localCenter = new T.Box3()
          .setFromObject(object)
          .getCenter(partCenter)
          .clone();
        const shift = localCenter.clone().sub(center);
        if (
          scope === 'brain' &&
          ['frontal', 'temporal', 'parietal', 'occipital'].includes(layer)
        ) {
          shift.x += (localCenter.x >= center.x ? 1 : -1) * size.x * 0.28;
        }
        const offset = shift
          .normalize()
          .multiplyScalar(
            0.58 + (scope === 'brain' && layer === 'deep' ? -0.28 : 0),
          );
        let cloud: T.Points | undefined;
        if (scope === 'brain') {
          const verts = object.geometry.getAttribute('position');
          const samples = new Float32Array(
            Math.min(1000, Math.ceil(verts.count / 3)) * 3,
          );
          for (let i = 0; i < samples.length / 3; i++) {
            const index = Math.floor((i * verts.count) / (samples.length / 3));
            samples[i * 3] = verts.getX(index);
            samples[i * 3 + 1] = verts.getY(index);
            samples[i * 3 + 2] = verts.getZ(index);
          }
          const dots = new T.BufferGeometry().setAttribute(
            'position',
            new T.BufferAttribute(samples, 3),
          );
          cloud = new T.Points(
            dots,
            new T.PointsMaterial({
              color: groupColor,
              size: 0.008,
              transparent: true,
              opacity: 0.68,
              depthWrite: false,
              clippingPlanes: clips,
            }),
          );
          cloud.visible = false;
          model.add(cloud);
        }
        meshes.push({
          mesh: object,
          id,
          layer,
          name,
          original: object.position.clone(),
          center: localCenter,
          offset,
          skin, solid: material,
          ghost,
          color,
          cloud,
        });
        markerMeshes.set(id, object);
        entries.set(id, {
          id, name: anatomyDisplayName(id, name, object.userData.sourceId), layer, color: groupColor.getStyle(),
          metadata: object.userData.sourceId ? {
            sourceId: object.userData.sourceId,
            latin: object.userData.ta2Latin,
            hierarchy: object.userData.sourcePath,
            aliases: object.userData.aliases,
          } : undefined,
        });
      }
      if (scope === 'brain') {
        const centers = new Map(meshes.flatMap(item => {
          item.mesh.geometry.computeBoundingBox();
          const box = item.mesh.geometry.boundingBox;
          return box && !box.isEmpty() ? [[item.id, box.getCenter(new T.Vector3())] as const] : [];
        }));
        // Geometry is baked in atlas metres; the overlay shares the model pivot.
        brainOverlay = makeBrainFunctionalOverlay(centers);
        pivot.add(brainOverlay.group);
      }
      const ordered = [...entries.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      setParts(ordered);
      current.current.onParts(ordered);
      stateKey = '';
      setStatus('');
      moveCamera(current.current.camera);
    }
    load().catch((error) => {
      if (!disposed) {
        console.error(error);
        setStatus(
          'Não foi possível carregar o modelo 3D. Troque de cena ou recarregue a página para tentar novamente.',
        );
      }
    });

    const ray = new T.Raycaster(),
      pointer = new T.Vector2();
    let x = 0,
      y = 0;
    const start = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
    };
    const pick = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - x, event.clientY - y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((event.clientY - rect.top) / rect.height) * 2,
      );
      ray.setFromCamera(pointer, camera);
      if (section?.group.visible) {
        dirty=true;
        const picked=ray.intersectObjects(section.solid.filter(part=>part.visible))[0];
        tracked = picked?.face && picked.barycoord && picked.object instanceof T.Mesh ?
          {mesh:picked.object,face:picked.face,weights:picked.barycoord.clone()} : undefined;
        if(tag.current){
          tag.current.hidden=!picked;
          if(picked){
            tag.current.textContent=picked.object.name;
            tag.current.style.left=(pointer.x+1)*50+'%';
            tag.current.style.top=(1-pointer.y)*50+'%';
          }
        }
        return;
      }
      const hit = ray
        .intersectObjects(
          meshes.map((item) => item.mesh).filter((m) => m.visible),
        )
        .find(hit => {
          if (clip.distanceToPoint(hit.point) < 0) return false;
          const skin = hit.object.userData.skin;
          if (!skin) return true;
          if ((pointer.x+1)*renderer.domElement.width*.5 < surface.split.value && !skin.halfVisible.value) return false;
          if (skin.chamber && surface.opening.value < 1 && hit.face && hit.barycoord && hit.object instanceof T.Mesh) {
            const {a,b,c} = hit.face, {x,y,z} = hit.barycoord;
            const positions = hit.object.geometry.getAttribute('position');
            const depth = positions.getZ(a)*x + positions.getZ(b)*y + positions.getZ(c)*z;
            return (depth - skin.center.z)*1000 <= surface.opening.value*skin.half.z;
          }
          return true;
        });
      if (hit) {
        if (hit.object instanceof T.Mesh && current.current.markers)
          markerProjection.capture(hit.object, hit);
        setDismissed('');
        current.current.onSelect(hit.object.userData.anatomyId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', start);
    renderer.domElement.addEventListener('pointerup', pick);
    const keyMove = (event: KeyboardEvent) => {
      if (current.current.lockedCamera) return;
      const step =
        event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? 1
          : event.key === 'ArrowRight' || event.key === 'ArrowDown'
            ? -1
            : 0;
      if (step) {
        event.preventDefault();
        const axis = new T.Vector3(
          event.key === 'ArrowUp' || event.key === 'ArrowDown' ? 1 : 0,
          event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? 1 : 0,
          0,
        );
        camera.position
          .sub(orbit.target)
          .applyAxisAngle(axis, 0.14 * step)
          .add(orbit.target);
      } else if (event.key === '+' || event.key === '-' || event.key === '=') {
        event.preventDefault();
        const offset = camera.position.sub(orbit.target);
        offset.setLength(
          T.MathUtils.clamp(
            offset.length() * (event.key === '-' ? 1.2 : 0.83),
            orbit.minDistance,
            orbit.maxDistance,
          ),
        );
        camera.position.add(orbit.target);
      }
    };
    container.addEventListener('keydown', keyMove);
    let previous = 0;
    let absolute = 0;
    let selected: PartMesh | undefined;
    // A static brain/paused section needs a new frame only for user input,
    // a resized viewport or changed props. Avoid repeated occlusion raycasts.
    let renderedProps: Props | undefined;
    let renderedTime: number | undefined;
    let dirty = true;
    let previousWidth = 0, previousHeight = 0;
    orbit.addEventListener('change',()=>{dirty=true;});
    renderer.domElement.addEventListener('webglcontextrestored',()=>{dirty=true;});
    let lastMarkerFrame = -Infinity;
    let timingBpm = 0;
    let beats: number[] = [];
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const p = current.current;
      if (p.inactive || document.hidden) { previous = now; return; }
      const staticView = scope === 'brain' && !p.brainFunction || scope === 'molecule' || p.section && !p.playing;
      if (base && staticView && renderedProps === p && renderedTime === p.time?.current && previousWidth === renderer.domElement.width &&
          previousHeight === renderer.domElement.height) {
        orbit.update();
        if (!dirty) { previous = now; return; }
      }
      if (base) renderedProps = p;
      renderedTime = p.time?.current;
      previousWidth=renderer.domElement.width;
      previousHeight=renderer.domElement.height;
      dirty=false;
      surface.split.value = p.wipe ? renderer.domElement.width * p.wipe.percent / 100 : -1;
      surface.opening.value = p.chamberOpening === undefined ? 1 : 1 - p.chamberOpening * .013;
      showActivation(surface, null);
      const delta =
        previous && p.playing ? Math.min(0.06, (now - previous) / 1000) : 0;
      absolute += delta;
      previous = now;
      if (scope === 'heart') {
        const external = p.electrical?.external;
        if (!external && p.time) {
          if (timingBpm !== p.bpm) {
            if (timingBpm) p.time.current *= timingBpm / p.bpm;
            timingBpm = p.bpm;
            beats = ecgBeats('sinus', p.bpm, 60 / p.bpm);
          }
          p.time.current += delta;
        }
        const time = external?.time ?? p.echoTime?.() ?? p.time?.current ?? 0;
        const motion = external?.motion ?? heartCycle(time, p.bpm);
        if (p.section && !section) {
          section=makeCardiacSection();
          scene.add(section.group);
        }
        pivot.visible=!p.section;
        if (section) {
          section.group.visible=!!p.section;
          if (p.section) {
            const phase=external ? external.stage : ecgActivation(motion.seconds,beats,'sinus').stage;
            section.update(motion,p.electrical?.showConduction ? phase : null,p.flow.chambers,p.regurgitation);
          }
        }
        const assembled = !p.section && p.chamberView === 'all' && p.cut === 0 && p.spread === 0;
        if (!p.section) heartRig?.update(motion);
        if (echo && (previousBeam !== p.echo || previousBeamRig !== heartRig)) {
          previousBeam = p.echo;
          previousBeamRig = heartRig;
          echo.update(p.echo, heartRig);
        }
        indicators?.update(
          motion,
          assembled && p.flow.chambers && p.layers.includes('chambers'),
          assembled && p.flow.greatVessels && p.layers.includes('great'),
          p.vectors && p.chamberView !== 'atria' && p.spread === 0 && p.cut === 0,
          time,
        );
        const opening = p.stage >= 4 ? 1 : p.stage === 3 ? p.progress : 0;
        blood?.update(
          motion, time,
          assembled && p.flow.arteries && p.layers.includes('arteries'),
          assembled && p.flow.veins && p.layers.includes('veins'),
          p.coronaryBranch ?? 'all', p.stage, opening,
        );
        if (coronary && !p.section) {
          coronary.update(p.stage, p.progress, p.spread, heartRig, motion);
          coronary.group.visible = p.cut === 0 && p.chamberView === 'all';
        }
        if (electrical) {
          electrical.group.visible = assembled && Boolean(p.electrical);
          if (electrical.group.visible && p.electrical) {
            const vector = external?.vector ?? electricalVector(motion.seconds, beats, 'sinus', 55);
            const stage = external ? external.stage : ecgActivation(motion.seconds, beats, 'sinus').stage;
            if (p.electrical.showConduction) showActivation(surface,stage);
            electrical.update(p.electrical, vector, stage, motion);
          }
        }
      }
      orbit.enabled = !p.lockedCamera;
      if (neuralPath) {
        impulse.visible =
          p.playing &&
          p.layers.includes('axon') &&
          p.spread === 0 &&
          p.cut === 0;
        if (impulse.visible)
          neuralPath.getPointAt((absolute * 0.65) % 1, impulse.position);
      }
      const nextCamera = [
        p.camera,
        p.cameraReset,p.section,p.mitralFocus,
        p.lookAtLesion,
        Boolean(coronary),
        p.lockedCamera,
        Boolean(p.electrical?.visibleLeads.length),
      ].join(':');
      if (cameraKey !== nextCamera && base) {
        cameraKey = nextCamera;
        const target =
          p.lookAtLesion && coronary?.lesion
            ? pivot.localToWorld(coronary.lesion.clone())
            : origin;
        tracked=undefined;
        if (tag.current) tag.current.hidden=true;
        if (!p.lockedCamera) moveCamera(p.camera, target, target !== origin);
      }
      const axis = axisIndex[p.axis];
      clip.normal.set(
        axis === 'x' ? -1 : 0,
        axis === 'y' ? -1 : 0,
        axis === 'z' ? -1 : 0,
      );
      const half = modelSize[axis] / 2 + p.spread * 0.6;
      clip.constant = p.cut <= 0 ? 10 : half * (1 - p.cut * 1.8);
      if (p.metricOffsetMm !== undefined && (scope === 'heart' || scope === 'brain')) {
        // Clipping plane is in display units; convert the native metres after recenter/zoom.
        clip.constant = -modelSize[axis] / 2 +
          Math.min(modelSize[axis], Math.max(0, p.metricOffsetMm * scale / 1000));
      }
      if (echo?.group.visible && p.echoCut) {
        const normal = new T.Vector3(0, 0, 1).applyQuaternion(echo.group.quaternion);
        clip.setFromNormalAndCoplanarPoint(normal, pivot.localToWorld(echo.group.position.clone()));
      }
      const nextKey = [
        p.view, p.wipe?.mode,
        p.layers.join(','),
        p.spread,
        p.selected,
        p.showHydrogen,
        p.pointCloud,
        p.chamberView,
      ].join(':');
      if (nextKey !== stateKey) {
        stateKey = nextKey;
        selected = meshes.find((item) => item.id === p.selected);
        for (const item of meshes) {
          if (item.skin) item.skin.halfVisible.value = Number(!p.wipe ||
            inComparison(p.wipe.mode,item.mesh.userData.anatomySystem,item.layer));
          const show =
            scope === 'molecule'
              ? p.showHydrogen || item.layer !== 'H'
              : p.layers.includes(item.layer);
          const chosenChamber = scope!=='heart' || p.chamberView==='all' ||
            (p.chamberView==='atria' ? item.id.endsWith('-atrium') : ['left-ventricle','right-ventricle'].includes(item.id));
          item.mesh.visible = show && chosenChamber && !p.pointCloud;
          item.mesh.position
            .copy(item.original)
            .addScaledVector(item.offset, p.spread / scale);
          if (item.cloud) {
            item.cloud.visible = show && p.pointCloud;
            item.cloud.position.copy(item.mesh.position);
          }
          const ghost =
            p.view === 'ghost' && !p.wipe &&
            ((scope === 'brain' && !['cerebralArteries', 'duralSinuses'].includes(item.layer)) ||
              ['chambers', 'great', 'veins'].includes(item.layer));
          item.mesh.material = ghost ? item.ghost : item.solid;
          const hue =
            p.view === 'colored'
              ? layerColors.get(item.layer)
              : scope === 'brain' &&
                  ['frontal', 'parietal', 'temporal', 'occipital'].includes(
                    item.layer,
                  )
                ? tissue
                : undefined;
          item.solid.color.copy(
            hue ??
              (scope === 'brain'
                ? (layerColors.get(item.layer) ?? item.color)
                : item.color),
          );
          item.solid.emissive.copy(
            item.id === p.selected ? selection : originColor,
          );
          item.solid.emissiveIntensity = item.id === p.selected ? 0.23 : 0;
          item.ghost.uniforms.density.value =
            item.id === p.selected
              ? 0.94
              : [
                    'chambers',
                    'frontal',
                    'parietal',
                    'temporal',
                    'occipital',
                  ].includes(item.layer)
                ? 0.67
                : 0.92;
          item.ghost.uniforms.tint.value.copy(
            item.id === p.selected
              ? selection
              : (layerColors.get(item.layer) ?? item.color),
          );
        }
        visibleMarkerMeshes = meshes.map(item => item.mesh).filter(mesh => mesh.visible);
      }
      const nextFocus = p.focus + ':' + p.selected;
      if (p.focus && selected && nextFocus !== lastFocus) {
        lastFocus = nextFocus;
        tagPoint
          .copy(selected.center)
          .add(selected.mesh.position)
          .sub(selected.original);
        base.localToWorld(tagPoint);
        if (!p.lockedCamera) moveCamera(p.camera, tagPoint, true);
      } else if (!p.focus) lastFocus = '';
      orbit.update();
      if (tag.current && p.section && tracked) {
        const {mesh,face,weights}=tracked;
        mesh.getVertexPosition(face.a,tagPoint).multiplyScalar(weights.x)
          .addScaledVector(mesh.getVertexPosition(face.b,vertex),weights.y)
          .addScaledVector(mesh.getVertexPosition(face.c,vertex),weights.z);
        mesh.localToWorld(tagPoint).project(camera);
        tag.current.hidden=!mesh.visible || Math.abs(tagPoint.x)>.96 || Math.abs(tagPoint.y)>.95 || Math.abs(tagPoint.z)>1;
        tag.current.style.left=(1+T.MathUtils.clamp(tagPoint.x,-.6,.6))*50+'%';
        tag.current.style.top=(1-T.MathUtils.clamp(tagPoint.y,-.9,.7))*50+'%';
      }
      if (tag.current && !p.section) {
        let show = false;
        if (selected && (p.markers === undefined || p.pointCloud && p.markers) && (selected.mesh.visible || selected.cloud?.visible)) {
          tagPoint
            .copy(selected.center)
            .add(selected.mesh.position)
            .sub(selected.original);
          base.localToWorld(tagPoint);
          const visible = clip.distanceToPoint(tagPoint) >= 0;
          tagPoint.project(camera);
          show =
            visible &&
            Math.abs(tagPoint.x) < 0.86 &&
            Math.abs(tagPoint.y) < 0.84 &&
            tagPoint.z < 1;
          tag.current.textContent = selected.name;
          tag.current.style.left = (tagPoint.x + 1) * 50 + '%';
          tag.current.style.top = (1 - tagPoint.y) * 50 + '%';
        } else if (
          coronary?.lesion &&
          p.stage > 0 &&
          p.lookAtLesion &&
          p.spread === 0 &&
          p.cut === 0
        ) {
          tagPoint.copy(coronary.movingLesion ?? coronary.lesion);
          coronary.group.localToWorld(tagPoint);
          tagPoint.project(camera);
          show =
            Math.abs(tagPoint.x) < 0.86 &&
            Math.abs(tagPoint.y) < 0.84 &&
            tagPoint.z < 1;
          tag.current.textContent = [
            '',
            'Placa na DA',
            'Trajeto do fio-guia',
            'Balão no segmento',
            'Stent na DA',
          ][p.stage];
          tag.current.style.left = (tagPoint.x + 1) * 50 + '%';
          tag.current.style.top = (1 - tagPoint.y) * 50 + '%';
        }
        tag.current.hidden = !show;
      }
      brainOverlay?.update(p.brainFunction, now, !p.spread && !p.cut && !p.pointCloud);
      renderer.render(scene, camera);
      if (p.markers && !p.pointCloud && !p.section && !p.wipe &&
          (scope !== 'heart' || now - lastMarkerFrame >= 65)) {
        lastMarkerFrame=now;
        if(!markerElements.current.size) renderedProps=undefined;
        markerProjection.update({
          elements: markerElements.current, meshes: markerMeshes,
          visible: visibleMarkerMeshes, camera, clip, time: now, active: p.selected,
          width: container.clientWidth, height: container.clientHeight,
          translucent: p.view === 'ghost',
        });
      }
      if (electrical && leadLabels.current.size)
        electrical.placeLabels(camera, container.clientWidth, container.clientHeight, leadLabels.current);
    }
    const originColor = new T.Color(0);
    let lastFocus = '';
    frame = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      orbit.dispose();
      container.removeEventListener('keydown', keyMove);
      renderer.domElement.removeEventListener('pointerdown', start);
      renderer.domElement.removeEventListener('pointerup', pick);
      for (const item of meshes) {
        item.ghost.dispose();
        item.solid.dispose();
      }
      brainOverlay?.dispose();
      if(section) disposeObject(section.group);
      disposeObject(pivot);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [scope, molecule]);

  const points: AnatomyMarker[] = props.markers && !props.pointCloud && !props.section && !props.wipe && !status
    ? parts.filter(part => part.id === props.selected || chamberOrBrainMarkers(part.id))
      .map(({ id, name, color }) => ({ id, name, color, short: getAnatomyDetail(id)?.short }))
    : [];
  return (
    <div className="lab3d-surface">
      <div
        className="lab3d-canvas"
        ref={host}
        tabIndex={0}
        aria-label="Modelo 3D interativo. Arraste ou use as setas para girar. Use mais e menos para aproximar."
      />
      <div className="lab3d-label" ref={tag} hidden />
      {points.length > 0 && <AnatomyMarkers
        points={points} active={dismissed === props.selected ? '' : props.selected}
        elements={markerElements}
        onSelect={id => { setDismissed(''); props.onSelect(id); }}
        onClose={() => setDismissed(props.selected)}
        onDetails={props.onDetails}
      />}
      {props.electrical?.visibleLeads.map(id => (
        <button
          key={id}
          type="button"
          className="heart-lead-label"
          style={{ '--lead-color': '#' + leadColor(id).toString(16) } as CSSProperties}
          ref={node => {
            if (node) leadLabels.current.set(id, node);
            else leadLabels.current.delete(id);
          }}
          hidden
          aria-label={`Selecionar derivação ${id} no coração 3D`}
          aria-pressed={id === props.electrical?.lead}
          onClick={() => props.electrical?.onSelectLead(id)}
        >
          {id}
        </button>
      ))}
      {status && (
        <p role="status" className="lab3d-loading">
          {status}
        </p>
      )}
    </div>
  );
}
