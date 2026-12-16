import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function moduleUrl(name) {
  let source = await readFile('app/' + name + '.ts', 'utf8');
  source = source.replaceAll(
    /from ['"]three['"]/g,
    "from '" + import.meta.resolve('three') + "'",
  );
  for (const mod of [
    'heart-model',
    'hand-model',
    'abdomen',
    'anatomy-surface',
    'flow-cell',
    'disease-model',
  ]) {
    if (source.includes('./' + mod + "'") || source.includes('./' + mod + '"'))
      source = source.replace('./' + mod, await moduleUrl(mod));
  }
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  return 'data:text/javascript;base64,' + Buffer.from(js).toString('base64');
}
const { scenarios, patterns, parseSaved } = await import(
  await moduleUrl('disease-model')
);
const { diseaseGeometry } = await import(await moduleUrl('disease-geometry'));
const { renalRisk } = await import(await moduleUrl('renal-risk'));
test('all targets and neighbours exist on the indicated atlas', async () => {
  for (const s of scenarios) {
    const { organs } = JSON.parse(
      await readFile(
        'public/models/detailed/manifest' +
          (s.female ? '_female' : '') +
          '.json',
      ),
    );
    for (const id of [s.target, ...s.context])
      assert.ok(
        organs.some((o) => o.organ_id === id),
        id,
      );
  }
  assert.deepEqual(parseSaved('bad'), []);
  assert.deepEqual(parseSaved('[null,{}]'), []);
});
test('all geometric patterns are reversible and dispose their volume', () => {
  const m = new T.Mesh(new T.SphereGeometry(1), new T.MeshStandardMaterial());
  const base = m.geometry.attributes.position.array.slice();
  const rig = diseaseGeometry(m, false);
  for (const kind of Object.keys(patterns)) {
    rig.update({ target: 'example', kind, amount: 80 });
    if (['atrophy', 'enlarge', 'swelling'].includes(kind))
      assert.notDeepEqual(m.geometry.attributes.position.array, base);
    if (['mass', 'cyst', 'bleed'].includes(kind))
      assert.ok(m.children[0].visible);
    rig.update({ target: 'example', kind, amount: 0 });
    assert.deepEqual(m.geometry.attributes.position.array, base);
    assert.ok(!m.children[0].visible);
  }
  rig.dispose();
  assert.equal(m.children.length, 0);
});
test('renal example, staging boundaries and exclusions', () => {
  const p = { age: 62, sex: 'M', egfr: 35, acr: 180, eligible: true };
  const r = renalRisk(p);
  assert.equal(r.category, 'G3b · A2');
  assert.ok(Math.abs(r.two - 0.02597276616) < 1e-8);
  assert.ok(Math.abs(r.five - 0.0968811451) < 1e-8);
  for (const invalid of [
    { eligible: false },
    { age: 17 },
    { egfr: 60 },
    { egfr: 0 },
    { acr: 0 },
    { acr: NaN },
  ])
    assert.equal(renalRisk({ ...p, ...invalid }).two, undefined);
  for (const [egfr, acr, g] of [
    [45, 29, 'G3a · A1'],
    [30, 30, 'G3b · A2'],
    [15, 300, 'G4 · A2'],
    [14, 301, 'G5 · A3'],
  ])
    assert.equal(renalRisk({ ...p, egfr, acr }).category, g);
});

const { clinicalBody } = await import(await moduleUrl('clinical-body'));
const { clinicalFocus } = await import(await moduleUrl('clinical-focus'));
const { bloodEstimate } = await import(await moduleUrl('blood-estimate'));
const { wall, dissection, fields } = await import(
  await moduleUrl('dissection')
);
test('clinical targets match original geometry and chronology', () => {
  for (const female of [false, true]) {
    const group = clinicalBody(female);
    const ids = new Set(group.children.map((m) => m.userData.sourceId));
    assert.ok(group.children.length > 300);
    for (const item of [
      ...scenarios,
      ...['2604', '87566', '164685', 'biliary'].map((id) => clinicalFocus(id)),
    ]) {
      if (!!item.female === female)
        assert.ok(ids.has(item.target), item.target);
    }
    for (const m of group.children) {
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      m.geometry.dispose();
      m.material.dispose();
    }
  }
  assert.ok(clinicalFocus('2604', 1).amount > clinicalFocus('2604', 0).amount);
  assert.equal(clinicalFocus('87566').secondary, 'middle_temporal_gyrus_l');
  assert.equal(clinicalFocus('unknown'), undefined);
});
test('surface ray opens one layer and virtual bleeding responds to pressure, undo and reset', () => {
  const scene = new T.Group(),
    layers = wall('abdomen');
  scene.add(...layers);
  scene.updateMatrixWorld(true);
  const events = {};
  const canvas = {
    addEventListener(k, fn) {
      events[k] = fn;
    },
    removeEventListener(k) {
      delete events[k];
    },
    setPointerCapture() {},
    getBoundingClientRect() {
      return { width: 500, height: 500, left: 0, top: 0 };
    },
  };
  const camera = new T.PerspectiveCamera(34, 1, 0.01, 10);
  camera.position.fromArray(fields.abdomen.center);
  camera.position.z += 0.64;
  camera.updateMatrixWorld(true);
  const cfg = {
    width: 10,
    field: 'abdomen',
    tool: 'cut',
    restart: 0,
    undo: 0,
    onStatus: (t) => (cfg.note = t),
  };
  const op = dissection(canvas, camera, scene, layers, () => cfg);
  const count = layers[0].geometry.index.count,
    next = layers[1].geometry.index.count;
  const touch = { clientX: 250, clientY: 250, button: 0, pointerId: 1 };
  events.pointerdown(touch);
  events.pointermove({ ...touch, clientX: 266 });
  events.pointerup(touch);
  op.tick(performance.now() + 500);
  assert.ok(layers[0].geometry.index.count < count);
  assert.equal(layers[1].geometry.index.count, next);
  assert.equal(scene.children.length, layers.length + 1);
  cfg.tool = 'pressure';
  events.pointerdown(touch);
  assert.match(cfg.note, /interrompido/);
  cfg.undo++;
  op.tick(performance.now());
  assert.equal(layers[0].geometry.index.count, count);
  assert.equal(scene.children.length, layers.length);
  cfg.tool = 'lift';
  events.pointerdown(touch);
  assert.equal(layers[0].userData.lifted, true);
  cfg.restart++;
  op.tick(performance.now());
  assert.equal(layers[0].userData.lifted, false);
  op.dispose();
  assert.equal(Object.keys(events).length, 0);
});
test('fluid balance excludes irrigation and rejects missing or inconsistent values', () => {
  const data = {
    age: 42,
    kg: 70,
    cm: 170,
    suction: 230,
    irrigation: 150,
    wet: 90,
    dry: 40,
    minutes: 30,
    remaining: 15,
  };
  const example = bloodEstimate(false, data);
  assert.equal(example.loss, 130);
  assert.equal(example.projected, 195);
  assert.ok(Math.abs(example.volume - 4660) < 5);
  assert.ok(bloodEstimate(true, data).volume < example.volume);
  for (const bad of [
    { age: 12 },
    { dry: 100 },
    { irrigation: 350 },
    { minutes: 0 },
    { cm: NaN },
  ])
    assert.equal(bloodEstimate(false, { ...data, ...bad }), undefined);
});

test('operative detail layers have named native meshes in both variants', async () => {
  const { detailLabels, inDetail } = await import(
    await moduleUrl('dissection')
  );
  for (const female of [false, true]) {
    const model = clinicalBody(female);
    for (const field of Object.keys(detailLabels)) {
      const ids = model.children
        .filter((m) =>
          inDetail(field, m.userData.sourceId, m.userData.anatomySystem),
        )
        .map((m) => m.userData.sourceId);
      for (const id of detailLabels[field]) assert.ok(ids.includes(id), id);
      assert.ok(
        (field === 'peritoneum' || !ids.includes('liver')) &&
          !ids.includes('superior_lobe_of_right_lung'),
      );
    }
    for (const m of model.children) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
});
test('VitalDB summary is aggregate and does not alter the individual balance', async () => {
  const { groups } = JSON.parse(
    await readFile('app/blood-evidence.json', 'utf8'),
  );
  assert.equal(groups.length, 5);
  assert.equal(
    groups.reduce((n, g) => n + g.n, 0),
    299,
  );
  for (const g of groups) {
    assert.ok(g.patients <= g.n && g.patients >= 20);
    assert.equal(g.n + g.missing, g.eligible);
    assert.ok(
      g.quartiles[0] <= g.quartiles[1] && g.quartiles[1] <= g.quartiles[2],
    );
    assert.equal(g.mae.length, 3);
    assert.ok(g.mae.every((n) => Number.isFinite(n) && n >= 0));
    assert.ok(g.mae[2] >= Math.min(g.mae[0], g.mae[1]));
    if (g.id === 'polyp') assert.deepEqual(g.mae, [36.8, 33.2, 36.4]);
    assert.ok(!('subjectid' in g));
  }
});

test('hepatic segments are closed shells with matching cut faces and preserve total volume', async () => {
  const { hepaticVolumes, portalEnds } = await import(
    await moduleUrl('abdomen')
  );
  const [whole, ...segments] = hepaticVolumes();
  assert.equal(segments.length, 8);
  function volume(g) {
    const p = g.attributes.position,
      idx = g.index.array,
      edges = new Map();
    let total = 0;
    for (let j = 0; j < idx.length; j += 3) {
      const a = idx[j],
        b = idx[j + 1],
        c = idx[j + 2];
      const point = (n) => new T.Vector3().fromBufferAttribute(p, n);
      total += point(a).dot(point(b).cross(point(c))) / 6;
      for (const [from, to] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        const edge = Math.min(from, to) + '/' + Math.max(from, to);
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
    }
    assert.ok([...edges.values()].every((v) => v === 2));
    assert.ok(total > 0);
    return total;
  }
  const sum = segments.map(volume).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - volume(whole)) < 1e-4);
  segments.forEach((g, i) => {
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
    const ray = new T.Raycaster(
      new T.Vector3(...portalEnds[i]),
      new T.Vector3(0.53, 0.57, 0.7).normalize(),
    );
    assert.equal(
      ray.intersectObject(new T.Mesh(g, mat)).length % 2,
      1,
      'portal branch ' + (i + 1),
    );
    mat.dispose();
    g.dispose();
  });
  whole.dispose();
});
