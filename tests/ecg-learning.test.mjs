import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const dataUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const transpile = async file => ts.transpileModule(await readFile(file,'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const modelUrl = dataUrl(await transpile('app/ecg-model.ts'));
const model = await import(modelUrl);
const { ecgExercises, examGuides, exerciseSignal, findEcgExercise } = await import(
  dataUrl((await transpile('app/ecg-learning.ts')).replace('./ecg-model', modelUrl))
);

test('exercises have unique review links, valid answers and chronological Holter diaries', () => {
  assert.equal(new Set(ecgExercises.map(item => item.id)).size, ecgExercises.length);
  for (const exam of ['ecg', 'holter']) {
    assert.ok(ecgExercises.filter(item => item.exam === exam).length >= 4);
    assert.equal(examGuides[exam].length, 4);
  }
  for (const item of ecgExercises) {
    assert.equal(findEcgExercise(item.id), item);
    assert.equal(new Set(item.options).size, 3);
    assert.ok(item.options[item.correct]);
    if (item.exam === 'holter') {
      const times = item.events.map(event => event.time);
      assert.deepEqual(times, [...new Set(times)].sort());
      assert.equal(item.events[item.selectedEvent].pattern, item.pattern);
    } else assert.equal(item.events, undefined);
  }
  assert.equal(findEcgExercise('unknown'), undefined);
});

test('ECG time calibration matches the frequency example and all 12 leads yield finite samples', () => {
  const values = exerciseSignal('sinus', 'II');
  assert.equal(values.length, 1501);
  const peaks = values.flatMap((sample, i) =>
    i > 0 && i < values.length - 1 && sample > 1 && sample > values[i-1] && sample > values[i+1] ? [i] : []);
  assert.ok(peaks.length > 4);
  assert.ok(peaks.slice(1).every((value, index) => value - peaks[index] === 200));
  for (const lead of [...model.frontalLeads, ...model.chestLeads])
    assert.ok(exerciseSignal('inferior', lead).every(Number.isFinite));
});

test('Holter noise is deterministic and confined to one selected trace and time interval', () => {
  const clean = exerciseSignal('sinus', 'II');
  const artifact = exerciseSignal('sinus', 'II', true);
  assert.deepEqual(artifact, exerciseSignal('sinus', 'II', true));
  assert.deepEqual(clean.slice(0, 338), artifact.slice(0, 338));
  assert.deepEqual(clean.slice(1200), artifact.slice(1200));
  assert.ok(artifact.some((value,i) => Math.abs(value - clean[i]) > .9));
});
