import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const modules = new Map();
function load(name) {
  if (modules.has(name)) return modules.get(name);
  const source = readFileSync(new URL('../app/' + name.replace(/^\.\//,'') + '.ts',import.meta.url),'utf8');
  const output = ts.transpileModule(source,{
    compilerOptions:{ module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  modules.set(name,exports);
  new Function('exports','require',output)(exports,load);
  return exports;
}
const {semesterAreas,semesterLessons}=load('./semester5-data');
test('the fifth semester retains its 10 areas and covers the six requested curricula in depth', () => {
  assert.equal(semesterAreas.length,10);
  for (const [id] of semesterAreas) {
    const count = semesterLessons.filter(x=>x.area===id).length;
    if(['pneumo','reumato','crianca','adolescente','mulher','idoso'].includes(id)) assert.ok(count>=18,`${id}: ${count}`);
    else assert.ok(count>=3,`${id}: ${count}`);
  }
  assert.ok(semesterLessons.length>=200);
});
test('all lesson IDs and fictitious vignettes are unique and references are public', () => {
  assert.equal(new Set(semesterLessons.map(x=>x.id)).size,semesterLessons.length);
  assert.equal(new Set(semesterLessons.map(x=>x.vignette)).size,semesterLessons.length);
  for(const item of semesterLessons) {
    assert.match(item.id,/^[a-z0-9-]+$/);
    assert.equal(new Set(item.options).size,3,item.id);
    assert.ok(item.options[item.correct],item.id);
    assert.ok([item.core,item.contrast,item.reason].every(text=>text.length>42),item.id);
    assert.match(item.source[1],/^https:\/\//);
    assert.doesNotMatch(JSON.stringify(item),/file:\/\/|Mobile Documents|\/Users\//);
  }
});
