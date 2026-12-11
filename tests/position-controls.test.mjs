import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import { createServer } from 'vite';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

test('directional buttons, fine movement and keyboard shortcuts update training interactions', async () => {
  const window = new Window();
  Object.assign(globalThis, { window, document: window.document, localStorage: window.localStorage, IS_REACT_ACT_ENVIRONMENT: true });
  const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const click = element => act(() => element.click());
  const byLabel = label => container.querySelector(`[aria-label="${label}"]`);
  const byText = text => [...container.querySelectorAll('button')].find(button => button.textContent === text);
  const press = (element, key, shiftKey = false) => act(() => element.dispatchEvent(new window.KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })));
  try {
    const { VisualTraining } = await server.ssrLoadModule('/app/TrainingViews.tsx');
    const { visualTasks } = await server.ssrLoadModule('/app/visual-localization.ts');
    await act(() => root.render(React.createElement(VisualTraining, { taskId: visualTasks[0].id, setTaskId() {}, atlasSelection: '', selectAtlas() {}, atlasRevision: 0 })));
    await click(byLabel('Mover o marcador para a direita'));
    const mark = () => container.querySelector('.visual-mark');
    assert.equal(mark().style.left, '52.5%');
    await click(byText('Passo fino'));
    await click(byLabel('Mover o marcador para a direita'));
    assert.equal(mark().style.left, '53.5%');
    await press(container.querySelector('.visual-click'), 'ArrowUp', true);
    assert.equal(mark().style.top, '49%');
    await click(byText('Centralizar'));
    assert.equal(mark().style.left, '50%');
    await click(byText('Conferir marcação'));
    assert.ok(container.querySelector('.training-feedback'));

    const { default: UltrasoundSimulator } = await server.ssrLoadModule('/app/UltrasoundSimulator.tsx');
    await act(() => root.render(React.createElement(UltrasoundSimulator, { initialCaseId: '27525' })));
    await click(byText('Encontrar a vesícula biliar'));
    const probe = () => container.querySelector('.us-probe');
    assert.equal(probe().style.top, '21%');
    await click(byLabel('Mover a sonda para baixo'));
    assert.equal(probe().style.top, '25%');
    await press(container.querySelector('.us-body-map'), 'ArrowRight', true);
    assert.equal(probe().style.left, '51%');
    assert.equal(container.querySelector('.us-hotspot'), null, 'moving with buttons does not reveal hidden guide during exercise');
    await click(byLabel('Girar a sonda 15 graus à direita'));
    assert.match(probe().style.transform, /rotate\(-20deg\)/);
    await click(byText('Conferir posição'));
    assert.match(container.querySelector('.us-exercises [role="status"]').textContent, /Ajuste a posição/);
  } finally {
    await act(() => root.unmount());
    await server.close();
    await window.happyDOM.close();
    for (const key of ['window', 'document', 'localStorage', 'IS_REACT_ACT_ENVIRONMENT']) delete globalThis[key];
  }
});
