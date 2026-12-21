// Shared by the worker and the tests: the C# engine's JSON result -> structured run result.
// The engine (engine/Program.cs, built to public/dotnet/) compiles with Roslyn and runs on .NET WebAssembly.
import type { RawError } from './errors';

export interface LogLine {
  level: 'log' | 'error';
  text: string;
}
export interface RunResult {
  logs: LogLine[];
  error?: RawError;
  check?: unknown;
  checkError?: string;
}
/** What engine/Program.cs Run() returns (as JSON). */
export type EngineResult =
  | { kind: 'compile'; id: string; msg: string; line: number | null; check: boolean }
  | { kind: 'run'; out: string; exc: string | null; check: string | null };

export const MAX_LINES = 400;
export const MAX_CODE = 20000;

/**
 * Soft barrier (the locked worker is the real one): no reflection, interop, native code,
 * processes, files or threads, and no \u escapes that could spell them.
 */
export const BLOCKED = /\b(?:System\s*\.\s*(?:Reflection|Runtime|IO|Net|Diagnostics|Threading|Security|Environment|AppDomain|GC)|Assembly|Activator|Environment|AppDomain|GetMethod|GetField|GetProperty|InvokeMember|Marshal|unsafe|extern|DllImport|JSImport|JSExport|JSHost|stackalloc|fixed|Type\s*\.\s*GetType|File|Directory|Process|Thread|Task)\b|\\[uUx]|__arglist|__makeref|__refvalue/;

export function blocked(code: string): RunResult | null {
  const m = BLOCKED.exec(code);
  if (!m) return null;
  const line = code.slice(0, m.index).split('\n').length;
  return { logs: [{ level: 'error', text: `Program.cs(${line}): error KB0001: not available in Kodeboom` }], error: { name: 'CompileError', message: 'KB0001: kodeboom: not available', line } };
}

export function parseResult(r: EngineResult, hasCheck: boolean): RunResult {
  const res: RunResult = { logs: [] };
  const emit = (l: LogLine) => {
    if (res.logs.length < MAX_LINES) res.logs.push(l);
    else if (res.logs.length === MAX_LINES) res.logs.push({ level: 'error', text: '… (too many lines, stopping here)' });
  };
  if (r.kind === 'compile') {
    res.error = { name: 'CompileError', message: `${r.check ? 'KBCHECK ' : ''}${r.id}: ${r.msg}`, line: r.line ?? undefined };
    emit({ level: 'error', text: `Program.cs${r.line ? `(${r.line})` : ''}: error ${r.id}: ${r.msg}` });
    return res;
  }
  const lines = r.out.split('\n');
  if (lines.at(-1) === '') lines.pop();
  for (const t of lines) emit({ level: 'log', text: t.replace(/\r$/, '') });
  if (r.exc === 'KbTooMuch') res.error = { name: 'Output', message: 'too much output' };
  else if (r.exc) res.error = { name: 'Exception', message: r.exc };
  if (res.error) emit({ level: 'error', text: res.error.name === 'Output' ? '… (too much output, stopping here)' : `Unhandled exception. ${res.error.message}` });
  if (hasCheck && !res.error) {
    if (r.check === null) res.checkError = 'no check output';
    else res.check = r.check;
  }
  return res;
}
