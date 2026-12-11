import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const [python, model, folder = 'plantao'] = process.argv.slice(2);
if (!python || !model) {
  throw new Error(
    'Uso: node scripts/generate-plantao-voice.mjs <python> <model.onnx> [plantao|brain]',
  );
}

if (!['plantao','brain'].includes(folder)) throw new Error('Área de áudio inválida');
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({
  root,
  configFile: false,
  logLevel: 'silent',
  server: { middlewareMode: true, watch: null, ws: false },
});
let lines;
try {
  if (folder === 'brain') {
    const { brainNarrationClips } = await server.ssrLoadModule('/app/brain-function.ts');
    lines = brainNarrationClips();
  } else {
    const { plantaoVoiceLines } = await server.ssrLoadModule('/app/plantao-voice.ts');
    lines = plantaoVoiceLines();
  }
} finally {
  await server.close();
}

const result = spawnSync(
  python,
  [
    fileURLToPath(new URL('./synthesize-plantao-voice.py', import.meta.url)),
    model,
    folder,
  ],
  {
    input: JSON.stringify(lines),
    stdio: ['pipe', 'inherit', 'inherit'],
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
