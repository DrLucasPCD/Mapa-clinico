import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const compilerOptions = { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 };
const url = (code) => 'data:text/javascript;base64,' + Buffer.from(ts.transpileModule(code, { compilerOptions }).outputText).toString('base64');
const geometry = url(await readFile('app/patient-geometry.ts', 'utf8'));
const { acquiredPlaneOffsets, nearestAcquiredPlane, representativeLesionVoxel } =
  await import(url((await readFile('app/acquired-planes.ts', 'utf8')).replace("'./patient-geometry'", JSON.stringify(geometry))));
const { pixelCenter } = await import(geometry);

const series = { rows: 3, columns: 3, slices: [0, 2, 5, 8].map(z => ({
  rows: 3, columns: 3, pixelSpacing: [1.2, .6],
  orientation: [1, 0, 0, 0, .6, .8], position: [9, -3 - .8 * z, 12 + .6 * z],
})) };

test('metric navigation projects oblique planes onto the acquisition normal without assuming uniform spacing', () => {
  const offsets = acquiredPlaneOffsets(series);
  assert.deepEqual(offsets.map(x => Number(x.toFixed(6))), [0, 2, 5, 8]);
  assert.equal(nearestAcquiredPlane(offsets, 3), 1);
  assert.equal(nearestAcquiredPlane(offsets, 4), 2);
  assert.equal(nearestAcquiredPlane([0, 2, 5], 3.5), 1);
  assert.equal(nearestAcquiredPlane(offsets, -1), null);
  assert.equal(nearestAcquiredPlane(offsets, 100), null);
  assert.equal(nearestAcquiredPlane(offsets, NaN), null);
  assert.equal(acquiredPlaneOffsets({ ...series, slices: series.slices.toReversed() }), null);
  const differentOrientation = { ...series.slices[2], orientation: [1, 0, 0, 0, 1, 0] };
  assert.equal(acquiredPlaneOffsets({ ...series, slices: [series.slices[0], differentOrientation] }), null);
});

test('lesion focus lands on a real marked voxel, not the unmarked centroid of a hollow mask', () => {
  const ring = Uint8Array.from([0,255,0,255,0,255,0,255,0]);
  const mask = new Map([[3, Uint8Array.of(9)], [2, new Uint8Array(9)], [1, ring]]);
  const voxel = representativeLesionVoxel(mask, series);
  assert.deepEqual(voxel, { slice: 1, row: 0, column: 1 });
  assert.equal(ring[voxel.row * series.columns + voxel.column], 255);
  assert.deepEqual(pixelCenter(series.slices[voxel.slice], voxel.row, voxel.column), [9.6, -4.6, 13.2]);
  assert.equal(representativeLesionVoxel(new Map([[2, new Uint8Array(9)]]), series), null);
});
