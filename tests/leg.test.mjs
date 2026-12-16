import test from 'node:test';
import assert from 'node:assert/strict';
import { estimate, indices } from '../app/leg-motion.ts';
import { initialStudyRoute } from '../app/study-home-state.ts';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const image = Array.from({ length: 33 }, () => ({
  x: 0.5,
  y: 0.5,
  z: 0,
  visibility: 0.95,
}));
const world = image.slice();
for (const right of [true, false]) {
  const x = right ? -0.1 : 0.1;
  const coords = right
    ? [
        [0, 0],
        [0.5, 0],
        [0.5, -0.4],
        [0.95, -0.4],
        [1, -0.4],
        [1, -0.6],
      ]
    : [
        [0, 0],
        [0.5, 0],
        [0.9, 0],
        [1.3, 0],
        [1.35, 0],
        [1.35, -0.2],
      ];
  indices(right).forEach(
    (i, k) => (world[i] = { x, y: coords[k][0], z: coords[k][1] }),
  );
}
test('direct leg route and pinned camera asset', () => {
  assert.deepEqual(initialStudyRoute('#perna'), {
    workspace: 'lab',
    leg: true,
  });
  assert.equal(
    createHash('sha256')
      .update(readFileSync('public/tracking/pose_lite.task'))
      .digest('hex'),
    '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  );
});
test('right thigh raised with knee bent, other leg neutral; camera coordinates independent of CSS', () => {
  assert.deepEqual(indices(true), [12, 24, 26, 28, 30, 32]);
  const p = estimate(world, image, true);
  assert.equal(p.hip, 90);
  assert.equal(p.knee, 90);
  assert.equal(p.ankle, 0);
  const l = estimate(world, image, false);
  assert.equal(Math.abs(l.hip) + l.knee + Math.abs(l.ankle), 0);
  const sideView = world.map(({ x, y, z }) => ({ x: z, y, z: -x }));
  assert.equal(estimate(sideView, image, true).knee, 90);
});
test('insufficient confidence, out of view, invalid geometry and missing frames are not poses', () => {
  for (const patch of [{ visibility: 0.2 }, { x: 1.1 }, { y: -0.1 }]) {
    const img = image.slice();
    img[28] = { ...image[28], ...patch };
    assert.equal(estimate(world, img, true), null);
    assert.ok(estimate(world, img, false));
  }
  assert.equal(estimate([], [], true), null);
  assert.equal(estimate(image, image, true), null);
});
