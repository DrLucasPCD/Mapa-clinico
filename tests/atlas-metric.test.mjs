import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const js=ts.transpileModule(await readFile('app/atlas-metric.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022}}).outputText;
const {atlasMetricRange,atlasMetricCut,atlasMetricPlanes}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('metric slicing moves exactly 1 mm in atlas metres across a signed origin',()=>{
 const range=atlasMetricRange(-.02,.0675);
 const p0=atlasMetricCut(range,0), p1=atlasMetricCut(range,1), p20=atlasMetricCut(range,20);
 assert(Math.abs(p1.metres-p0.metres-.001)<1e-10);
 assert.equal(p20.metres,0);
 assert.equal(atlasMetricCut(range,range.lastStep).metres,range.maxMetres);
 assert.equal(atlasMetricCut(range,-9).mm,0);
 assert.equal(atlasMetricRange(1,1),null);
 assert.equal(atlasMetricRange(NaN,1),null);
 assert.deepEqual(Object.values(atlasMetricPlanes).map(plane=>plane.axis),['y','z','x']);
});
