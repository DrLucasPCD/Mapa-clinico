import { orientAtlas } from './atlas-winding';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useEffect, useRef, useState } from 'react';
import { loadDetailedManifest, loadDetailedModel } from './detailed-models';
import { type Pose, type Joint } from './leg-motion';
type State = {
  right: boolean;
  layer: number;
  pose: Pose;
  labels: boolean;
  focus: Joint;
};
const anchors = [
  ['Osso do quadril', 'hip_bone', 0],
  ['Glúteo máximo', 'gluteus_maximus_muscle', 1],
  ['Vasto lateral', 'vastus_lateralis_muscle', 0],
  ['Bíceps femoral', 'long_head_of_biceps_femoris', 1],
  ['Patela', 'patella', 0],
  ['Gastrocnêmio', 'lateral_head_of_gastrocnemius', 1],
  ['Tíbia', 'tibia', 0],
  ['Tendão calcâneo', 'calcaneal_tendon', 1],
  ['Tálus', 'talus', 0],
  ['Fêmur', 'femur', 1],
  ['Fíbula', 'fibula', 1],
  ['Calcâneo', 'calcaneus', 1],
  ['Trato iliotibial', 'iliotibial_tract', 1],
  ['Menisco lateral', 'lateral_meniscus', 1],
  ['Retináculo patelar', 'lateral_patellar_retinaculum', 0],
  ['Aponeurose plantar', 'plantar_aponeurosis', 0],
] as const;
// In atlas coordinates the right side is negative X, anterior positive Z.
function rig(source: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>) {
  orientAtlas(source.geometry);
  const id: string = source.userData.sourceId;
  const rigid = source.userData.anatomySystem === 'skeletal';
  const seg = id.startsWith('hip_bone')
    ? 0
    : id.startsWith('femur')
      ? 1
      : /^(tibia|fibula)_/.test(id)
        ? 2
        : 3;
  const g = source.geometry,
    p = g.attributes.position;
  const indices = new Uint16Array(4 * p.count),
    weights = new Float32Array(4 * p.count);
  const smooth = (v: number, r: number) => T.MathUtils.smoothstep(v, -r, r);
  for (let n = 0; n < p.count; n++) {
    const y = p.getY(n);
    let i = seg,
      w = 0;
    if (id.startsWith('patella_')) {
      i = 4;
      w = 0;
    } else if (!rigid) {
      if (y > 0.64) {
        i = 0;
        w = smooth(0.86 - y, 0.1);
      } else if (y > 0.25) {
        i = 1;
        w = smooth(0.43 - y, 0.073);
      } else {
        i = 2;
        w = smooth(0.08 - y, 0.047);
      }
    }
    indices[n * 4] = i;
    indices[n * 4 + 1] = Math.min(i + 1, 4);
    weights[n * 4] = 1 - w;
    weights[n * 4 + 1] = w;
  }
  g.setAttribute('skinIndex', new T.BufferAttribute(indices, 4));
  g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
  const mat = source.material;
  mat.color.setHex(
    rigid
      ? 0xfce5bd
      : /tendon|tract|retinacul|ligament|aponeuros/.test(id)
        ? 0xecd6bf
        : source.userData.anatomySystem === 'articular'
          ? 0x98cfcf
          : 0xb34437,
  );
  mat.roughness = 0.62;
  mat.side = T.DoubleSide;
  const mesh = new T.SkinnedMesh(g, mat);
  mesh.userData = source.userData;
  mesh.frustumCulled = false;
  return mesh;
}
export default function LegView(props: State) {
  const host = useRef<HTMLDivElement>(null),
    update = useRef<(s: State) => void>(() => {}),
    latest = useRef(props);
  const [msg, note] = useState('Preparando as camadas do atlas…');
  useEffect(() => {
    latest.current = props;
    update.current(props);
  }, [props]);
  useEffect(() => {
    const el = host.current!,
      svg = el.querySelector('svg')!;
    let dead = false,
      release = () => {};
    async function create() {
      const manifest = await loadDetailedManifest('male');
      if (dead) return;
      const ids = manifest.organs
        .filter(
          (o) =>
            !o.organ_id.startsWith('psoas_major_') &&
            /_[rl]$/.test(o.organ_id) &&
            (/^(hip_bone|calcaneal_tendon)_/.test(o.organ_id) ||
              (/lower limb/.test(o.path[0]) &&
                ['muscular', 'skeletal', 'articular'].includes(o.system))),
        )
        .map((o) => o.organ_id);
      const raw = await loadDetailedModel('male', undefined, ids);
      const source = raw.children as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >[];
      const dispose = () =>
        source.forEach((m) => {
          m.material.dispose();
          m.geometry.dispose();
        });
      if (dead) {
        dispose();
        return;
      }
      release = dispose;
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
      el.prepend(renderer.domElement);
      const scene = new T.Scene(),
        camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 8);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan = false;
      controls.enableDamping = false;
      controls.minZoom = 0.7;
      controls.maxZoom = 2.8;
      const light = new T.DirectionalLight(0xffe6d0, 2.35),
        fill = new T.DirectionalLight(0xc5dfff, 1.9);
      light.position.set(-1, 1, 2);
      fill.position.set(1, 1, -1);
      scene.add(light, fill, new T.HemisphereLight(0xfff8f4, 0xe5cad1, 1.8));
      const rigs = [-1, 1].map((sign) => {
        const group = new T.Group();
        const bones = Array.from({ length: 5 }, () => new T.Bone());
        group.add(bones[0]);
        bones[0].add(bones[1]);
        bones[1].add(bones[2]);
        bones[2].add(bones[3]);
        bones[1].add(bones[4]);
        bones[1].position.set(0.058 * sign, 0.858, -0.017);
        bones[2].position.set(0.025 * sign, -0.427, -0.006);
        bones[3].position.set(-0.009 * sign, -0.352, -0.006);
        bones[4].position.copy(bones[2].position);
        group.updateMatrixWorld(true);
        const skeleton = new T.Skeleton(bones);
        const meshes = source
          .filter((m) => m.userData.sourceId.endsWith(sign < 0 ? '_r' : '_l'))
          .map((m) => {
            const mesh = rig(m);
            mesh.bind(skeleton, new T.Matrix4());
            group.add(mesh);
            return mesh;
          });
        scene.add(group);
        const tags = anchors.map(([, id]) => {
          const m = meshes.find(
            (o) => o.userData.sourceId === id + (sign < 0 ? '_r' : '_l'),
          );
          if (!m) return null;
          const point = m.geometry.boundingBox!.getCenter(new T.Vector3());
          let vertex = 0,
            min = Infinity;
          const v = new T.Vector3();
          for (let i = 0; i < m.geometry.attributes.position.count; i++) {
            v.fromBufferAttribute(m.geometry.attributes.position, i);
            const distance = v.distanceToSquared(point);
            if (distance < min) {
              min = distance;
              vertex = i;
            }
          }
          return { vertex, m };
        });
        return { bones, group, meshes, tags, skeleton };
      });
      let side: boolean | undefined;
      const reset = () => {
        const d = latest.current.right ? -1 : 1;
        camera.position.set(d * 2, 0.55, 0.27);
        controls.target.set(d * 0.085, 0.51, 0.06);
        camera.zoom = 1;
        camera.updateProjectionMatrix();
        controls.update();
      };
      const render = () => {
        const { right, layer, pose, labels, focus } = latest.current;
        const obj = rigs[right ? 0 : 1];
        rigs[0].group.visible = right;
        rigs[1].group.visible = !right;
        const [, h, k, a] = obj.bones;
        h.rotation.x = -T.MathUtils.degToRad(pose.hip);
        k.rotation.x = T.MathUtils.degToRad(pose.knee);
        a.rotation.x = -T.MathUtils.degToRad(pose.ankle);
        obj.bones[4].rotation.x = k.rotation.x * 0.62;
        // Recenter in the sagittal plane so the feet stay visible during high flexion.
        const footZ =
          0.427 * Math.sin(-h.rotation.x) +
          0.352 * Math.sin(-h.rotation.x - k.rotation.x);
        const toeZ =
          footZ + 0.184 * Math.cos(h.rotation.x + k.rotation.x + a.rotation.x);
        const kneeZ = 0.427 * Math.sin(-h.rotation.x);
        const minZ = Math.min(-0.13, footZ - 0.08, toeZ, kneeZ - 0.06);
        const maxZ = Math.max(0.1, footZ + 0.08, toeZ, kneeZ + 0.06);
        const centerZ = (minZ + maxZ) / 2;
        camera.position.z += centerZ - controls.target.z;
        controls.target.z = centerZ;
        const w = el.clientWidth,
          height = el.clientHeight;
        if (!w || !height) return;
        const r = Math.max(
          0.56,
          (Math.max(0.85, (maxZ - minZ) * 1.17) * height) / (2 * w),
        );
        camera.left = (-r * w) / height;
        camera.right = -camera.left;
        camera.top = r;
        camera.bottom = -r;
        camera.updateProjectionMatrix();
        for (const m of obj.meshes) {
          const sys = m.userData.anatomySystem;
          m.visible =
            layer === 0 ||
            sys === 'skeletal' ||
            (layer === 1 && sys === 'articular') ||
            (layer === 3 &&
              /tendon|retinacul|tract|aponeuros/.test(m.userData.sourceId));
          const highlight = {
            hip: /gluteus|hip_bone/,
            knee: /vastus_lateralis|patella|biceps_femoris/,
            ankle: /gastrocnemius|talus|tibialis_anterior/,
          }[focus];
          m.material.emissive.setHex(
            highlight.test(m.userData.sourceId) ? 0x49230d : 0,
          );
        }
        renderer.render(scene, camera);

        const rows = [0, 1].map(
          () => [] as { i: number; x: number; y: number }[],
        );
        obj.tags.forEach((tag, i) => {
          const node = svg.children[i] as SVGGElement;
          node.style.display = 'none';
          if (!labels || !tag || !tag.m.visible || (layer === 0 && i >= 9))
            return;
          const v = tag.m
            .getVertexPosition(tag.vertex, new T.Vector3())
            .project(camera);
          if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return;
          rows[anchors[i][2]].push({
            i,
            x: ((v.x + 1) * w) / 2,
            y: ((1 - v.y) * height) / 2,
          });
        });
        rows.forEach((row, s) => {
          let last = -10;
          row
            .sort((u, v) => u.y - v.y)
            .forEach(({ i, x, y }, j) => {
              const node = svg.children[i] as SVGGElement;
              const tx = s ? w - 10 : 10,
                ty = Math.min(
                  height - 14 - 28 * (row.length - j - 1),
                  Math.max(y, last + 28),
                );
              last = ty;
              node.style.display = '';
              node.children[0].setAttribute(
                'd',
                'M' + x + ' ' + y + ' L' + tx + ' ' + ty,
              );
              node.children[1].setAttribute(
                'transform',
                'translate(' + x + ',' + y + ')',
              );
              node.children[2].setAttribute(
                'transform',
                'translate(' + tx + ',' + (ty - 4) + ')',
              );
            });
        });
      };
      controls.addEventListener('change', render);
      renderer.domElement.ondblclick = reset;
      const resize = new ResizeObserver(() => {
        const w = el.clientWidth,
          h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        render();
      });
      resize.observe(el);
      update.current = (s) => {
        if (s.right !== side) {
          side = s.right;
          reset();
        }
        render();
      };
      release = () => {
        resize.disconnect();
        controls.dispose();
        rigs.forEach((r) => r.skeleton.dispose());
        dispose();
        renderer.dispose();
        renderer.domElement.remove();
        update.current = () => {};
      };
      update.current(latest.current);
      note('');
    }
    void create().catch(() => {
      if (!dead) note('Atlas 3D indisponível. Confira a conexão e o WebGL.');
    });
    return () => {
      dead = true;
      release();
    };
  }, []);
  return (
    <div className="leg-stage" ref={host} aria-label="Perna articulada 3D">
      <svg>
        {anchors.map(([name, , side]) => (
          <g key={name} style={{ display: 'none' }}>
            <path stroke="#9ae7d3" fill="none" />
            <circle r="3" fill="#90eed9" />
            <text textAnchor={side ? 'end' : 'start'}>{name}</text>
          </g>
        ))}
      </svg>
      {msg && <span>{msg}</span>}
    </div>
  );
}
