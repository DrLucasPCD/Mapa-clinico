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
