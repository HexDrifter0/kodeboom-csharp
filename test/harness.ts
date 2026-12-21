// Runs learner code on the same engine as the worker (Roslyn on .NET WebAssembly, public/dotnet/), so tests see real C# errors.
import { fileURLToPath } from 'node:url';
import type { CsEngine } from '../src/cs-engine';
import type { RunResult } from '../src/cs-core';
import type { Level } from '../src/levels';

const FW = fileURLToPath(new URL('../public/dotnet/_framework/', import.meta.url));
let engine: Promise<CsEngine> | null = null;

export const getEngine = () =>
  (engine ??= (async () => {
    const { CsEngine } = await import('../src/cs-engine');
    return CsEngine.boot(FW);
  })());

export async function runCs(code: string, check?: string): Promise<RunResult> {
  return (await getEngine()).exec(code, { check });
}

export async function runLevel(level: Level, code: string, stage: 'break' | 'fix'): Promise<RunResult> {
  const st = stage === 'break' ? level.breakIt : level.fixIt;
  return runCs(code, st.check);
}
