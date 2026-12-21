// Boots the .NET WebAssembly runtime with the Kodeboom engine (Roslyn + runner) in the current scope
// (the Worker, or the tests under Node/Bun), and runs learner C# through it.
import { blocked, parseResult, MAX_CODE, type EngineResult, type RunResult } from './cs-core';

type Exports = { Program: { Run: (code: string, check: string) => string } };
type DotnetHost = { dotnet: { create: () => Promise<{ getAssemblyExports: (a: string) => Promise<Exports>; runMain: () => Promise<number> }> } };

export class CsEngine {
  /** Set when the runtime itself died (e.g. a stack overflow aborts .NET): the worker must be replaced. */
  broken = false;
  private constructor(private readonly x: Exports) {}

  /** frameworkUrl: the folder with dotnet.js (public/dotnet/_framework/). */
  static async boot(frameworkUrl: string): Promise<CsEngine> {
    const host = (await import(/* @vite-ignore */ frameworkUrl + 'dotnet.js')) as DotnetHost;
    const rt = await host.dotnet.create();
    const x = await rt.getAssemblyExports('Engine.dll');
    await rt.runMain();
    return new CsEngine(x);
  }

  async exec(code: string, opts: { check?: string } = {}): Promise<RunResult> {
    const src = code.slice(0, MAX_CODE);
    const stop = blocked(src);
    if (stop) return stop;
    let raw: string;
    try {
      raw = this.x.Program.Run(src, opts.check ?? '');
    } catch (e) {
      this.broken = true;
      const msg = String((e as Error)?.message ?? e);
      const so = /stack|recursion|call stack|Maximum/i.test(msg);
      return { logs: [{ level: 'error', text: msg }], error: { name: 'Exception', message: so ? 'System.StackOverflowException' : `System.ExecutionEngineException: ${msg}` } };
    }
    return parseResult(JSON.parse(raw) as EngineResult, !!opts.check);
  }
}
