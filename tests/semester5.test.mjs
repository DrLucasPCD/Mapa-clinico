import assert from 'node:assert/strict';
import test from 'node:test';
import { semesterAreas, semesterLessons } from '../app/semester5-data.ts';

test('the fifth semester contains 30 unique authored teaching cases across ten areas', () => {
  assert.equal(semesterAreas.length, 10);
  assert.equal(semesterLessons.length, 30);
  assert.equal(new Set(semesterLessons.map(x=>x.id)).size, 30);
  assert.equal(new Set(semesterLessons.map(x=>x.vignette)).size, 30);
  for(const [id] of semesterAreas) assert.equal(semesterLessons.filter(x=>x.area===id).length, 3);
  for(const item of semesterLessons) {
    assert.match(item.id,/^[a-z0-9-]+$/);
    assert.equal(new Set(item.options).size,3);
    assert.ok(item.options[item.correct]);
    assert.ok([item.core,item.contrast,item.reason].every(text=>text.length > 70));
    assert.match(item.source[1],/^https:\/\//);
    assert.doesNotMatch(JSON.stringify(item), /file:\/\/|Mobile Documents|\/Users\//);
  }
});
