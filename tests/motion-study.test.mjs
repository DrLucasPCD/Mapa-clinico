import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessons, effort } from '../app/movement-guide.ts';
import { arteries, coronaryCase, obstruction } from '../app/coronary-study.ts';
import { initialStudyRoute } from '../app/study-home-state.ts';
test('Acesso direto aos dois laboratórios', () => {
  assert.deepEqual(initialStudyRoute('#perna?modo=guiado'), {
    workspace: 'lab',
    leg: true,
    guidedMotion: true,
  });
  assert.deepEqual(initialStudyRoute('#ecg-holter?exercicio=coronarias'), {
    workspace: 'lab',
    ecgExercise: 'coronarias',
  });
});
test('Todas as estruturas possuem modelo e os gráficos respeitam os limites', () => {
  const { organs } = JSON.parse(
    readFileSync(
      new URL('../public/models/detailed/manifest.json', import.meta.url),
      'utf8',
    ),
  );
  const catalog = new Set(organs.map((o) => o.organ_id));
  for (const vessel of Object.values(arteries))
    assert.ok(catalog.has(vessel.id), vessel.id);
  for (const [scene, l] of Object.entries(lessons)) {
    const parts = [l.fixed, l.moving, l.muscles].join(' ').split(' ');
    assert.equal(parts.length, l.labels.length);
    for (const id of parts) assert.ok(catalog.has(id), id);
    for (const i of l.muscles.split(' ').keys()) {
      for (let k = 0; k <= 100; k++) {
        const value = effort(scene, i, k / 100);
        assert.ok(value >= 0 && value <= 1);
      }
      assert.equal(effort(scene, i, 0), effort(scene, i, 1));
    }
  }
});
test('Oclusão, dominância e coerência das derivações frontais', () => {
  for (const a of Object.keys(arteries))
    for (const left of [true, false])
      for (const level of obstruction.keys()) {
        const { st } = coronaryCase(a, level, left);
        assert.ok(Math.abs(st.III + st.I - st.II) < 1e-9);
        assert.ok(Math.abs(st.aVR + st.aVL + st.aVF) < 1e-9);
      }
  assert.ok(
    coronaryCase('CD', 0, false).st.V4R > coronaryCase('CD', 2, false).st.V4R,
  );
  assert.ok(
    coronaryCase('Cx', 0, true).st.aVF > coronaryCase('Cx', 0, false).st.aVF,
  );
  assert.ok(
    coronaryCase('DA', 0, false).st.V3 > 0 &&
      coronaryCase('DA', 0, false).st.III < 0,
  );
});
