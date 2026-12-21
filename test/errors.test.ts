import { describe, expect, it } from 'vitest';
import { friendly, RULES, ES_ERRORS } from '../src/errors';
import { parseResult, blocked } from '../src/cs-core';
import { runCs } from './harness';

// Real C# snippets -> the friendly kind they must map to (real Roslyn diagnostics + .NET exceptions).
const SNIPPETS: [string, string][] = [
  ['Console.WriteLine("hola);', 'unclosed-string'],
  ['int x = 1\nConsole.WriteLine(x);', 'missing-semicolon'],
  ['Console.WriteLine(1)', 'missing-semicolon'],
  ['Console.WriteLine("hola";', 'unclosed-paren'],
  ['if (true)\n{\n    Console.WriteLine(1);', 'unclosed-brace'],
  ['Console.WriteLine(1 +);', 'syntax'],
  ['int x = 1;\nif (x = 1) { }', 'assign-in-if'],
  ['string s = "a";\nif (s) { }', 'not-boolean'],
  ['int x = "hola";', 'incompatible'],
  ['int x = 2.5;', 'lossy'],
  ['Console.WriteLine(vidas);', 'undefined-var'],
  ['Console.WriteLine("a".Lenght);', 'undefined-member'],
  ['Console.writeline("a");', 'undefined-member'],
  ['Lista<int> l = new();', 'undefined-class'],
  ['Console.WriteLine(D());\nint D(int n) => n;', 'wrong-args'],
  ['Console.WriteLine(D(1));\nint D(int n)\n{\n    if (n > 0) return 1;\n}', 'missing-return'],
  ['int x = 1;\nint x = 2;', 'already-defined'],
  ['int n;\nConsole.WriteLine(n);', 'not-initialized'],
  ['var h = new H();\nh.Vida = 3;\nclass H { public int Vida => 1; }', 'readonly-assign'],
  ['var h = new H();\nh.vida = 3;\nclass H { private int vida; }', 'private-access'],
  ['Console.WriteLine(H.D());\nclass H { public int D() => 1; }', 'non-static'],
  ['bool b = true;\nConsole.WriteLine(b + 1);', 'bad-operand'],
  ['Console.WriteLine(10 / 0);', 'div-zero-const'],
  ['int[] v = { 1, 2, 3 };\nint i = 3;\nConsole.WriteLine(v[i]);', 'array-index'],
  ['var l = new List<int>();\nConsole.WriteLine(l[3]);', 'list-index'],
  ['var d = new Dictionary<string, int>();\nConsole.WriteLine(d["pocion"]);', 'key-not-found'],
  ['string? s = null;\nConsole.WriteLine(s.Length);', 'null-ref'],
  ['int a = 1, b = 0;\nConsole.WriteLine(a / b);', 'div-zero'],
  ['Console.WriteLine(int.Parse("diez"));', 'number-format'],
  ['object o = "a";\nint n = (int)o;', 'invalid-cast'],
  ['throw new InvalidOperationException("boom");', 'exception'],
  ['for (int i = 0; ; i++)\n{\n    Console.WriteLine(i);\n}', 'output'],
  ['System.IO.File.ReadAllText("x");', 'not-available'],
  ['var t = typeof(int).Assembly;', 'not-available'],
];

describe('friendly errors with the real engine', () => {
  for (const [code, kind] of SNIPPETS) {
    it(`${kind}: ${code.split('\n')[0]}`, async () => {
      const r = await runCs(code);
      expect(r.error, code).toBeDefined();
      expect(friendly(r.error!).kind, r.error!.message).toBe(kind);
    });
  }
  it('timeout maps', () => {
    expect(friendly({ name: 'Timeout', message: 'x' }).kind).toBe('timeout');
  });
  it('every rule has Spanish text, and placeholders get filled', async () => {
    for (const r of RULES) expect(ES_ERRORS[r.kind], r.kind).toBeTruthy();
    const f = friendly((await runCs('Console.WriteLine(vidas);')).error!);
    expect(f.title).toContain('vidas');
    expect(f.title).not.toMatch(/\{\w+\}/);
    const g = friendly((await runCs('int x = "a";')).error!);
    expect(g.title).toContain('string');
    expect(g.title).not.toContain('System.');
    const k = friendly((await runCs('var d = new Dictionary<string, int>();\nint p = d["pocion"];')).error!);
    expect(k.title).toContain('pocion');
  });
  it('compile errors carry the line; exceptions show the real .NET text', async () => {
    const r = await runCs('Console.WriteLine(1);\nConsole.WriteLine(y);');
    expect(r.error!.line).toBe(2);
    const p = await runCs('throw new InvalidOperationException("boom");');
    expect(friendly(p.error!).real).toBe('Unhandled exception. System.InvalidOperationException: boom');
  });
});

describe('sandbox', () => {
  it('checks can call the learner functions, and see output once', async () => {
    const r = await runCs('Console.WriteLine("una vez");\nint Doble(int n) => n * 2;', 'Doble(21)');
    expect(r.check).toBe('42');
    expect(r.logs.map((l) => l.text)).toEqual(['una vez']);
  });
  it('a missing check target is check-missing, not a learner error', async () => {
    const r = await runCs('Console.WriteLine(1);', 'Area(7, 6)');
    expect(friendly(r.error!).kind).toBe('check-missing');
    expect(friendly(r.error!).title).toContain('Area');
  });
  it('bools in checks come back as true/false', async () => {
    expect((await runCs('int x = 1;', 'x == 1')).check).toBe('true');
  });
  it('output without a final newline, accents and Write() all come through', async () => {
    const r = await runCs('Console.Write("a");\nConsole.WriteLine("é");\nConsole.Write("ñ");');
    expect(r.logs.map((l) => l.text)).toEqual(['aé', 'ñ']);
  });
  it('endless output is capped and the engine keeps working', async () => {
    const r = await runCs('while (true) Console.WriteLine("spam spam spam");');
    expect(r.error?.name).toBe('Output');
    expect(r.logs.length).toBeLessThanOrEqual(402);
    expect((await runCs('Console.WriteLine("vivo");')).logs[0].text).toBe('vivo');
  });
  it('a crash does not poison the next run', async () => {
    await runCs('Console.WriteLine(int.Parse("x"));');
    expect((await runCs('Console.WriteLine("vivo");')).logs[0].text).toBe('vivo');
  });
  it('reflection, files, interop, unsafe and escapes are blocked before compiling', () => {
    for (const c of ['System.Reflection.Assembly.Load(null);', 'Environment.Exit(0);', 'unsafe { }', 'var x = "\\u0041";', 'System.Runtime.InteropServices.JavaScript.JSHost.GlobalThis;', 'System.Threading.Thread.Sleep(1);', 'new System.Net.Http.HttpClient();'])
      expect(blocked(c), c).not.toBeNull();
    expect(blocked('Console.WriteLine("hola");')).toBeNull();
  });
  it('parseResult handles compile results from the check', () => {
    const r = parseResult({ kind: 'compile', id: 'CS0103', msg: "The name 'Area' does not exist", line: null, check: true }, true);
    expect(r.error!.message.startsWith('KBCHECK ')).toBe(true);
  });
});

describe('semantic allowlist (engine side, past the regex)', async () => {
  const { getEngine } = await import('./harness');
  // call the engine directly, skipping the page-side regex, to prove the engine refuses these too
  const raw = async (code: string) => JSON.parse(((await getEngine()) as unknown as { x: { Program: { Run: (c: string, k: string) => string } } }).x.Program.Run(code, ''));
  for (const c of [
    'var t = typeof(string);',
    'var t = "a".GetType();',
    'System.Reflection.Assembly.GetExecutingAssembly();',
    'using R = System.Reflection; R.Assembly a = null;',
    'Environment.Exit(1);',
    'Console.SetOut(new System.IO.StringWriter());',
    'var e = new Exception(); var m = e.TargetSite;',
    'Func<int> f = () => 1; var m = f.Method;',
    'AppContext.SetSwitch("x", true);',
    'GC.Collect();',
    '[System.Obsolete] void F() { }',
  ]) {
    it(c, async () => {
      const r = await raw(c);
      expect(r.kind, JSON.stringify(r)).toBe('compile');
      expect(r.id, JSON.stringify(r)).toMatch(/^(KB0001|CS\d{4})$/);
    });
  }
  it('classroom code still runs', async () => {
    const r = await raw('var d = new Dictionary<string, int>();\nd["a"] = 1;\nvar l = new List<int> { 3, 1 }.OrderBy(x => x).ToList();\nConsole.WriteLine($"{d["a"]} {l[0]} {int.Parse("4") + Math.Max(1, 2)}");\nrecord R(string N);');
    expect(r).toEqual({ kind: 'run', out: '1 1 6\n', exc: null, check: null });
  });
});
