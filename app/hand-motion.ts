export type Point = { x: number; y: number; z: number };
export type Digit = { angles: number[]; spread: number };
export type Pose = Digit[];
export const names = ['Polegar', 'Indicador', 'Médio', 'Anelar', 'Mínimo'];
export const joints = (i: number) =>
  i === 0 ? ['MCF', 'IF'] : ['MCF', 'IFP', 'IFD'];
export const limits = (i: number) => (i === 0 ? [65, 85] : [95, 110, 85]);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
export function preset(flex: number): Pose {
  return names.map((_, i) => ({
    spread: i === 0 ? 39 - 27 * flex : [0, 8, 1, -6, -14][i] * (1 - flex),
    angles: (i === 0 ? [42, 59] : [71 + i * 2, 89, 55 + i * 2]).map(
      (a) => a * flex,
    ),
  }));
}
// Mean single-joint moment arms in mm. Table 1, PMC3124620.
// Thumb FPL excludes CMC motion. No superficial flexor across the DIP.
const arms = [
  [[16.63, 11.74]],
  [
    [15.48, 10.71, 7.71],
    [16.78, 9.07, 0],
  ],
  [
    [13.06, 11.81, 7.77],
    [13.28, 8.69, 0],
  ],
  [
    [15.13, 9.49, 7],
    [16.52, 8.48, 0],
  ],
  [
    [12.91, 8.61, 8.69],
    [12.45, 6.77, 0],
  ],
];
export function excursion(i: number, a: number[]) {
  return arms[i].map((row) =>
    row.reduce((s, r, j) => s + r * ((a[j] * Math.PI) / 180), 0),
  );
}
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Point, b: Point) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
function unit(v: Point) {
  const l = Math.hypot(v.x, v.y, v.z);
  if (l < 1e-6) throw Error('degenerate');
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
const deg = 180 / Math.PI;
// Palm-local frame removes camera roll and changes in hand size.
// Measure MCP out of the palm plane so finger abduction alone does not mimic flexion.
export function readHand(p: Point[]): Pose | null {
  if (
    p.length !== 21 ||
    p.some((v) => !v || ![v.x, v.y, v.z].every(Number.isFinite))
  )
    return null;
  const dir = (a: number, b: number) =>
    unit({ x: p[b].x - p[a].x, y: p[b].y - p[a].y, z: p[b].z - p[a].z });
  try {
    const up = dir(0, 9),
      normal = unit(cross(dir(17, 5), up)),
      radial = cross(up, normal);
    return names.map((_, i) => {
      const start = 1 + 4 * i;
      const rays = [
        dir(start, start + 1),
        dir(start + 1, start + 2),
        dir(start + 2, start + 3),
      ];
      const spread = deg * Math.atan2(dot(rays[0], radial), dot(rays[0], up));
      const between = (j: number) =>
        deg * Math.acos(clamp(dot(rays[j], rays[j + 1]), -1, 1));
      const a = [between(0), between(1)];
      if (i)
        a.unshift(deg * Math.asin(clamp(Math.abs(dot(normal, rays[0])), 0, 1)));
      return {
        spread: i ? clamp(spread, -28, 28) : clamp(spread, 0, 68),
        angles: a.map((v, k) => clamp(v, 0, limits(i)[k])),
      };
    });
  } catch {
    return null;
  }
}
export function filteredPose(raw: Pose, previous?: Pose, zero?: Pose): Pose {
  return raw.map(({ angles, spread }, i) => {
    const mix = (v: number, last?: number) =>
      last === undefined ? v : last + 0.42 * (v - last);
    return {
      spread: mix(spread, previous?.[i].spread),
      angles: angles.map((a, j) =>
        mix(
          Math.max(0, a - (zero?.[i].angles[j] ?? 0)),
          previous?.[i].angles[j],
        ),
      ),
    };
  });
}

// Kinematic cues only. These thresholds suppress small camera fluctuations.
export function gestureDelta(previous: Pose, current: Pose, threshold = 5) {
  return current.map(({ angles, spread }, i) => {
    const delta = angles.map((a, k) => a - previous[i].angles[k]);
    const largest = delta.reduce(
      (a, b) => (Math.abs(b) > Math.abs(a) ? b : a),
      0,
    );
    if (Math.abs(largest) >= threshold) {
      if (
        delta.some((x) => x >= threshold) &&
        delta.some((x) => x <= -threshold)
      )
        return 'Movimento misto';
      return largest > 0 ? 'Flexão' : 'Extensão';
    }
    if (Math.abs(spread - previous[i].spread) >= threshold)
      return 'Desvio lateral';
    return '';
  });
}
export function motorSide(right: boolean) {
  return right ? 'esquerdo' : 'direito';
}

/** HandLandmarker reads the raw, unmirrored frame. The UI never relabels by screen side. */
export function anatomicalSide(category?: string): 1 | -1 | 0 {
  return category === 'Right' ? 1 : category === 'Left' ? -1 : 0;
}
export function stabilizeSide(
  current: number,
  candidate: number,
  score: number,
  consecutive: number,
) {
  if (!candidate || score < 0.65) return current;
  return current === candidate || consecutive >= (current ? 5 : 3)
    ? candidate
    : current;
}

/** Stabilize a wrist-relative skeleton; coherent translation is removed while
 * flexion/rotation exceeding the sub-mm dead band gets a faster response. */
export function stabilizeWorld(raw: Point[], prior?: Point[]): Point[] {
  const wrist = raw[0];
  return raw.map((p, i) => {
    const x = p.x - wrist.x,
      y = p.y - wrist.y,
      z = p.z - wrist.z,
      q = prior?.[i];
    if (!q) return { x, y, z };
    const dist = Math.hypot(x - q.x, y - q.y, z - q.z);
    if (dist < 0.0011) return q;
    const alpha = Math.min(0.78, 0.28 + dist * 18);
    return {
      x: q.x + alpha * (x - q.x),
      y: q.y + alpha * (y - q.y),
      z: q.z + alpha * (z - q.z),
    };
  });
}
