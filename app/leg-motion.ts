export type Joint = 'hip' | 'knee' | 'ankle';
export type Pose = Record<Joint, number>;
export type Point = { x: number; y: number; z: number; visibility?: number };
export const joints: Joint[] = ['hip', 'knee', 'ankle'];
export const captions = { hip: 'Quadril', knee: 'Joelho', ankle: 'Tornozelo' };
export const limits = { hip: [-20, 115], knee: [0, 135], ankle: [-40, 30] };
export const neutral = { hip: 0, knee: 0, ankle: 0 };
export const clamp = (key: Joint, n: number) =>
  Math.max(limits[key][0], Math.min(limits[key][1], n));
// Input is never horizontally flipped, regardless of CSS preview. MediaPipe
// labels anatomical left (odd indices) and right.
export const indices = (right: boolean) =>
  [11, 23, 25, 27, 29, 31].map((i) => i + Number(right));
const sub = (a: Point, b: Point) => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});
const len = (a: Point) => Math.hypot(a.x, a.y, a.z);
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Point, b: Point) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
// Project into an approximate sagittal plane using the pelvis transverse axis.
// Neutral foot assumed perpendicular to shank. Not calibrated goniometry.
export function estimate(
  world: Point[],
  image: Point[],
  right: boolean,
): Pose | null {
  const ids = indices(right);
  if (
    ![...ids, 23, 24].every((i) => {
      const p = image[i],
        v = world[i];
      return (
        p &&
        v &&
        p.x >= 0 &&
        p.x <= 1 &&
        p.y >= 0 &&
        p.y <= 1 &&
        (p.visibility ?? 0) >= 0.6 &&
        [v.x, v.y, v.z].every(Number.isFinite)
      );
    })
  )
    return null;
  const [shoulder, hip, knee, ankle, heel, toe] = ids.map((i) => world[i]);
  const axis = sub(world[23], world[24]),
    width = len(axis);
  if (width < 0.08) return null;
  const unit = { x: axis.x / width, y: axis.y / width, z: axis.z / width };
  const [body, thigh, shin, foot] = [
    sub(hip, shoulder),
    sub(knee, hip),
    sub(ankle, knee),
    sub(toe, heel),
  ].map((v) => cross(unit, v));
  if ([body, thigh, shin, foot].some((v) => len(v) < 0.08)) return null;
  const turn = (a: Point, b: Point) =>
    (Math.atan2(-dot(unit, cross(a, b)), dot(a, b)) * 180) / Math.PI;
  const values = {
    hip: turn(body, thigh),
    knee: turn(shin, thigh),
    ankle: turn(shin, foot) - 90,
  };
  if (
    joints.some(
      (k) => values[k] < limits[k][0] - 25 || values[k] > limits[k][1] + 25,
    )
  )
    return null;
  return {
    hip: clamp('hip', values.hip),
    knee: clamp('knee', values.knee),
    ankle: clamp('ankle', values.ankle),
  };
}
