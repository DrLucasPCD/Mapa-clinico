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
  for (const mod of ['heart-model', 'anatomy-surface', 'flow-cell']) {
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
const { styleSurface, surfaceControls, tissueKind, longAxis, inComparison } =
  await import(await moduleUrl('anatomy-surface'));
const { makeCardiacSection } = await import(await moduleUrl('cardiac-section'));
const { heartCycle } = await import(await moduleUrl('heart-cycle'));
const { labOrganLayer } = await import(await moduleUrl('lab3d-data'));

test('comparison filters and brain layers use the anatomy manifest', async () => {
  const manifest = JSON.parse(
    await readFile('public/models/detailed/manifest.json', 'utf8'),
  );
  const structures = manifest.organs.map((o) => [
    o.organ_id,
    labOrganLayer(o, 'brain'),
  ]);
  const byId = new Map(structures);
  assert.equal(byId.get('basilar_artery'), 'cerebralArteries');
  assert.equal(
    byId.get('middle_cerebral_artery_m1_segment_r'),
    'cerebralArteries',
  );
  assert.equal(byId.get('superior_sagittal_sinus'), 'duralSinuses');
  assert.equal(byId.get('coronary_sinus'), undefined);
  assert.equal(inComparison('deep', 'nervous', 'parietal'), false);
  assert.equal(inComparison('deep', 'nervous', 'deep'), true);
  assert.equal(inComparison('vessels', 'cardiovascular'), true);
  assert.equal(inComparison('skeleton', 'muscular'), false);
  assert.equal(inComparison('organs', 'digestive'), true);
});

test('tissue rendering keeps the original vertices and the long axis follows the muscle', () => {
  const geo = new T.BoxGeometry(0.01, 0.12, 0.012);
  geo.rotateZ(Math.PI / 4);
  const copy = geo.attributes.position.array.slice();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial());
  mesh.userData = { sourceId: 'biceps', anatomySystem: 'muscular' };
  const axis = longAxis(geo);
  assert.ok(Math.abs(axis.dot(new T.Vector3(-1, 1, 0).normalize())) > 0.99);
  assert.equal(tissueKind('muscular', 'patellar_tendon'), 'tendon');
  assert.equal(
    tissueKind('nervous', 'precentral_gyrus_l', [
      'Central nervous system',
      'Brain',
    ]),
    'cortex',
  );
  const controls = surfaceControls();
  styleSurface(mesh, mesh.material, controls);
  const shader = { ...T.ShaderLib.standard, uniforms: {} };
  mesh.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /restMM =/);
  assert.match(shader.fragmentShader, /float wave =/);
  assert.equal(shader.uniforms.splitX, controls.split);
  assert.deepEqual(geo.attributes.position.array, copy);
});

test('cardiac section stays synchronized with valve motion, conduction and optional systolic jet', () => {
  const { group, solid, update } = makeCardiacSection();
  const jet = group.children.filter(
    (m) => m.name === 'Jato de regurgitação mitral',
  );
  assert.ok(jet.length > 0);
  const valve = solid.find((m) => m.name === 'Valva mitral');
  const atrium = solid.find((m) => m.name === 'Átrio direito');
  const chamber = solid.find((m) => m.name === 'Ventrículo esquerdo');
  assert.ok(solid.some((m) => m.name === 'Cordas tendíneas'));
  const activation = { index: 5, progress: 0.45, ventricularOnly: true };
  const eject = heartCycle(0.2);
  update(eject, activation, true);
  assert.equal(valve.morphTargetInfluences[2], 0);
  assert.equal(chamber.morphTargetInfluences[0], eject.ventricular);
  assert.ok(jet.every((m) => !m.visible));
  update(eject, activation, true, true);
  assert.ok(jet.every((m) => m.visible && m.geometry.drawRange.count > 0));
  assert.ok(valve.morphTargetInfluences[2] > 0);
  const fill = heartCycle(0.57);
  update(fill, null, false, true);
  assert.ok(jet.every((m) => !m.visible));
  assert.equal(valve.morphTargetInfluences[2], fill.valves.mitral);
  assert.equal(atrium.morphTargetInfluences[1], fill.atrial);
  assert.ok(
    solid
      .filter((m) => m.name === 'Condução elétrica')
      .every((m) => !m.visible),
  );
  for (const mesh of solid) {
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    for (const attr of mesh.geometry.morphAttributes.position)
      assert.ok(attr.array.every(Number.isFinite));
  }
});
