import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = ts.transpileModule(await readFile('app/study-profiles.ts', 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText;
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) },
  configurable: true,
});
const {
  setStudyAccountScope, readStudyValue, writeStudyValue, recordCompletedCase, getCompletedCases,
  isStudyActivity, importGuestCompletions, installStudySync, readAccountReviews, recordAccountReview,
} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

test('guest data do not cross between two accounts and are not uploaded automatically', () => {
  setStudyAccountScope(); storage.clear();
  storage.set('mapa-integrated-avc-v1', '{"step":3}');
  storage.set('mapa-case-journey-v1', '{"12":{"completed":true,"note":"não transferir"}}');
  assert.equal(getCompletedCases().length, 2);
  setStudyAccountScope('first');
  assert.deepEqual(getCompletedCases(), []);
  assert.equal(importGuestCompletions(), 2);
  assert.equal(importGuestCompletions(), 0);
  assert(!JSON.stringify(getCompletedCases()).includes('não transferir'));
  writeStudyValue('mapa-period', '5');
  recordCompletedCase('plantao', 'abdome~123');
  recordCompletedCase('plantao', 'abdome~321');
  assert.equal(getCompletedCases().filter(row => row.kind === 'plantao').length, 1);
  setStudyAccountScope('second');
  assert.equal(readStudyValue('mapa-period'), null);
  assert.deepEqual(getCompletedCases(), []);
  setStudyAccountScope('first');
  assert.equal(readStudyValue('mapa-period'), '5');
  assert.equal(getCompletedCases().length, 3);
  setStudyAccountScope();
  assert.equal(getCompletedCases().length, 2);
});

test('cloud records merge atomically by case; a pending review survives a late read', async () => {
  setStudyAccountScope('first'); storage.clear(); setStudyAccountScope('cloud-tests');
  let receive;
  const written = [];
  const transport = async row => { written.push(row); };
  const stop = installStudySync('cloud-tests', transport, next => { receive = next; return () => {}; });
  recordAccountReview('semester5', 'pulmao-asma', false);
  receive([{ type:'completion', kind:'case', id:'11', at:123 }]);
  assert.deepEqual(readAccountReviews(), [{ kind:'semester5', id:'pulmao-asma' }]);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(written.length, 1);
  recordAccountReview('semester5', 'pulmao-asma', true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(written.length, 2);
  assert.deepEqual(readAccountReviews(), []);
  assert.equal(getCompletedCases()[0].id, '11');
  const accepted = written[0];
  assert(isStudyActivity(accepted));
  assert(!isStudyActivity({ ...accepted, notes:'no patient data' }));
  assert(!isStudyActivity({ ...accepted, id:'https://private.example' }));
  stop(); setStudyAccountScope();
});

test('a read and a pending write from an old account cannot populate a new account', async () => {
  setStudyAccountScope('before');
  let receive, resolve;
  installStudySync('before', () => new Promise(next => { resolve = next; }), next => { receive = next; return () => {}; });
  recordCompletedCase('integrated', 'avc');
  setStudyAccountScope('after');
  resolve();
  receive([{ type:'completion', kind:'case', id:'11', at:123 }]);
  await new Promise(done => setTimeout(done, 0));
  assert.deepEqual(getCompletedCases(), []);
  setStudyAccountScope('before');
  assert.equal(getCompletedCases()[0].id, 'avc');
  setStudyAccountScope();
});
