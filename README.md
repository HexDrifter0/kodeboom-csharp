# Kodeboom C#

**Aprende C# rompiéndolo.** 13 niveles + una tienda como proyecto final. C# de verdad (el compilador Roslyn de .NET, el de Unity y medio mundo del videojuego) en tu navegador, con los errores explicados de colega a colega. Gratis, sin cuentas.

Live: https://kodeboom-csharp.pages.dev · Roadmap: https://kodeboom.pages.dev

Every level has two steps:

1. **Rómpelo 💥:** you get working code and a challenge to break it in a specific way. The real C# error (a Roslyn `CSxxxx` compile error, or an unhandled exception like `NullReferenceException`) is caught and explained "de colega a colega", with the raw message next to it.
2. **Arréglalo 🔧:** you fix it and hit a goal that is checked automatically (a hidden C# expression runs after your top-level code and can call your methods and classes).

Levels: `Console.WriteLine`, typed variables and the famous `;`, int vs double, string members, if/else, loops, arrays, methods, exceptions with try/catch, `List<T>`, `Dictionary`, classes with `private`, and the final project **the hero's shop** (records, `params`, null).

## How it works

`engine/` is a tiny .NET 10 WebAssembly app (`Program.cs`) that bundles Roslyn (`Microsoft.CodeAnalysis.CSharp` 4.14, MIT). In a Web Worker it compiles your code to an in-memory assembly, loads it into the same .NET runtime and runs it with `Console` captured and capped. The level check is spliced in after your last statement. After the runtime loads, the worker's network, storage and script-loading APIs are removed, and a source filter blocks reflection, files, threads, interop and `unsafe`. Endless loops are stopped by killing the worker. Nothing is sent to a server. Details in [ARCHITECTURE.md](ARCHITECTURE.md).

## Run it

```bash
bun install
bun run dev
bun run check            # typecheck + tests (real engine) + build
bun run verify-engine    # public/dotnet/ matches engine/engine.sha256
bun run build-engine     # rebuild public/dotnet/ from engine/ (needs the .NET 10 SDK)
```

The built engine is committed (`public/dotnet/_framework/`, ~26 MB: untrimmed, then `scripts/prune-engine.mjs` drops ~100 framework assemblies nothing uses; every file under 10 MB) so the site never loads code from a CDN. The first visit downloads a lot; after that it is cached.

## UI polish checklist (also the prompt for any AI touching the UI)

Keep every change inside these rules:

- No layout shift: reserve space for async content (console, status, fonts).
- Touch targets at least 44×44 px.
- Tabular numbers for counters, XP and line numbers.
- Line length around 65ch for reading text.
- No widows: `text-wrap: balance` on headings, `pretty` on paragraphs.
- Motion: ease-out, small stagger, interruptible (CSS transitions, no JS-locked animations), and off with `prefers-reduced-motion`.
- Clear affordance: buttons look pressable, visible focus ring.
- Skeleton/loading states instead of blank areas while the engine loads.
- Good empty and completed states (empty console, level done, course done).
- Progressive disclosure: hints and raw errors after the friendly line, not before.
- Safe area insets on notched phones.
- Tinted neutrals (no pure grey), themes written in OKLCH.
- Colour 60-30-10: 60% neutral paper, 30% ink/surfaces, 10% accent.
- One accent per language site (C#: .NET violet, `--accent`), used in at most 3 places: the main CTA (Run), progress, and the active level. Neutrals are tinted toward it.
- Blur test: blur the screenshot; the CTA and the active level must still be the first things you see.

AI helpers: answer tersely, send minimal diffs, and don't change behaviour you weren't asked to change.

## Languages

Español, English, Português (BR), Français, Deutsch, Italiano. Add `?lang=en` (or pt, fr, de, it) to force one.

## License

MIT for this code. Bundled: the .NET runtime and Roslyn (MIT, © .NET Foundation). Part of Kodeboom by HexDrifter.
