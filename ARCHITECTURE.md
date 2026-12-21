# Architecture

## Files

- `engine/Program.cs` + `engine/Engine.csproj`: a .NET 10 browser-wasm app (`Microsoft.NET.Sdk.WebAssembly`, no wasm-tools workload, untrimmed: the ILLink trim needs more RAM than our build box has). It references Roslyn (`Microsoft.CodeAnalysis.CSharp` 4.14.0) and embeds six reference assemblies (System.Runtime, System.Console, System.Collections, System.Linq, System.Runtime.Extensions, netstandard) as the only things learner code can compile against. `scripts/build-engine.sh` publishes it into `public/dotnet/_framework/`, runs `scripts/prune-engine.mjs` (drops ~98 framework assemblies that neither Roslyn nor learner code load, from the folder and from the boot list in `dotnet.js`, 35 MB → 26 MB so the deploy zip fits under 10 MB; which ones Roslyn really needs was found by the test suite: Xml, Cryptography, MemoryMappedFiles, RegularExpressions, Runtime.Numerics, Threading.Tasks.Parallel stay) and writes `engine/engine.sha256`; `bun run verify-engine` checks the committed files against it in CI.
- `Program.Run(code, check)` (`[JSExport]`): parses the learner code as `Program.cs` with the same implicit usings as `dotnet new console`, splices the level check after the last top-level statement (or into a `KbCheck` class when there are none), and compiles a console app in memory with `concurrentBuild: false` (the browser runtime is single-threaded: parallel compile dies with "Cannot wait on monitors"). On errors it returns the first error in the learner's own code (`{kind:"compile", id, msg, line, check}`); errors caused only by the check (e.g. `Area` not defined yet) come back with `check: true`. On success it loads the assembly into the same runtime, swaps `Console.Out` for a writer that throws after 100 000 chars, runs the entry point and returns `{kind:"run", out, exc, check}`.
- `src/cs-core.ts`: the source filter (`blocked`) and `parseResult`, which turns the engine JSON into console lines and one error (`CompileError` with Roslyn id and line, `Exception` with the .NET type, `Output`). The trimmed runtime has no message resources, so exceptions are recognised by type name, not text.
- `src/cs-engine.ts`: boots the runtime (`dotnet.create()`, `getAssemblyExports('Engine.dll')`, `runMain()`) in the Worker, or in Node/Bun for the tests. If the runtime itself throws (a stack overflow aborts .NET), it is marked broken and the page replaces the worker.
- `src/exec-worker.ts`: built separately (`vite.worker.config.ts`) to `dist/exec-worker.js`. Boots the runtime, runs one warm-up compile, then calls `lockWorkerGlobals` before any learner code runs. Refuses source over 50 000 chars.
- `src/runner.ts`: one warm worker, 8 s timeout. A tight loop cannot be interrupted, so the page terminates the worker and starts a fresh one.
- `src/levels.ts`: the 13 levels. `src/errors.ts`: real Roslyn diagnostics / .NET exceptions -> friendly text.
- `src/progress.ts`, `src/theme.*`, `public/theme-boot.js`, `src/main.ts`: same as the other Kodeboom courses.

## Security model

| Layer | What it does |
| --- | --- |
| Source filter | Fast first pass on the page side (not the barrier). Refuses code that names reflection, `System.IO/Net/Diagnostics/Threading/Runtime/...`, `Environment`, `Assembly`, `Activator`, `Marshal`, `unsafe`/`fixed`/`stackalloc`/`extern`, JS interop attributes, `File`, `Process`, `Thread`, `Task`, or uses `\u`/`\x` escapes. Soft barrier, tested. |
| Semantic allowlist | The real barrier, in `engine/Program.cs` (`Forbidden`). After Roslyn binds the code, every name, call, creation and expression type is checked: only the learner's own types and `System`, `System.Collections(.Generic)`, `System.Linq`, `System.Text` are allowed, minus `Type`, `Activator`, `Environment`, `AppDomain`, `AppContext`, `GC`, `Delegate` members, runtime handles, `IntPtr`, `Console.SetOut/In/Error` and friends. `typeof`, `GetType()`, attributes, `unsafe`/`fixed`/`stackalloc`, function pointers and `__makeref` are refused (KB0001). Tested by calling the engine directly, skipping the regex. |
| References | Learner code only compiles against six reference assemblies. `unsafe` code is off in the compilation options. |
| Worker | `lockWorkerGlobals` removes fetch, XHR, WebSocket, importScripts, IndexedDB, caches, navigator and friends before learner code runs. No DOM, cookies or page storage. Worker CSP: `script-src 'self' 'wasm-unsafe-eval'`, `connect-src 'self'`. No `unsafe-eval` needed. |
| Page | Learner output is rendered as text. Page CSP: `default-src 'none'`, no `unsafe-*`, `frame-ancestors 'none'`. |
| Limits | 100 000 chars / 400 lines of output, 20k chars of code (50k hard cap in the worker), hard worker timeout. |

`test/headers.test.ts` fails CI if either CSP loosens; `test/errors.test.ts` checks the source filter, crash recovery and the output cap.

## Size pass (after the reviews)

- Result JSON is written by a 25-line `Json()` helper in Program.cs instead of System.Text.Json (which drags in several MB). It escapes `"`, `\`, control chars and U+2028/2029; the result is parsed with `JSON.parse` only, never inserted as HTML. Tests (errors 57, levels 66) green on the pruned engine.

## Simplify pass

- **Reviewer:** ChatGPT (free tier), different from the builder (Claude). Input: `reviews/simplify-cs.md` (Program.cs, cs-core, cs-engine, exec-worker, runner).
- **Result (2026-12-21):** "No changes recommended." 0 diffs: further cuts would risk error handling, execution order or the worker lifecycle.
- Tests stay green (no code changed).

## Pre-release security review

- **Reviewer:** ChatGPT (free tier), 2026-12-21, from `reviews/review-cs.md`. 8 PASS, 4 FAIL, all fixed:
  - **6 Deps:** `bun audit` doesn't cover NuGet. CI's engine job now runs `dotnet list package --vulnerable --include-transitive` and fails on any hit (none today).
  - **7 Debug off:** learner code was compiled with `OptimizationLevel.Debug`; now `Release`. Site build: `sourcemap: false`, no `console.*`/`debugger` in `src/`.
  - **8 Private files:** Cloudflare Pages gets only `dist/` (direct upload of the build output: `index.html`, `assets/`, `exec-worker.js`, `dotnet/`, icons, `_headers`). No source, config or `.env` is ever in `dist/`; the repo has no secrets (gitleaks in CI).
  - **9 Sandbox / input validation:** the regex filter was the only source check. Added the semantic allowlist above, on the compiled symbols, so aliases (`using R = System.Reflection;`), `GetType()`, `typeof` and reflection-returning members (`Exception.TargetSite`, `Delegate.Method`) are refused even if the regex misses them. Defence in depth stays: the worker is locked (no network, storage, DOM or script loading) and killed on timeout.
- PASS: secrets, headers/CSP, CORS, rate limits (timeout + caps), upload limits (200 KB import), XSS (textContent only), storage (localStorage only), CI security.
