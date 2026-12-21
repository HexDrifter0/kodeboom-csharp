// Kodeboom C# engine: Roslyn compiles the learner's code in the browser (.NET on WebAssembly),
// then runs it in the same runtime with Console output captured and capped.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

public static partial class Program
{
    const int MaxChars = 100_000;
    static readonly CSharpParseOptions Opts = new(LanguageVersion.Latest);
    // Same implicit usings as `dotnet new console`.
    const string Usings = "global using System; global using System.Collections.Generic; global using System.Linq;";
    const string Hook = "public static class KbHook { public static string? V; public static void Set(object? v) => V = v is bool b ? (b ? \"true\" : \"false\") : System.Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture) ?? \"null\"; }";
    static MetadataReference[]? refs;

    public static void Main() { }

    static MetadataReference[] Refs() => refs ??= typeof(Program).Assembly.GetManifestResourceNames()
        .Where(n => n.StartsWith("ref/"))
        .Select(n => { using var s = typeof(Program).Assembly.GetManifestResourceStream(n)!; return (MetadataReference)MetadataReference.CreateFromStream(s); })
        .ToArray();

    sealed class TooMuch : Exception { }
    sealed class Capped : TextWriter
    {
        readonly StringBuilder sb = new();
        public override Encoding Encoding => Encoding.UTF8;
        public override void Write(char c) { if (sb.Length >= MaxChars) throw new TooMuch(); sb.Append(c); }
        public override string ToString() => sb.ToString();
    }

    /// The check goes after the last top-level statement (so it sees local functions),
    /// or into its own class when the program has a classic Main.
    static readonly SyntaxAnnotation CheckMark = new("kbcheck");
    static List<SyntaxTree> Trees(string code, string check)
    {
        var tree = CSharpSyntaxTree.ParseText(code, Opts, "Program.cs");
        var trees = new List<SyntaxTree> { tree, CSharpSyntaxTree.ParseText(Usings + "\n" + Hook, Opts, "Kb.cs") };
        if (check.Length == 0) return trees;
        var root = (CompilationUnitSyntax)tree.GetRoot();
        var globals = root.Members.OfType<GlobalStatementSyntax>().ToList();
        if (globals.Count > 0)
        {
            var stmt = SyntaxFactory.GlobalStatement(SyntaxFactory.ParseStatement("global::KbHook.Set(" + check + ");\n")).WithAdditionalAnnotations(CheckMark);
            trees[0] = tree.WithRootAndOptions(root.InsertNodesAfter(globals[^1], new[] { stmt }), Opts);
        }
        else trees.Add(CSharpSyntaxTree.ParseText("public static class KbCheck { public static void Run() => global::KbHook.Set(" + check + "); }", Opts, "Check.cs"));
        return trees;
    }

    [JSExport]
    public static string Run(string code, string check)
    {
        var comp = CSharpCompilation.Create("kb" + Guid.NewGuid().ToString("N"), Trees(code, check), Refs(),
            new CSharpCompilationOptions(OutputKind.ConsoleApplication, optimizationLevel: OptimizationLevel.Release, allowUnsafe: false, concurrentBuild: false));
        if (!comp.GetDiagnostics().Any(x => x.Severity == DiagnosticSeverity.Error) && Forbidden(comp) is { } bad)
        {
            var ln = bad.GetLocation().GetLineSpan().StartLinePosition.Line;
            var inChk = ln >= code.Split('\n').Length;
            return Json(new Dictionary<string, object?>
            {
                ["kind"] = "compile", ["id"] = "KB0001", ["msg"] = "kodeboom: not available: " + bad.ToString().Split('\n')[0],
                ["line"] = inChk ? null : ln + 1, ["check"] = false,
            });
        }
        using var pe = new MemoryStream();
        var emit = comp.Emit(pe);
        if (!emit.Success)
        {
            var errs = emit.Diagnostics.Where(x => x.Severity == DiagnosticSeverity.Error).ToList();
            bool Mine(Diagnostic x)
            {
                var t = x.Location.SourceTree;
                if (t?.FilePath != "Program.cs") return false;
                var mark = t.GetRoot().GetAnnotatedNodes(CheckMark).FirstOrDefault();
                return mark == null || !mark.FullSpan.IntersectsWith(x.Location.SourceSpan);
            }
            // errors in the learner's own code first; then the ones the check caused
            var d = errs.Where(Mine).OrderBy(x => x.Location.SourceSpan.Start).FirstOrDefault() ?? errs.First();
            var span = d.Location.GetLineSpan();
            var inCheck = !Mine(d);
            return Json(new Dictionary<string, object?>
            {
                ["kind"] = "compile", ["id"] = d.Id, ["msg"] = d.GetMessage(CultureInfo.InvariantCulture),
                ["line"] = inCheck ? null : span.StartLinePosition.Line + 1, ["check"] = inCheck,
            });
        }
        var asm = Assembly.Load(pe.ToArray());
        var hook = asm.GetType("KbHook")!.GetField("V")!;
        var outW = new Capped();
        var old = Console.Out;
        Console.SetOut(outW);
        string? exc = null;
        try
        {
            var entry = asm.EntryPoint!;
            entry.Invoke(null, entry.GetParameters().Length == 0 ? null : new object[] { Array.Empty<string>() });
            asm.GetType("KbCheck")?.GetMethod("Run")!.Invoke(null, null);
        }
        catch (TargetInvocationException t) { exc = Describe(t.InnerException!); }
        catch (Exception e) { exc = Describe(e); }
        finally { Console.SetOut(old); }
        return Json(new Dictionary<string, object?>
        {
            ["kind"] = "run", ["out"] = outW.ToString(), ["exc"] = exc, ["check"] = exc == null ? (string?)hook.GetValue(null) : null,
        });
    }

    // Semantic allowlist (the real barrier; the page-side regex is only a fast first pass):
    // learner code may only touch its own types and a classroom subset of System.
    static readonly HashSet<string> OkNs = new() { "", "System", "System.Collections", "System.Collections.Generic", "System.Linq", "System.Text" };
    static readonly HashSet<string> BadTypes = new()
    {
        "System.Type", "System.Activator", "System.Environment", "System.AppDomain", "System.AppContext", "System.GC", "System.Delegate", "System.MulticastDelegate",
        "System.RuntimeTypeHandle", "System.RuntimeMethodHandle", "System.RuntimeFieldHandle", "System.TypedReference", "System.ArgIterator", "System.Buffer",
        "System.ModuleHandle", "System.IntPtr", "System.UIntPtr", "System.Runtime.CompilerServices.Unsafe",
    };
    static readonly HashSet<string> BadConsole = new() { "SetOut", "SetIn", "SetError", "OpenStandardInput", "OpenStandardOutput", "OpenStandardError", "Out", "In", "Error" };

    static string Ns(ITypeSymbol t)
    {
        while (t.ContainingType != null) t = t.ContainingType;
        return t.ContainingNamespace?.ToDisplayString() is { } n && n != "<global namespace>" ? n : "";
    }
    static bool BadType(ITypeSymbol? t)
    {
        if (t == null) return false;
        if (t is IArrayTypeSymbol a) return BadType(a.ElementType);
        if (t is IPointerTypeSymbol or IFunctionPointerTypeSymbol || t.TypeKind == TypeKind.Dynamic) return true;
        if (t is INamedTypeSymbol nt && nt.TypeArguments.Any(BadType)) return true;
        if (t.TypeKind is TypeKind.TypeParameter or TypeKind.Error) return false;
        if (t.Locations.Any(l => l.IsInSource)) return false;
        return !OkNs.Contains(Ns(t)) || BadTypes.Contains(t.OriginalDefinition.ToDisplayString());
    }
    static bool BadSymbol(ISymbol s) => s switch
    {
        ITypeSymbol t => BadType(t),
        IMethodSymbol m => (m.Name == "GetType" && m.ContainingType.SpecialType == SpecialType.System_Object) || BadType(m.ContainingType) || BadType(m.ReturnType)
            || (m.ContainingType.ToDisplayString() == "System.Console" && BadConsole.Contains(m.Name)),
        IPropertySymbol p => BadType(p.ContainingType) || BadType(p.Type) || (p.ContainingType.ToDisplayString() == "System.Console" && BadConsole.Contains(p.Name)),
        IFieldSymbol f => BadType(f.ContainingType) || BadType(f.Type),
        IEventSymbol e => BadType(e.ContainingType),
        INamespaceSymbol ns => !OkNs.Contains(ns.ToDisplayString() is var d && d == "<global namespace>" ? "" : d) && !OkNs.Any(o => o.StartsWith(ns.ToDisplayString() + ".")),
        _ => false,
    };
    static SyntaxNode? Forbidden(CSharpCompilation comp)
    {
        foreach (var tree in comp.SyntaxTrees.Where(t => t.FilePath == "Program.cs" || t.FilePath == "Check.cs"))
        {
            var model = comp.GetSemanticModel(tree);
            foreach (var n in tree.GetRoot().DescendantNodes())
            {
                if (n is TypeOfExpressionSyntax or RefTypeExpressionSyntax or RefValueExpressionSyntax or MakeRefExpressionSyntax
                    or UnsafeStatementSyntax or FixedStatementSyntax or StackAllocArrayCreationExpressionSyntax or FunctionPointerTypeSyntax) return n;
                if (n is AttributeSyntax) return n;
                if (n is UsingDirectiveSyntax u && u.Name != null && model.GetSymbolInfo(u.Name).Symbol is { } us && BadSymbol(us)) return n;
                if (n is SimpleNameSyntax or ObjectCreationExpressionSyntax or ImplicitObjectCreationExpressionSyntax or ElementAccessExpressionSyntax or InvocationExpressionSyntax)
                {
                    var si = model.GetSymbolInfo(n);
                    if (si.Symbol is { } sym ? BadSymbol(sym) : si.CandidateSymbols.Any(BadSymbol)) return n;
                }
                if (n is ExpressionSyntax ex && n is not (SimpleNameSyntax or QualifiedNameSyntax) && BadType(model.GetTypeInfo(ex).Type)) return n;
            }
        }
        return null;
    }

    // Tiny JSON writer (strings, ints, bools, null): keeps System.Text.Json and its dependencies out of the download.
    static string Json(Dictionary<string, object?> d)
    {
        var sb = new StringBuilder("{");
        foreach (var (k, v) in d)
        {
            if (sb.Length > 1) sb.Append(',');
            Str(sb, k); sb.Append(':');
            switch (v)
            {
                case null: sb.Append("null"); break;
                case bool b: sb.Append(b ? "true" : "false"); break;
                case int i: sb.Append(i.ToString(CultureInfo.InvariantCulture)); break;
                default: Str(sb, v.ToString()!); break;
            }
        }
        return sb.Append('}').ToString();
    }
    static void Str(StringBuilder sb, string s)
    {
        sb.Append('"');
        foreach (var c in s)
        {
            if (c == '"') sb.Append("\\\"");
            else if (c == '\\') sb.Append("\\\\");
            else if (c < ' ' || c is '\u2028' or '\u2029') sb.Append("\\u").Append(((int)c).ToString("x4"));
            else sb.Append(c);
        }
        sb.Append('"');
    }

    static string Describe(Exception e) => e is TooMuch ? "KbTooMuch" : e.GetType().FullName + ": " + e.Message;
}
