import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createHand } from '../app/hand-model.ts';
import {
  readHand,
  excursion,
  filteredPose,
  preset,
  anatomicalSide,
  mirrorHandCamera,
  stabilizeSide,
} from '../app/hand-motion.ts';
import { initialStudyRoute } from '../app/study-home-state.ts';
test('hand route and all five digit excursion profiles', () => {
  assert.deepEqual(initialStudyRoute('#mao'), { workspace: 'lab', hand: true });
  assert.deepEqual(excursion(0, [0, 90]), [(11.74 * Math.PI) / 2]);
  for (const i of [1, 2, 3, 4]) {
    const [deep, superficial] = excursion(i, [0, 0, 45]);
    assert.ok(deep > 0);
    assert.equal(superficial, 0);
  }
  assert.equal(excursion(1, [90, 0, 0])[0], (15.48 * Math.PI) / 2);
  assert.equal(readHand([]), null);
  assert.equal(readHand(Array(21).fill(new T.Vector3())), null);
  assert.equal(filteredPose(preset(1), undefined, preset(1))[1].angles[0], 0);
});
test('each phalanx follows its camera ray after wrist rotations and reflection', () => {
  const { jointGroups, pose, parts } = createHand();
  const points = [new T.Vector3()];
  for (let d = 0; d < 5; d++) {
    const base = new T.Vector3(2 - d, -4, 0);
    points.push(
      base,
      base.clone().add(new T.Vector3(0.15, -1, 0)),
      base.clone().add(new T.Vector3(0.15, -1, -1)),
      base.clone().add(new T.Vector3(0.15, -0.3, -1.7)),
    );
  }
  for (const mirror of [-1, 1])
    for (const a of [0, 0.8, 2.8]) {
      const input = points.map((p) =>
        p.clone().applyEuler(new T.Euler(a, 0.7 * a, 0.33)),
      );
      const data = readHand(input);
      assert.ok(Math.abs(data[2].angles[1] - 90) < 1e-5);
      pose(data, input, mirror);
      jointGroups.forEach((groups, d) =>
        groups.forEach((g, j) => {
          if (d && j === 0) return;
          const k = (d ? 0 : 1) + d * 4 + j;
          const observed = input[k]
            .clone()
            .sub(input[k + 1])
            .multiply(new T.Vector3(-1, 1, 1))
            .normalize();
          const rendered = new T.Vector3(0, 1, 0).transformDirection(
            g.matrixWorld,
          );
          assert.ok(rendered.distanceTo(observed) < 1e-6);
        }),
      );
    }
  for (const n of [0, 0.5, 1, 0]) {
    pose(preset(n));
    for (const kind of ['deep', 'extensor']) {
      const find = (i) => parts.find((m) => m.userData.id === kind + '_1_' + i);
      for (let j = 1; j <= 3; j++) {
        const a = find(j - 1),
          b = find(j),
          v = a.geometry.attributes.position;
        const end = new T.Vector3()
          .fromBufferAttribute(v, v.count - 10)
          .applyMatrix4(a.matrixWorld);
        const start = new T.Vector3()
          .fromBufferAttribute(b.geometry.attributes.position, 0)
          .applyMatrix4(b.matrixWorld);
        assert.ok(end.distanceTo(start) < 0.0001);
      }
    }
  }
  for (const m of parts) {
    m.material.dispose();
    m.geometry.dispose();
  }
});
test('cortical cues follow the opposite side and distinguish simultaneous movements', async () => {
  const { gestureDelta, motorSide } = await import('../app/hand-motion.ts');
  assert.equal(motorSide(true), 'esquerdo');
  assert.equal(motorSide(false), 'direito');
  const before = preset(0.45),
    after = preset(0.45);
  after[0].angles[0] += 9;
  after[1].angles[2] -= 10;
  after[2].spread += 8;
  after[3].angles[0] += 1;
  after[4].angles[0] -= 9;
  after[4].angles[2] += 10;
  assert.deepEqual(gestureDelta(before, after), [
    'Flexão',
    'Extensão',
    'Desvio lateral',
    '',
    'Movimento misto',
  ]);
  assert.ok(!gestureDelta(before, before).some(Boolean));
});

test('camera handedness is anatomical, not screen side; uncertain predictions do not flip it', () => {
  assert.equal(anatomicalSide('Right'), 1);
  assert.equal(anatomicalSide('Left'), -1);
  assert.equal(anatomicalSide(undefined), 0);
  assert.equal(stabilizeSide(0, 1, 0.9, 2), 0);
  assert.equal(stabilizeSide(0, 1, 0.9, 3), 1);
  assert.equal(stabilizeSide(1, -1, 0.9, 4), 1);
  assert.equal(stabilizeSide(1, -1, 0.63, 5), 1);
  assert.equal(stabilizeSide(1, -1, 0.9, 5), -1);
});

test('anatomical atlas has all 27 named hand bones on both sides', async () => {
  const { handAtlasCatalog } = await import('../app/hand-atlas-data.ts');
  const { readFileSync } = await import('node:fs');
  const { organs } = JSON.parse(
    readFileSync(
      new URL('../public/models/detailed/manifest.json', import.meta.url),
      'utf8',
    ),
  );
  for (const side of [false, true]) {
    const records = handAtlasCatalog(side);
    assert.equal(records.filter((x) => x.layer === 0).length, 27);
    assert.equal(
      records.filter((x) => x.layer === 0 && x.digit === 1).length,
      4,
    );
    for (const item of records)
      assert.ok(
        organs.some((o) => o.organ_id === item.id),
        item.id,
      );
  }
});

test('wrist-relative stabilization rejects translation and sub-mm jitter, not flexion', async () => {
  const { stabilizeWorld } = await import('../app/hand-motion.ts');
  const neutral = [0, 1, 2, 3, 4].flatMap((d) =>
    Array.from({ length: 4 }, (_, j) => ({
      x: 0.032 - d * 0.017,
      y: -0.05 - j * 0.018,
      z: 0,
    })),
  );
  neutral.unshift({ x: 0, y: 0, z: 0 });
  const first = stabilizeWorld(neutral);
  for (const drift of [-0.03, 0, 0.02, 0.05]) {
    const translated = neutral.map((v, i) => ({
      x: v.x + drift,
      y: v.y - drift + (i === 8 ? 0.0004 : 0),
      z: v.z + drift,
    }));
    assert.deepEqual(stabilizeWorld(translated, first), first);
  }
  const bent = neutral.map((p, i) =>
    i === 8 ? { ...p, z: -0.021 } : i === 7 ? { ...p, z: -0.003 } : p,
  );
  let output = first;
  for (let i = 0; i < 4; i++) output = stabilizeWorld(bent, output);
  assert.ok(output[8].z < -0.018);
  assert.ok(readHand(output)[1].angles[2] > 9);
  assert.deepEqual(output[0], { x: 0, y: 0, z: 0 });
});

test('camera follows true palm roll, yaw and dorsal turn without relabeling either hand', async () => {
  const { palmOrientation, presentationX } =
    await import('../app/hand-model.ts');
  const { motorSide } = await import('../app/hand-motion.ts');
  for (const side of [-1, 1]) {
    const neutral = Array.from({ length: 21 }, () => new T.Vector3());
    for (const [i, x] of [
      [5, 0.03],
      [9, 0.01],
      [13, -0.01],
      [17, -0.03],
    ])
      neutral[i].set(x * side, 0.08, 0);
    for (const angles of [
      [0, 0, 0],
      [0.47, 0.76, 0.84],
      [0, Math.PI, 0],
      [0.5, Math.PI / 2, -0.64],
    ]) {
      const expected = new T.Quaternion().setFromEuler(new T.Euler(...angles));
      const raw = neutral.map((p) =>
        p
          .clone()
          .applyQuaternion(expected)
          .multiply(new T.Vector3(1, -1, -1)),
      );
      const got = palmOrientation(raw, side);
      assert.ok(got && got.angleTo(expected) < 1e-6);
      assert.equal(presentationX(0.49, true), -0.49);
      assert.equal(presentationX(0.49, false), 0.49);
      assert.equal(motorSide(side === 1), side === 1 ? 'esquerdo' : 'direito');
    }
    assert.equal(
      palmOrientation(
        neutral.map(() => new T.Vector3()),
        side,
      ),
      null,
    );
  }
});

test('camera movement tracks intentional XY, rejects jitter, and mirror reverses X only', async () => {
  const { followWrist } = await import('../app/hand-motion.ts');
  const { presentationX } = await import('../app/hand-model.ts');
  let s = followWrist({ x: 0.55, y: 0.62 });
  assert.equal(s.x, 0);
  assert.deepEqual(followWrist({ x: 0.554, y: 0.615 }, s), s);
  for (let i = 0; i < 12; i++) s = followWrist({ x: 0.75, y: 0.44 }, s);
  assert.ok(s.x > 0.15 && s.y < -0.13);
  assert.equal(presentationX(s.x, true), -s.x);
  assert.deepEqual(followWrist({ x: NaN, y: NaN }, s), s);
  assert.equal(followWrist({ x: 0.75, y: 0.44 }).x, 0);
});

test('model projection uses the preview wrist and finger order at any aspect ratio', async () => {
  const { alignHandProjection } = await import('../app/hand-motion.ts');
  const { palmOrientation, presentationX } =
    await import('../app/hand-model.ts');
  for (const sign of [-1, 1]) {
    const img = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7, z: 0 }));
    const raw = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
    for (const [k, n] of [
      [5, 3],
      [9, 1],
      [13, -1],
      [17, -3],
    ]) {
      img[k] = { x: 0.5 + sign * n * 0.02, y: 0.49, z: 0 };
      raw[k] = { x: -sign * n * 0.012, y: -0.07, z: 0 }; // deliberately inverted estimate
    }
    const target = alignHandProjection(raw, img, 4 / 3);
    assert.ok(sign * (target[5].x - target[17].x) > 0);
    const palm = new T.Vector3(0, 0, 1).applyQuaternion(
      palmOrientation(target, 1),
    );
    assert.ok(palm.z * sign > 0.9); // Volar/dorsal side changes, label does not.
    assert.ok(presentationX(target[5].x, true) * sign < 0);
  }
});

test('organic skin is a closed outward mesh with valid four-bone weights', async () => {
  const { default: m } = await import('../app/hand-skin-asset.ts');
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const p = new Int16Array(bytes(m.positions).buffer),
    f = new Uint16Array(bytes(m.triangles).buffer);
  const w = bytes(m.weights),
    idx = bytes(m.indices);
  assert.ok(p.length / 3 < 38000);
  const edges = new Map();
  let volume = 0;
  for (let i = 0; i < f.length; i += 3) {
    const a = f[i],
      b = f[i + 1],
      c = f[i + 2];
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = Math.min(u, v) * 65536 + Math.max(u, v);
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const x = a * 3,
      y = b * 3,
      z = c * 3;
    volume +=
      p[x] * (p[y + 1] * p[z + 2] - p[y + 2] * p[z + 1]) +
      p[x + 1] * (p[y + 2] * p[z] - p[y] * p[z + 2]) +
      p[x + 2] * (p[y] * p[z + 1] - p[y + 1] * p[z]);
  }
  assert.ok(volume > 0);
  assert.ok(
    [...edges.values()].every((n) => n === 2),
    'every triangle edge has two incident faces',
  );
  for (let i = 0; i < w.length; i += 4) {
    assert.ok(
      idx[i] < 20 && idx[i + 1] < 20 && idx[i + 2] < 20 && idx[i + 3] < 20,
    );
    assert.ok(Math.abs(w[i] + w[i + 1] + w[i + 2] + w[i + 3] - 255) <= 2);
  }
});

test('the second rendered hand binds its skin to the same neutral pose',async()=>{
 const {createHandRig,createContinuousSkin}=await import('../app/hand-skin.ts');
 const a=createHandRig(),b=createHandRig();
 const values=rig=>rig.skin.skeleton.boneInverses.map(m=>m.toArray());
 assert.deepEqual(values(a),values(b));
 assert.notEqual(a.skin.skeleton.bones[1],b.skin.skeleton.bones[1]);
 const withoutPose=createHand();
 const old=createContinuousSkin(withoutPose.root,withoutPose.jointGroups);
 assert.notDeepEqual(values(a),old.skeleton.boneInverses.map(m=>m.toArray()));
});

test('movimento na câmera frontal acompanha o usuário sem trocar a mão anatômica', async () => {
  const { followWrist } = await import('../app/hand-motion.ts');
  const { presentationX } = await import('../app/hand-model.ts');
  const start = followWrist({ x: 0.5, y: 0.5 });
  for (const facing of ['user', undefined]) {
    const mirror = mirrorHandCamera(facing);
    for (const direction of [-1, 1]) {
      const wrist = followWrist({ x: 0.5 - direction * 0.2, y: 0.5 }, start);
      assert.equal(Math.sign(presentationX(wrist.x, mirror)), direction);
      assert.equal(Math.sign(presentationX(wrist.x, !mirror)), -direction);
      assert.equal(wrist.y, 0);
    }
  }
  assert.equal(mirrorHandCamera('environment'), false);
});
