import * as T from 'three';
import type { Pose, Point } from './hand-motion';
type XYZ = [number, number, number];
const V = T.Vector3;
const ivory = 0xeac796,
  red = 0xe54944,
  blue = 0x4697cf,
  cream = 0xffefd2,
  nerve = 0xf7bd4a;
/** Basis from wrist + MCP landmarks, not screen X or visibility of the thumb. */
export function palmOrientation(world: Point[], side: number) {
  const point = (i: number) => new V(world[i].x, -world[i].y, -world[i].z);
  const up = point(5)
    .add(point(9))
    .add(point(13))
    .add(point(17))
    .multiplyScalar(0.25)
    .sub(point(0));
  const across = point(5).sub(point(17)).multiplyScalar(side);
  if (up.lengthSq() < 0.000001 || across.lengthSq() < 0.000001) return null;
  up.normalize();
  across.normalize();
  const normal = across.cross(up);
  if (!Number.isFinite(normal.lengthSq()) || normal.lengthSq() < 0.09)
    return null;
  normal.normalize();
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(up.clone().cross(normal), up, normal),
  );
}
/** Mirror presentation only; projected labels and pointer X use this too. */
export function presentationX(x: number, mirrored: boolean) {
  return mirrored ? -x : x;
}
export function createHand() {
  const root = new T.Bone();
  const skinTone = new T.Color(0xd39a7d);
  function finishSkin(g: T.BufferGeometry, color: number) {
    const pos = g.attributes.position,
      uv = g.attributes.uv;
    if (!uv) return;
    const c = new Float32Array(pos.count * 3),
      base = new T.Color(color);
    for (let k = 0; k < pos.count; k++) {
      const a = uv.getX(k),
        b = uv.getY(k),
        z = pos.getZ(k);
      const fine = Math.cos(41 * a + 8 * b) * Math.sin(37 * b - 9 * a);
      const warm = Math.max(0, Math.sin(a * Math.PI * 2));
      base
        .clone()
        .lerp(skinTone, 0.12 + 0.18 * warm)
        .multiplyScalar(0.97 + 0.02 * fine + 0.018 * Math.tanh(z / 10))
        .toArray(c, k * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
  }
  const parts: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  const jointGroups: T.Bone[][] = [];

  let digit = -1;
  function add(
    parent: T.Object3D,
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
    if (layer === 'Pele' && !id.startsWith('nail_')) {
      finishSkin(g, color);
      part.material.vertexColors = true;
      part.material.color.setHex(0xffffff);
      part.material.roughness = 0.66;
    }
    part.userData = { id, label, system, layer, digit };
    parent.add(part);
    parts.push(part);
    return part;
  }
  function oval(
    parent: T.Object3D,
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
    parent: T.Object3D,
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
    parent: T.Object3D,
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
  // Tapered wrist, metacarpal arch, thenar pad and central palmar hollow.
  const palm = new T.PlaneGeometry(1, 1, 48, 36);
  for (let j = 0; j <= 36; j++)
    for (let i = 0; i <= 48; i++) {
      const t = j / 36,
        a = (i * Math.PI) / 24,
        x = Math.cos(a),
        z = Math.sin(a);
      const width = 26 + 18 * Math.sin(t * 2.25) - 6 * Math.pow(t, 10);
      const pads =
        5 * Math.exp(-((x - 0.65) ** 2) * 10) +
        3 * Math.exp(-((x + 0.67) ** 2) * 12);
      palm.attributes.position.setXYZ(
        j * 49 + i,
        width * x,
        -11 + 96 * t - 10 * x * x * t * t,
        3 +
          z * (15 + Math.max(0, z) * pads) * (1 - 0.22 * t ** 12) -
          Math.max(0, z) ** 2 *
            (1.5 * Math.exp(-((t - (0.7 - 0.13 * x)) ** 2) * 1600) +
              1.1 * Math.exp(-((t - (0.49 - 0.1 * x)) ** 2) * 1400)),
      );
    }
  palm.computeVertexNormals();
  const palmSkin = add(
    root,
    'palm_skin',
    'Pele da palma',
    'skin',
    palm,
    0xe6a185,
    'Pele',
  );
  palmSkin.material.side = T.DoubleSide;
  // Common digital vessels and their two distal branches.
  for (const [i, x] of [9, -9, -25].entries()) {
    const y = i === 2 ? 48 : 54;
    tube(
      root,
      'palmar_common_' + i,
      'Artéria digital palmar comum ' + (i + 1),
      'cardiovascular',
      [
        [x * 0.76, y, 16],
        [x, 64, 14],
        [x, 75 - i * 3, 10],
      ],
      1.16,
      red,
      'Vaso',
    );
    for (const side of [-1, 1])
      tube(
        root,
        'palmar_fork_' + i + '_' + side,
        'Ramo digital palmar',
        'cardiovascular',
        [
          [x, 75 - i * 3, 10],
          [x + side * 2, 79 - i * 3, 7],
          [x + side * 3, 85 - i * 4, 4],
        ],
        0.77,
        red,
        'Vaso',
      );
  }
  tube(
    root,
    'palmar_deep',
    'Arco palmar profundo',
    'cardiovascular',
    [
      [20, 1, 4],
      [21, 28, 5],
      [10, 41, 7],
      [-9, 42, 7],
      [-22, 36, 6],
    ],
    1.55,
    red,
    'Vaso',
  );
  for (const [i, x] of [14, -1, -16, -30].entries()) {
    const belly = oval(
      root,
      'lumbrical_' + i,
      'Lumbrical ' + (i + 1),
      [0, 0, 0],
      [3.2, 16, 3.3],
      0xcb6552,
      'muscular',
      'Músculo',
    );
    belly.position.set(x + 4, 57 - i * 2, 10);
    belly.rotation.z = -0.19;
  }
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
      origin = new T.Bone();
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
        const envelope = new T.PlaneGeometry(1, 1, 24, 20);
        const points = envelope.attributes.position;
        for (let row = 0; row <= 20; row++)
          for (let k = 0; k <= 24; k++) {
            const t = row / 20,
              phi = (k * Math.PI) / 12,
              volar = Math.sin(phi);
            const tip = last
              ? Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.58) / 0.42) ** 2))
              : 1;
            const crease =
              volar > 0 ? 1.25 * Math.exp(-((t - 0.13) ** 2) * 440) : 0;
            const radius =
              r + 3.3 + 0.52 * Math.cos(t * 2 * Math.PI) - 0.72 * t - crease;
            points.setXYZ(
              row * 25 + k,
              Math.cos(phi) * radius * tip,
              t * (l + (last ? 4 : 0)) -
                (s === 1 && !thumb ? 9 * (1 - t) ** 4 : 0),
              tip *
                (volar * (radius + 0.7) +
                  1.35 +
                  (last ? (volar > 0 ? 2.0 : 0.55) * t : 0)),
            );
          }
        envelope.computeVertexNormals();
        const skin = add(
          parent,
          'skin_' + key,
          'Contorno' + n,
          'skin',
          envelope,
          0xe7a685,
          'Pele',
        );
        skin.material.side = T.DoubleSide;
        skin.material.transparent = true;
        skin.material.opacity = 0.18;
        skin.material.depthWrite = false;
      }
      if (last) {
        const form = new T.SphereGeometry(1, 28, 16);
        const pos = form.attributes.position;
        const color = new Float32Array(pos.count * 3);
        const nailTint = new T.Color(0xdca6a0),
          freeEdge = new T.Color(0xe8cbbf);
        for (let j = 0; j < pos.count; j++) {
          const x = pos.getX(j),
            y = pos.getY(j),
            z = pos.getZ(j);
          const round = Math.sign(x) * Math.abs(x) ** 0.88;
          const longitudinal = Math.sign(y) * Math.abs(y) ** 0.82;
          pos.setXYZ(
            j,
            round * r * 0.93,
            l * (0.67 + longitudinal * 0.31),
            -(r + 3.14) + z * 0.7 + x * x * 0.82 + y * 0.5,
          );
          nailTint
            .clone()
            .lerp(freeEdge, T.MathUtils.smoothstep(y, 0.52, 0.98) * 0.58)
            .toArray(color, j * 3);
        }
        form.setAttribute('color', new T.BufferAttribute(color, 3));
        form.computeVertexNormals();
        const nail = add(
          parent,
          'nail_' + i,
          'Unha' + n,
          'skin',
          form,
          0xffffff,
          'Pele',
        );
        nail.material.vertexColors = true;
        nail.material.roughness = 0.54;
      }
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
      if (s && !thumb && !last) {
        for (const side of [-1, 1]) {
          const lateral = tube(
            parent,
            'lateral_band_' + key + '_' + side,
            'Banda lateral do aparelho extensor' + n,
            'muscular',
            [
              [side * (s === 1 ? 1.7 : 4.3), 0, -r],
              [side * 4.5, l * 0.42, -r * 0.7],
              [side * (s === 1 ? 4.3 : 1.8), l, -r + 0.35],
            ],
            0.88,
            cream,
          );
          lateral.geometry.scale(1.16, 1, 1);
        }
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
        const next = new T.Bone();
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
      'skin',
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
        const stride = kind === 'skin' ? 25 : 10;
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
  const skinSurfaces = parts.filter((p) => p.userData.id.startsWith('skin_'));
  const up = new V(0, 1, 0);
  function pose(
    data: Pose,
    world?: Point[],
    anatomicalHand = 1,
    displayed?: T.Quaternion,
    detailLayers = true,
  ) {
    const facing = world ? palmOrientation(world, anatomicalHand) : null;
    if (world && !facing && displayed) return; // Keep the last coherent 3D pose.
    const pts =
      world && facing ? world.map((p) => new V(p.x, -p.y, -p.z)) : undefined;
    root.quaternion.copy(facing ?? new T.Quaternion());
    root.scale.set(anatomicalHand, 1, 1);
    const ray = (a: number, b: number) =>
      pts![b].clone().sub(pts![a]).normalize();
    jointGroups.forEach((groups, i) => {
      const { spread, angles } = data[i];
      const inv = root.quaternion.clone().invert();
      groups.forEach((group, s) => {
        if (pts && (s || !i)) {
          const idx = (i ? 0 : 1) + i * 4 + s;
          const v = ray(idx, idx + 1).applyQuaternion(inv);
          v.x *= anatomicalHand;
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
          if (anatomicalHand < 0) {
            local.y *= -1;
            local.z *= -1;
          }
          inv.premultiply(local.invert());
        }
      });
    });
    if (pts && displayed) root.quaternion.copy(displayed);
    if (detailLayers) {
      for (const bend of seams) bend();
      for (const p of skinSurfaces) p.geometry.computeVertexNormals();
    }
    root.updateMatrixWorld(true);
  }
  return { root, parts, pose, jointGroups };
}
