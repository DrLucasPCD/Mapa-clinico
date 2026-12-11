import assert from 'node:assert/strict';
import test from 'node:test';
import { initialStudyRoute, integratedProgress } from '../app/study-home-state.ts';

test('o app abre no início por padrão e preserva o atalho do plantão', () => {
  assert.deepEqual(initialStudyRoute(''), { workspace: 'home' });
  assert.deepEqual(initialStudyRoute('#top'), { workspace: 'home' });
  assert.deepEqual(initialStudyRoute('#plantao'), { workspace: 'plantao' });
});

test('os atalhos de revisão retornam à tarefa correta do caso integrado', () => {
  assert.deepEqual(initialStudyRoute('#avc-integrado?review=image'), { workspace: 'integrated', reviewStep: 1 });
  assert.deepEqual(initialStudyRoute('#avc-integrado?review=localization'), { workspace: 'integrated', reviewStep: 2 });
  assert.deepEqual(initialStudyRoute('#avc-integrado?review=other'), { workspace: 'integrated' });
});

test('a página inicial diferencia uma sessão em curso de uma sessão concluída', () => {
  for (const raw of [null, 'null', '', 'incompleto', '{"step":0}', '{"step":99}', '{"step":"1"}']) {
    assert.equal(integratedProgress(raw), 'new');
  }
  assert.equal(integratedProgress('{"step":1}'), 'in-progress');
  assert.equal(integratedProgress('{"step":2}'), 'in-progress');
  assert.equal(integratedProgress('{"step":3}'), 'complete');
});

test('atalho do encéfalo inicia no modo funcional e aceita somente cenários conhecidos', () => {
  assert.deepEqual(initialStudyRoute('#encefalo-funcional'), { workspace: 'lab', brainPreset: 'normal' });
  assert.deepEqual(initialStudyRoute('#encefalo-funcional?cenario=seizure'), { workspace: 'lab', brainPreset: 'seizure' });
  assert.deepEqual(initialStudyRoute('#encefalo-funcional?cenario=desconhecido'), { workspace: 'lab', brainPreset: 'normal' });
});

test('atalho de ECG e Holter abre o laboratório no exercício solicitado', () => {
  assert.deepEqual(initialStudyRoute('#ecg-holter'), { workspace: 'lab', ecgExercise: undefined });
  assert.deepEqual(initialStudyRoute('#ecg-holter?exercicio=holter-artifact'), { workspace: 'lab', ecgExercise: 'holter-artifact' });
});

test('atalho de áreas abre a trilha do 5º período', () => {
  assert.deepEqual(initialStudyRoute('#estudo-5'), { workspace: 'semester5', semesterId: undefined });
  assert.deepEqual(initialStudyRoute('#estudo-5?topico=variabilidade'), { workspace: 'semester5', semesterId: 'variabilidade' });
});
