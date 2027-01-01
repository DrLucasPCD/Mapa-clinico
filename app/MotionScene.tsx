import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadDetailedManifest, loadDetailedModel } from './detailed-models';
import { heartChambers, coronaryArteries } from './heart-model';
import { vesselPaths } from './heart-vessel-path';
import { lessons, type Lesson } from './movement-guide';
import {
  arteries,
  obstruction,
  flowSegments,
  perfusion,
  type PerfusionStage,
  type Artery,
} from './coronary-study';
type Props = {
  scene: Lesson | 'heart';
  artery?: Artery;
  level?: number;
  stage?: PerfusionStage;
  collaterals?: boolean;
  paused?: boolean;
  tissueColor?: string;
  onReady?: (ready: boolean) => void;
  left?: boolean;
  phase?: number;
  labels?: boolean;
};
// Alternating left and right callouts, ordered from top to bottom.
const callouts: Record<Lesson, number[]> = {
  elbow: [0, 3, 5, 4, 2, 1],
  eye: [0, 7, 6, 5, 4, 1, 2, 3],
  shoulder: [4, 1, 3, 0, 2],
  ankle: [6, 0, 7, 8, 1, 2, 9, 4, 3, 5],
  tongue: [3, 1, 5, 2, 0, 4],
};
const V = T.Vector3;
type Piece = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
function clean(group: T.Object3D) {
  group.traverse((m) => {
    if (m instanceof T.Mesh || m instanceof T.Line) {
      if (m instanceof T.InstancedMesh) m.dispose();
      m.geometry.dispose();
      m.material.dispose();
    }
  });
  group.clear();
}
function drawCoronary(
  group: T.Group,
  meshes: Piece[],
  { artery = 'DA', level = 0, stage, left, collaterals }: Props,
) {
  clean(group);
  const { blocked, indirect, wallColor } = perfusion(
    stage ?? 'normal',
    !!collaterals,
  );
  const find = (id: string) => meshes.find((m) => m.userData.sourceId === id)!;
  const vessel = find(arteries[artery].id);
  const start = find(
    artery === 'CD' ? 'ascending_aorta' : 'left_coronary_artery',
  );
  const paths = vesselPaths(vessel, [
    start.geometry.boundingBox!.getCenter(new V()),
  ]);
  const curve = paths.sort((a, b) => b.getLength() - a.getLength())[0];
  if (!curve) return;
  const route = curve.getSpacedPoints(100),
    stop = blocked ? Math.round(100 * obstruction[level]) : 100;
  // Reuse geometry for all particles on a segment. No allocation during playback.
  const pulses: ((t: number) => void)[] = [];
  function addFlow(
    path: T.Vector3[],
    from: number,
    to: number,
    right: boolean,
    selected: boolean,
  ) {
    const reverse = to < from;
    const count = Math.max(2, Math.round(15 * Math.abs(to - from)));
    const particles = new T.InstancedMesh(
      new T.SphereGeometry(selected ? 0.00155 : 0.0011, 8, 6),
      new T.MeshBasicMaterial({
        color: reverse ? 0x27f5e4 : selected ? 0xfff7ce : 0xffac8a,
        depthTest: !selected,
      }),
      count,
    );
    particles.renderOrder = selected ? 7 : 3;
    particles.frustumCulled = false;
    particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(particles);
    const point = new V(),
      matrix = new T.Matrix4();
    pulses.push((t) => {
      const beats = t / 0.8;
      const travel =
        beats - (right ? 0.018 : 0.105) * Math.sin((beats - 0.2) * Math.PI * 2);
      for (let i = 0; i < count; i++) {
        const u = ((i + travel * (reverse ? 0.54 : 1.8)) % count) / count;
        const k = (from + u * (to - from)) * (path.length - 1);
        const j = Math.min(path.length - 2, Math.floor(k));
        point.lerpVectors(path[j], path[j + 1], k - j);
        particles.setMatrixAt(
          i,
          matrix.makeTranslation(point.x, point.y, point.z),
        );
      }
      particles.instanceMatrix.needsUpdate = true;
    });
  }
  for (const { from, to } of flowSegments(level, blocked, indirect))
    addFlow(route, from, to, artery === 'CD', true);
  for (const id of Object.keys(arteries) as Artery[]) {
    if (id === artery) continue;
    const parent = find(
      id === 'CD' ? 'ascending_aorta' : 'left_coronary_artery',
    );
    const other = vesselPaths(find(arteries[id].id), [
      parent.geometry.boundingBox!.getCenter(new V()),
    ]).sort((a, b) => b.getLength() - a.getLength())[0];
    if (other) addFlow(other.getSpacedPoints(100), 0, 1, id === 'CD', false);
  }
  const line = new T.TubeGeometry(
    new T.CatmullRomCurve3(route.slice(0, stop + 1)),
    80,
    0.00172,
    10,
    false,
  );
  const proximal = new T.Mesh(
    line,
    new T.MeshBasicMaterial({ color: 0xd7701b, depthTest: false }),
  );
  proximal.renderOrder = 4;
  group.add(proximal);
  if (blocked) {
    const dashed = new T.Line(
      new T.BufferGeometry().setFromPoints(route.slice(stop)),
      new T.LineDashedMaterial({
        color: 0xffeeee,
        dashSize: 0.003,
        gapSize: 0.002,
        depthTest: false,
      }),
    );
    dashed.computeLineDistances();
    dashed.renderOrder = 5;
    group.add(dashed);
    const spot = new T.Mesh(
      new T.SphereGeometry(0.005, 20, 16),
      new T.MeshBasicMaterial({ color: 0xffe736, depthTest: false }),
    );
    spot.renderOrder = 8;
    spot.position.copy(route[stop]);
    group.add(spot);
  }
  // An approximate zone of interest along the vessel, not a perfusion calculation.
  const paints: ((hex: string) => void)[] = [];
  const posterior = left ? artery === 'Cx' : artery === 'CD';
  for (const id of ['left_ventricle', 'right_ventricle']) {
    const mesh = find(id),
      g = mesh.geometry,
      pos = g.attributes.position;
    const weights = new Float32Array(pos.count);
    const colors = new Float32Array(pos.count * 3),
      p = new V(),
      base = new T.Color(0x9d5349),
      risk = new T.Color(
        !stage ? '#ff3535' : stage === 'normal' ? '#9d5349' : wallColor,
      );
    const region = route
      .slice(stage ? Math.round(100 * obstruction[level]) : 0)
      .filter((_, i) => i % 4 === 0);
    const box = g.boundingBox!;
    for (let j = 0; j < pos.count; j++) {
      p.fromBufferAttribute(pos, j);
      let distance = Infinity;
      for (const q of region)
        distance = Math.min(distance, p.distanceToSquared(q));
      let w = 1 - T.MathUtils.smoothstep(Math.sqrt(distance), 0.009, 0.037);
      if (
        posterior &&
        id === 'left_ventricle' &&
        p.z < (box.min.z + box.max.z) * 0.5
      )
        w = Math.max(
          w,
          (1 - T.MathUtils.smoothstep(p.y - box.min.y, 0.005, 0.04)) *
            (stage ? 1 - level * 0.28 : 1),
        );
      weights[j] = w;
      base
        .clone()
        .lerp(risk, w)
        .toArray(colors, j * 3);
    }
    let attr = g.getAttribute('color');
    if (!attr) {
      attr = new T.BufferAttribute(colors, 3);
      g.setAttribute('color', attr);
    } else {
      attr.array.set(colors);
      attr.needsUpdate = true;
    }
    const shade = new T.Color();
    paints.push((hex) => {
      risk.set(hex);
      for (let j = 0; j < pos.count; j++)
        if (weights[j] > 0)
          shade
            .copy(base)
            .lerp(risk, weights[j])
            .toArray(attr.array, 3 * j);
      attr.needsUpdate = true;
    });
    mesh.material.color.set(0xffffff);
    mesh.material.vertexColors = true;
    mesh.material.needsUpdate = true;
  }
  let prior: string | undefined;
  return (t: number, hex?: string) => {
    if (hex && prior !== hex) {
      paints.forEach((paint) => paint(hex));
      prior = hex;
    }
    pulses.forEach((move) => move(t));
  };
}
export default function MotionScene(props: Props) {
  const { scene } = props,
    host = useRef<HTMLDivElement>(null),
    latest = useRef(props),
    reset = useRef(() => {});
  const [error, report] = useState('');
  useEffect(() => {
    latest.current = props;
  }, [props]);
  useEffect(() => {
    const el = host.current!;
    let dead = false,
      frame = 0,
      dispose = () => {};
    const l = scene === 'heart' ? undefined : lessons[scene];
    const names = l
      ? (l.fixed + ' ' + l.moving + ' ' + l.muscles).split(' ')
      : [
          ...heartChambers,
          'ascending_aorta',
          ...coronaryArteries.map((x) => x.id.replaceAll('-', '_')),
        ];
    async function setup() {
      report('Carregando modelo 3D…');
      if (scene === 'ankle') {
        const catalog = await loadDetailedManifest('male');
        names.push(
          ...catalog.organs
            .filter(
              (x) =>
                x.system === 'skeletal' &&
                /(cuneiform_bone|metatarsal_bone|finger_of_foot|hallux)_r$/.test(
                  x.organ_id,
                ),
            )
            .map((x) => x.organ_id),
        );
      }
      if (dead) return;
      const model = await loadDetailedModel(
        'male',
        undefined,
        names,
        undefined,
        false,
        () => dead,
      );
      if (dead) {
        clean(model);
        return;
      }
      dispose = () => clean(model);
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      const canvas = renderer.domElement;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      el.append(canvas);
      const world = new T.Scene(),
        camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 6),
        controls = new OrbitControls(camera, canvas);
      const light = new T.DirectionalLight(0xfff4ed, 2.35);
      light.position.set(-1, 2, 3);
      const overlay = new T.Group();
      world.add(
        model,
        overlay,
        new T.HemisphereLight(0xfff5ef, 0xd3bcbd, 1.8),
        light,
      );
      const meshes = model.children as Piece[];
      const byId = (id: string) =>
        meshes.find((m) => m.userData.sourceId === id)!;
      const center = (id: string) =>
        byId(id).geometry.boundingBox!.getCenter(new V());
      const box = new T.Box3().setFromObject(model);
      const pivot =
        scene === 'eye'
          ? center('sclera_r')
          : scene === 'elbow'
            ? new V(-0.214, 1.1, -0.027)
            : scene === 'ankle'
              ? center('talus_r')
              : scene === 'shoulder'
                ? new V(-0.165, 1.38, -0.027)
                : scene === 'tongue'
                  ? center('tongue')
                  : box.getCenter(new V());
      const target = pivot.clone();
      if (scene === 'shoulder') target.add(new V(-0.125, -0.125, 0));
      if (scene === 'ankle') target.add(new V(0, 0.126, 0.05));
      if (scene === 'elbow') target.add(new V(0, 0.04, 0.067));
      const span = {
        elbow: 0.69,
        ankle: 0.64,
        eye: 0.091,
        shoulder: 0.58,
        tongue: 0.145,
        heart: 0.175,
      }[scene];
      function orient(a?: Artery) {
        const v =
          scene === 'heart'
            ? a === 'Cx'
              ? new V(1, 0.24, -0.87)
              : a === 'CD'
                ? new V(-1, -0.55, 0.5)
                : new V(0.37, 0.1, 1)
            : scene === 'elbow' || scene === 'ankle'
              ? new V(-1, 0, 0.15)
              : scene === 'eye'
                ? new V(-0.6, 1, 0.45)
                : scene === 'tongue'
                  ? new V(-1, 0.38, 0.42)
                  : new V(0, 0.1, 1);
        camera.position.copy(target).add(v.normalize());
        controls.target.copy(target);
        camera.zoom = 1;
        camera.updateProjectionMatrix();
        controls.update();
      }
      reset.current = () => orient(latest.current.artery);
      orient(latest.current.artery);
      controls.enablePan = false;
      controls.minZoom = 0.65;
      controls.maxZoom = 4;
      let dirty = true;
      controls.addEventListener('change', () => {
        dirty = true;
      });
      const resize = new ResizeObserver(() => {
        const w = el.clientWidth,
          h = el.clientHeight;
        if (!w || !h) return;
        const r = (span / 2) * Math.max(1, (h / w) * 0.91);
        camera.left = (-r * w) / h;
        camera.right = -camera.left;
        camera.top = r;
        camera.bottom = -r;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        dirty = true;
      });
      resize.observe(el);
      const tags: HTMLElement[] = [];
      dispose = () => {
        cancelAnimationFrame(frame);
        controls.dispose();
        resize.disconnect();
        clean(model);
        clean(overlay);
        renderer.dispose();
        canvas.remove();
        tags.forEach((t) => t.remove());
        reset.current = () => {};
      };
      const axis =
        scene === 'eye'
          ? new V(0, 1, 0)
          : scene === 'shoulder'
            ? new V(0, 0, 1)
            : new V(1, 0, 0);
      const rot = new T.Quaternion(),
        pt = new V(),
        end = new V();
      const animate = meshes.map((m) => {
        const id = m.userData.sourceId as string;
        const index = names.indexOf(id),
          label = l?.labels[index],
          g = m.geometry,
          p = g.attributes.position,
          rest = p.clone(),
          b = g.boundingBox!;
        const flex = l?.muscles.split(' ').includes(id);
        const fixed = l?.fixed.split(' ').includes(id);
        if (id === 'cornea_r') {
          m.material.transparent = true;
          m.material.opacity = 0.15;
          m.material.depthWrite = false;
        }
        if (id === 'sclera_r') m.material.color.setHex(0xefe8df);
        if (id === 'iris_r') m.material.color.setHex(0x386574);
        if (flex && id !== 'calcaneal_tendon_r')
          m.material.color.setHex(0xb94a3b);
        if (scene === 'heart' && id.includes('artery'))
          m.material.color.setHex(0xcb2e26);
        const anchor = b.getCenter(new V());
        const slot = scene === 'heart' ? -1 : callouts[scene].indexOf(index);
        if (label) {
          const midpoint = anchor.clone();
          let nearest = Infinity;
          for (let j = 0; j < p.count; j++) {
            const d = pt.fromBufferAttribute(p, j).distanceToSquared(midpoint);
            if (d < nearest) {
              nearest = d;
              anchor.copy(pt);
            }
          }
        }
        const weight = (v: T.Vector3) =>
          fixed
            ? 0
            : scene === 'tongue'
              ? T.MathUtils.smoothstep(v.z, b.min.z, b.max.z)
              : !flex
                ? 1
                : scene === 'eye'
                  ? T.MathUtils.smoothstep(v.z, b.min.z, b.max.z)
                  : scene === 'shoulder'
                    ? 1 - T.MathUtils.smoothstep(v.y, b.min.y, b.max.y)
                    : scene === 'ankle'
                      ? 1 - T.MathUtils.smoothstep(v.y, b.min.y, b.max.y)
                      : 1 -
                        T.MathUtils.smoothstep(v.y, b.min.y, pivot.y + 0.15);
        const weights = l
          ? Float32Array.from({ length: p.count }, (_, j) =>
              weight(pt.fromBufferAttribute(rest, j)),
            )
          : [];
        const transform = (v: T.Vector3, w: number, phase: number) => {
          if (scene === 'tongue') {
            v.z += 0.018 * phase * w;
            v.y -= 0.004 * w * phase;
            return v;
          }
          return v.lerp(
            end.copy(v).sub(pivot).applyQuaternion(rot).add(pivot),
            w,
          );
        };
        const tag = document.createElement('span');
        if (label) {
          tag.textContent = label;
          el.append(tag);
          tags.push(tag);
        }
        return (phase: number, update: boolean, visible: boolean) => {
          if (update && !fixed) {
            for (let j = 0; j < p.count; j++) {
              transform(pt.fromBufferAttribute(rest, j), weights[j], phase);
              p.setXYZ(j, pt.x, pt.y, pt.z);
            }
            p.needsUpdate = true;
            g.computeVertexNormals();
            m.frustumCulled = false;
          }
          if (!label) return;
          tag.hidden = !visible;
          if (!visible) return;
          transform(pt.copy(anchor), weight(anchor), phase).project(camera);
          const x = ((pt.x + 1) * el.clientWidth) / 2,
            y = ((1 - pt.y) * el.clientHeight) / 2;
          if (x < 0 || y < 0 || x > el.clientWidth || y > el.clientHeight) {
            tag.hidden = true;
            return;
          }
          const right = slot % 2 === 1;
          const top =
            (el.clientHeight * (Math.floor(slot / 2) + 1)) /
            (Math.ceil(l!.labels.length / 2) + 1);
          tag.style.top = top + 'px';
          tag.style[right ? 'right' : 'left'] = '8px';
          const x0 = right
            ? el.clientWidth - tag.offsetWidth - 8
            : tag.offsetWidth + 8;
          tag.style.setProperty('--dx', x - x0 + 'px');
          tag.style.setProperty('--dy', y - top + 'px');
          tag.style.setProperty('--width', Math.hypot(x - x0, y - top) + 'px');
          tag.style.setProperty('--angle', Math.atan2(y - top, x - x0) + 'rad');
          tag.style.setProperty('--from', right ? '0%' : '100%');
        };
      });
      let flow: ((t: number, hex?: string) => void) | undefined,
        elapsed = 0,
        prev = 0;
      let last = -1,
        old: Props | undefined;
      function tick() {
        if (dead) return;
        const state = latest.current,
          phase = state.phase ?? 0;
        frame = requestAnimationFrame(tick);
        const now = performance.now();
        const running = scene === 'heart' && !state.paused && !document.hidden;
        if (!running) prev = 0;
        if (!dirty && state === old && (!running || now - prev < 1000 / 32))
          return;
        if (running) {
          if (prev) elapsed += Math.min(80, now - prev) / 1000;
          prev = now;
        }
        dirty = false;
        if (scene === 'heart') {
          if (old?.artery !== state.artery) orient(state.artery);
          if (
            old?.artery !== state.artery ||
            old?.level !== state.level ||
            old?.left !== state.left ||
            old?.stage !== state.stage ||
            old?.collaterals !== state.collaterals
          )
            flow = drawCoronary(overlay, meshes, state);
          flow?.(elapsed, state.tissueColor);
        } else {
          rot.setFromAxisAngle(
            axis,
            ((scene === 'ankle' ? 1 : -1) * phase * l!.range * Math.PI) / 180,
          );
          for (const fn of animate) fn(phase, last !== phase, !!state.labels);
        }
        last = phase;
        old = state;
        renderer.render(world, camera);
      }
      tick();
      report('');
      latest.current.onReady?.(true);
    }
    void setup().catch(() => {
      if (!dead) dispose();
      if (!dead)
        report('Não foi possível abrir o modelo. Recarregue o laboratório.');
    });
    return () => {
      dead = true;
      latest.current.onReady?.(false);
      dispose();
    };
  }, [scene]);
  return (
    <>
      <div className="ms-scene" ref={host}>
        <b>{error}</b>
      </div>
      <div className="ms-hint">
        Arraste para girar · role para ampliar{' '}
        <button onClick={() => reset.current()}>Centralizar</button>
      </div>
    </>
  );
}
