// C# sandbox worker: Roslyn + the .NET WebAssembly runtime (public/dotnet/, built from engine/) compile and run learner C#.
// After the runtime loads, the worker's network, storage and script-loading APIs are removed.
// The page kills this worker if a run hangs (endless loops run synchronously).
import { CsEngine } from './cs-engine';
import { lockWorkerGlobals } from './worker-lock';

const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

const ready = (async () => {
  const engine = await CsEngine.boot(new URL('/dotnet/_framework/', self.location.href).href);
  // warm-up compile so the first learner run is fast, then lock
  const r = await engine.exec('Console.Write(1);');
  lockWorkerGlobals();
  if (r.logs[0]?.text !== '1') throw new Error('C# did not start');
  return engine;
})();

ready.then(
  () => post({ type: 'ready' }),
  (e: unknown) => post({ type: 'boot-error', message: String((e as Error)?.message ?? e) }),
);

/** Hard cap on learner source (chars), checked before compiling. */
const MAX_SOURCE = 50_000;

// addEventListener, not self.onmessage: the .NET runtime treats a worker with onmessage set as one of its own
// helper workers and waits forever for a start message (verified in Chrome).
self.addEventListener('message', async (ev: MessageEvent) => {
  const m = ev.data as { type: string; code: string; check?: string };
  if (m.type !== 'run') return;
  const engine = await ready;
  post({ type: 'start' });
  const code = String(m.code);
  if (code.length > MAX_SOURCE) {
    post({ type: 'done', error: { name: 'CompileError', message: 'KB0002: kodeboom: code too long' } });
    return;
  }
  try {
    const r = await engine.exec(code, { check: m.check });
    for (const l of r.logs) post({ type: 'log', ...l });
    post({ type: 'done', error: r.error, check: r.check, checkError: r.checkError, dead: engine.broken });
  } catch (e) {
    post({ type: 'done', error: { name: 'Exception', message: String((e as Error)?.message ?? e) }, dead: true });
  }
});
