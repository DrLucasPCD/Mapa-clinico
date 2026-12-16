import * as T from 'three';
import type { Pose, Point } from './hand-motion';
type XYZ = [number, number, number];
const V = T.Vector3;
const ivory = 0xeac796,
  red = 0xe54944,
  blue = 0x4697cf,
  cream = 0xffefd2,
  nerve = 0xf7bd4a;
export function createHand() {
  const root = new T.Group();
  const parts: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  const jointGroups: T.Group[][] = [];

  let digit = -1;
  function add(
    parent: T.Group,
    id: string,
    label: string,
    system: string,
    g: T.BufferGeometry,
    color: number,
    layer = 'Osso',
  ) {
    const part = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ color, roughness: 0.49 }),
    );
    part.userData = { id, label, system, layer, digit };
    parent.add(part);
    parts.push(part);
    return part;
  }
  function oval(
    parent: T.Group,
    id: string,
    label: string,
    pos: XYZ,
    size: XYZ,
    color = ivory,
    sys = 'skeletal',
    layer = 'Osso',
  ) {
    const g = new T.SphereGeometry(1, 20, 14);
    g.scale(...size);
    g.translate(...pos);
    return add(parent, id, label, sys, g, color, layer);
  }
  function tube(
    parent: T.Group,
    id: string,
    label: string,
    sys: string,
    points: XYZ[],
    radius: number,
    color: number,
    layer = 'Tendão',
  ) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
    return add(
      parent,
      id,
      label,
      sys,
      new T.TubeGeometry(curve, 20, radius, 9, false),
      color,
      layer,
    );
  }
  function shaft(
    parent: T.Group,
    id: string,
    label: string,
    len: number,
    r: number,
    last = false,
  ) {
    const outline = [
      [0, 0],
      [0.8, 0.035],
      [1, 0.08],
      [0.87, 0.16],
      [0.63, 0.31],
      [0.55, 0.55],
      [0.59, 0.69],
      [0.87, 0.84],
      [0.94, 0.9],
      [0.7, 0.97],
      [0, 1],
    ];
    const g = new T.LatheGeometry(
      outline.map(
        ([x, y]) =>
          new T.Vector2(r * x * (last && y > 0.7 ? 0.81 : 1), y * len),
      ),
      24,
    );
    g.scale(1, 1, 0.86);
    g.computeVertexNormals();
    add(parent, id, label, 'skeletal', g, ivory);
  }
  const carpals: [string, string, number, number, number, number][] = [
    ['scaphoid', 'Escafoide', 14, 7, 0, 8],
    ['lunate', 'Semilunar', 0, 6, 0, 7],
    ['triquetrum', 'Piramidal', -14, 6, -1, 7],
    ['pisiform', 'Pisiforme', -16, 6, 8, 5],
    ['trapezium', 'Trapézio', 22, 19, 2, 7],
    ['trapezoid', 'Trapezoide', 10, 19, 0, 6],
    ['capitate', 'Capitato', -3, 20, 0, 8],
    ['hamate', 'Hamato', -18, 19, 0, 8],
  ];
  for (const [id, n, x, y, z, r] of carpals)
    oval(root, id, n, [x, y, z], [r, r * 0.98, r * 0.9]);
  oval(
    root,
    'thenar',
    'Eminência tenar',
    [22, 39, 10],
    [13, 28, 8],
    0xbc5140,
    'muscular',
    'Músculo',
  ).rotation.z = -0.18;
  oval(
    root,
    'hypothenar',
    'Eminência hipotenar',
    [-28, 40, 7],
    [10, 29, 7],
    0xb5473a,
    'muscular',
    'Músculo',
  );
  tube(
    root,
    'palmar_arch',
    'Arco palmar superficial',
    'cardiovascular',
    [
      [-18, -7, 13],
      [-22, 32, 15],
      [-19, 49, 16],
      [1, 56, 17],
      [24, 45, 16],
    ],
    2,
    red,
    'Vaso',
  );
  tube(
    root,
    'median_nerve',
    'Nervo mediano',
    'nervous',
    [
      [6, -12, 11],
      [6, 22, 12],
      [9, 37, 13],
      [16, 54, 14],
    ],
    2.1,
    nerve,
    'Nervo',
  );
  tube(
    root,
    'ulnar_nerve',
    'Nervo ulnar',
    'nervous',
    [
      [-14, -12, 12],
      [-16, 25, 12],
      [-19, 40, 13],
      [-26, 60, 11],
    ],
    1.6,
    nerve,
    'Nervo',
  );
  const palmSkin = oval(
    root,
    'palm_skin',
    'Pele da palma',
    [0, 43, 1],
    [46, 53, 19],
    0xe6a185,
    'skin',
    'Pele',
  );
  palmSkin.material.transparent = true;
  palmSkin.material.depthWrite = false;
  for (let k = 0; k < 3; k++) {
    const m = oval(
      root,
      'interosseous_' + k,
      'Interósseo dorsal ' + (k + 2),
      [0, 0, 0],
      [7, 30, 5],
      0xb34c40,
      'muscular',
      'Músculo',
    );
    m.position.set(9 - k * 17, 51, -3);
    m.rotation.z = (k - 1) * 0.18;
  }
  const digits = ['polegar', 'indicador', 'médio', 'anelar', 'mínimo'];
  const lengths = [
    [40, 31, 23],
    [60, 42, 24, 19],
    [64, 46, 29, 20],
    [59, 43, 27, 19],
    [50, 34, 20, 16],
  ];
  for (let i = 0; i < 5; i++) {
    digit = i;
    const thumb = i === 0,
      n = ' · ' + digits[i],
      origin = new T.Group();
    origin.position.set(
      [23, 12, -1, -13, -23][i],
      thumb ? 20 : 23,
      thumb ? 6 : 0,
    );
    root.add(origin);
    const groups = [origin];
    let parent = origin;
    const lens = lengths[i];
    for (const [s, l] of lens.entries()) {
      const last = s === lens.length - 1;
      const joint = s === 1 ? 'MCF' : thumb ? 'IF' : s === 2 ? 'IFP' : 'IFD';
      const key = i + '_' + s;
      const r = (thumb ? 8.6 : i === 4 ? 6 : 7.6) - 0.64 * s;
      const id = s
        ? 'finger_' + i + '_' + (s - 1)
        : ['first', 'second', 'third', 'fourth', 'fifth'][i] +
          '_metacarpal_bone';
      shaft(
        parent,
        id,
        (s
          ? 'Falange ' + (last ? 'distal' : s === 1 ? 'proximal' : 'média')
          : 'Metacarpal') + n,
        l,
        r,
        last,
      );
      if (s)
        oval(
          parent,
          'joint_' + key,
          joint + n,
          [0, 0.1, 0],
          [r, 0.42 * r, 0.89 * r],
          0x91cfd6,
        );
      if (s || thumb) {
        const skin = oval(
          parent,
          'skin_' + key,
          'Contorno' + n,
          [0, l * 0.5, 0],
          [r + 3.2, l * 0.5 + r * 0.97, r + 3.7],
          0xf0a995,
          'skin',
          'Pele',
        );
        skin.material.transparent = true;
        skin.material.opacity = 0.18;
        skin.material.depthWrite = false;
      }
      if (last)
        oval(
          parent,
          'nail_' + i,
          'Unha' + n,
          [0, l * 0.69, -r - 1.7],
          [r * 0.91, l * 0.38, 1],
          0xf6d1bd,
          'skin',
          'Pele',
        );
      const start = s ? -2 : -17,
        end = last ? l * 0.38 : l + 2;
      const tendon = (
        name: string,
        title: string,
        z: number,
        c: number,
        e = end,
      ) => {
        const a = tube(
          parent,
          name + '_' + key,
          title + n,
          'muscular',
          [
            [0, start, z],
            [0, l * 0.19, z * 0.97],
            [0, e * 0.75, z * 0.88],
            [0, e, last ? z * 0.54 : z - 0.3],
          ],
          1.52,
          c,
        );
        a.geometry.scale(1.4, 1, 1);
      };
      tendon(
        'deep',
        thumb ? 'Flexor longo do polegar' : 'Flexor profundo dos dedos',
        r + 0.55,
        0xdb5d44,
      );
      tendon(
        'extensor',
        thumb ? 'Extensor longo do polegar' : 'Aparelho extensor',
        -r - 0.35,
        cream,
      );
      if (!thumb && !last) {
        if (s < 2)
          tendon('superficial', 'Flexor superficial dos dedos', r + 3, blue);
        else
          for (const d of [-1, 1])
            tube(
              parent,
              'split_' + key + '_' + d,
              'Inserção do flexor superficial' + n,
              'muscular',
              [
                [0, -2, r + 3],
                [d * 3, 3, r + 2],
                [d * 4, l * 0.43, r * 0.44],
              ],
              1.3,
              blue,
            );
      }
      if (s && !last) {
        const band = thumb ? 'oblíqua' : s === 1 ? 'A2' : 'A4';
        tube(
          parent,
          'pulley_' + key,
          'Polia ' + band + n,
          'skeletal',
          Array.from({ length: 9 }, (_, k) => {
            const a = (k * Math.PI) / 8;
            return [
              Math.cos(a) * (r - 0.4),
              l * 0.48,
              Math.sin(a) * (r + 4.8),
            ] as XYZ;
          }),
          1.3,
          0xead3a1,
          'Polia',
        );
      }
      for (const neural of [true, false]) {
        const offset = (r + 1) * (neural ? 1 : -1);
        tube(
          parent,
          (neural ? 'digital_nerve_' : 'digital_artery_') + key,
          (neural ? 'Nervo digital' : 'Artéria digital') + n,
          neural ? 'nervous' : 'cardiovascular',
          [
            [offset, start * 0.42, s ? 3 : 10],
            [offset, l * 0.46, s ? 4 : 10],
            [offset, last ? l * 0.8 : l + 1, 3],
          ],
          neural ? 0.76 : 0.88,
          neural ? nerve : red,
          neural ? 'Nervo' : 'Vaso',
        );
      }
      if (!last) {
        const next = new T.Group();
        parent.add(next);
        next.position.y = l;
        parent = next;
        groups.push(next);
      }
    }
    jointGroups.push(groups);
  }
  // Bend each pair of neighbouring tube ends onto the same ring.
  // Rest vertices are immutable, so repeated flexion cannot accumulate drift.
  const seams: (() => void)[] = [];
  for (const [i, groups] of jointGroups.entries()) {
    for (const kind of [
      'extensor',
      'deep',
      'superficial',
      'digital_nerve',
      'digital_artery',
    ]) {
      for (let j = 1; j < groups.length; j++) {
        const before = parts.find(
          (p) => p.userData.id === kind + '_' + i + '_' + (j - 1),
        );
        const after = parts.find(
          (p) => p.userData.id === kind + '_' + i + '_' + j,
        );
        if (!before || !after) continue;
        const a = before.geometry.attributes.position,
          b = after.geometry.attributes.position;
        const restA = a.clone(),
          restB = b.clone(),
          q = new T.Quaternion(),
          ring = new V(),
          v = new V(),
          v2 = new V();
        const joint = groups[j],
          len = joint.position.y;
        const stride = 10;
        const midpoint = new V(0, len, 0);
        seams.push(() => {
          q.identity().slerp(joint.quaternion, 0.5);
          const inverse = joint.quaternion.clone().invert();
          for (let k = 0; k < stride; k++) {
            const end = a.count - stride + k;
            ring.fromBufferAttribute(restA, end).sub(midpoint);
            v.fromBufferAttribute(restB, k);
            ring.lerp(v, 0.5);
            ring.y = 0;
            ring.applyQuaternion(q);
            v2.copy(ring).applyQuaternion(inverse);
            for (let step = 0; step < 6; step++) {
              const f = (1 - step / 6) ** 2;
              const ia = end - step * stride,
                ib = k + step * stride;
              v.fromBufferAttribute(restA, ia).lerp(ring, f);
              v.y += len * f;
              a.setXYZ(ia, v.x, v.y, v.z);
              v.fromBufferAttribute(restB, ib).lerp(v2, f);
              b.setXYZ(ib, v.x, v.y, v.z);
            }
          }
          a.needsUpdate = b.needsUpdate = true;
        });
      }
    }
  }
  const up = new V(0, 1, 0);
  function pose(data: Pose, world?: Point[], mirror = 1) {
    root.quaternion.identity();
    root.scale.set(1, 1, 1);
    const pts = world?.map((p) => new V(-p.x, -p.y, -p.z));
    const ray = (a: number, b: number) =>
      pts![b].clone().sub(pts![a]).normalize();
    if (pts) {
      const y = ray(0, 9),
        z = ray(17, 5).multiplyScalar(mirror).cross(y).normalize();
      root.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(y.clone().cross(z), y, z),
      );
      root.scale.x = mirror;
    }
    jointGroups.forEach((groups, i) => {
      const { spread, angles } = data[i];
      const inv = root.quaternion.clone().invert();
      groups.forEach((group, s) => {
        if (pts && (s || !i)) {
          const idx = (i ? 0 : 1) + i * 4 + s;
          const v = ray(idx, idx + 1).applyQuaternion(inv);
          v.x *= mirror;
          group.quaternion.setFromUnitVectors(up, v);
        } else if (s === 0)
          group.rotation.set(
            i === 0 ? 0.33 : 0,
            0,
            (-(i ? [0, 7, 0, -7, -13][i] : spread) * Math.PI) / 180,
          );
        else
          group.rotation.set(
            (angles[s - 1] * Math.PI) / 180,
            i ? 0 : -0.45,
            s === 1 && i
              ? ((-spread + [0, 7, 0, -7, -13][i]) * Math.PI) / 180
              : 0,
            'ZXY',
          );
        if (pts) {
          // Express the next bone in the already rotated parent frame.
          const local = group.quaternion.clone();
          if (mirror < 0) {
            local.y *= -1;
            local.z *= -1;
          }
          inv.premultiply(local.invert());
        }
      });
    });
    for (const bend of seams) bend();
    root.updateMatrixWorld(true);
  }
  return { root, parts, pose, jointGroups };
}
