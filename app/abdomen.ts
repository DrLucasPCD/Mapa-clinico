import * as T from 'three';
type Point = [number, number, number];
export const liverSegments = [
  ['I', 'Caudado · posterior', 0x9b73c5],
  ['II', 'Lateral esquerdo superior', 0x25a4ad],
  ['III', 'Lateral esquerdo inferior', 0x68b486],
  ['IV', 'Medial esquerdo', 0xe9ad57],
  ['V', 'Anterior direito inferior', 0xe2734d],
  ['VI', 'Posterior direito inferior', 0xa85d76],
  ['VII', 'Posterior direito superior', 0x618fcc],
  ['VIII', 'Anterior direito superior', 0xd84e51],
] as const;

// A common parametric volume keeps the cut faces coincident. The territories
// illustrate relationships, not patient-specific boundaries or volumes.
const nx = 32,
  ny = 16,
  nz = 20;
function territory(i: number, j: number, k: number) {
  if (i >= 14 && i < 21 && k < 6 && j >= 4 && j < 13) return 1;
  const upper = j >= 8;
  if (i >= 24) return upper ? 2 : 3;
  if (i >= 17) return 4;
  return k >= 10 ? (upper ? 8 : 5) : upper ? 7 : 6;
}
function liverPoint(i: number, j: number, k: number): Point {
  const x = (2 * i) / nx - 1,
    y = (2 * j) / ny - 1,
    z = (2 * k) / nz - 1;
  const rounded = (a: number, b: number) =>
    Math.sqrt(1 - 0.42 * (a * a + b * b) + 0.26 * a * a * b * b);
  const u = x * rounded(y, z);
  const arch = 1 - 0.42 * u;
  const notch = Math.exp(-((u - 0.44) ** 2) * 165);
  const hilum = Math.exp(-5 * (u * u + z * z));
  return [
    -43 + 106 * u - 9 * z * (1 - x * x),
    1184 +
      53 * y * rounded(x, z) * arch +
      8 * u +
      14 * hilum * Math.max(0, -y) +
      6 * notch * Math.max(0, -y),
    24 +
      60 * z * rounded(y, x) * (1 - 0.3 * u) -
      8 * notch * Math.max(0, z) -
      6 * u,
  ];
}
export function hepaticVolumes() {
  const shells = Array.from({ length: 9 }, () => ({
    points: [] as number[],
    indices: [] as number[],
    map: new Map<number, number>(),
  }));
  function face(s: number, a: Point, b: Point, c: Point, d: Point) {
    const { points, indices, map } = shells[s];
    const [u, v, w, t] = [a, b, c, d].map(([x, y, z]) => {
      const key = x + 33 * (y + 17 * z);
      let idx = map.get(key);
      if (idx === undefined) {
        idx = points.length / 3;
        map.set(key, idx);
        points.push(...liverPoint(x, y, z));
      }
      return idx;
    });
    indices.push(u, v, w, u, w, t);
  }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        const s = territory(i, j, k);
        for (let axis = 0; axis < 3; axis++)
          for (const sign of [-1, 1]) {
            const next: Point = [i, j, k];
            next[axis] += sign;
            const outer = next[axis] < 0 || next[axis] >= [nx, ny, nz][axis];
            if (!outer && territory(...next) === s) continue;
            const a: Point = [i, j, k];
            if (sign === 1) a[axis]++;
            const b: Point = [...a],
              c: Point = [...a],
              d: Point = [...a];
            const p = (axis + (sign === 1 ? 1 : 2)) % 3,
              q = (axis + (sign === 1 ? 2 : 1)) % 3;
            b[p]++;
            c[p]++;
            c[q]++;
            d[q]++;
            face(s, a, b, c, d);
            if (outer) face(0, a, b, c, d);
          }
      }
  return shells.map(({ points, indices }) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.setIndex(indices);
    return g;
  });
}
export const portalEnds: Point[] = [
  [17, 9, 3],
  [28, 12, 10],
  [28, 4, 11],
  [21, 9, 13],
  [11, 4, 15],
  [7, 4, 5],
  [7, 12, 5],
  [11, 12, 15],
].map(([i, j, k]) => liverPoint(i, j, k));

// Sections along a curved centreline; each station gives position and two radii.
export function foregut(kind: 'stomach' | 'pancreas') {
  const stomach = kind === 'stomach';
  const sections = stomach
    ? [
        [46, 1180, 22, 0, 0],
        [56, 1200, 27, 22, 25],
        [76, 1208, 27, 25, 28],
        [90, 1188, 30, 26, 29],
        [86, 1157, 34, 26, 30],
        [72, 1131, 37, 26, 30],
        [52, 1116, 34, 19, 21],
        [33, 1114, 22, 12, 12],
        [29, 1114, 20, 0, 0],
      ]
    : [
        [-8, 1084, 6, 0, 0],
        [-12, 1093, 5, 12, 12],
        [-10, 1111, 1, 18, 16],
        [7, 1114, 0, 13, 11],
        [28, 1117, -4, 15, 12],
        [53, 1120, -6, 14, 13],
        [81, 1126, -11, 11, 9],
        [104, 1136, -17, 0, 0],
      ];
  const center = new T.CatmullRomCurve3(
    sections.map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  const g = new T.SphereGeometry(1, 48, 88),
    pos = g.attributes.position;
  for (let i = 0; i <= 88; i++) {
    const t = i / 88,
      f = t * (sections.length - 1),
      n = Math.min(Math.floor(f), sections.length - 2);
    const radius = (k: number) =>
      T.MathUtils.lerp(sections[n][k], sections[n + 1][k], f - n);
    const p = center.getPoint(t),
      axis = center.getTangent(t);
    const u = new T.Vector3(0, 0, 1).cross(axis).normalize(),
      v = axis.clone().cross(u);
    for (let j = 0; j <= 48; j++) {
      const a = (j * Math.PI) / 24;
      const lobe = stomach
        ? 1 + 0.016 * Math.sin(42 * t + 2 * Math.sin(a))
        : 1 +
          0.086 * Math.sin(73 * t + 2 * Math.cos(4 * a)) +
          0.046 * Math.cos(a * 9 + 31 * t);
      const pt = p
        .clone()
        .addScaledVector(u, radius(3) * Math.cos(a) * lobe)
        .addScaledVector(v, radius(4) * Math.sin(a) * lobe);
      pos.setXYZ(i * 49 + j, pt.x, pt.y, pt.z);
    }
  }
  return g;
}
export function peritonealFold(
  kind: 'greater' | 'gastrocolic' | 'lesser' | 'mesentery' | 'falciform',
) {
  const g = new T.PlaneGeometry(1, 1, 84, 52);
  for (let j = 0; j <= 52; j++)
    for (let i = 0; i <= 84; i++) {
      const t = i / 84,
        u = t * 2 - 1,
        v = j / 52;
      const folds =
        3 * Math.sin(u * 23 + v * 3) +
        1.8 * Math.sin(43 * u - 2 * v) +
        0.8 * Math.cos(72 * u + 16 * v);
      let point: Point;
      if (kind === 'greater') {
        const width = 1 - 0.18 * v * v;
        point = [
          (u * 99 + 5) * width,
          1113 + 16 * u * u - v * (143 - 31 * u * u + folds * 2),
          113 + folds + 5 * Math.sin(v * 4) - 20 * u * u,
        ];
      } else if (kind === 'gastrocolic') {
        point = [
          (46 + 60 * t) * (1 - v) + (4 + 95 * t) * v,
          (1106 + 54 * t * t) * (1 - v) + (1113 + 16 * t * t) * v,
          44 * (1 - v) + (113 - 20 * t * t) * v + folds * 0.65,
        ];
      } else if (kind === 'lesser') {
        point = [
          -22 + 63 * t + 13 * v,
          1176 + 11 * t - v * (49 - 27 * t),
          41 - 17 * t + folds * 0.24,
        ];
      } else if (kind === 'falciform') {
        point = [
          -1 + 10 * v + 9 * t,
          1246 - 88 * v,
          12 + 64 * t + folds * 0.28,
        ];
      } else {
        const a = 4.9 * t - 0.43;
        point = [
          (1 - v) * (18 - 93 * t) + v * (66 * Math.cos(a) - 8),
          (1 - v) * (1081 - 100 * t) + v * (1025 + 62 * Math.sin(a)),
          12 + v * (34 + folds * 2),
        ];
      }
      g.attributes.position.setXYZ(j * 85 + i, ...point);
    }
  return g;
}
