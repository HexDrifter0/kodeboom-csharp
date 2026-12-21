// Drops framework assemblies Roslyn and the learner code never use (XML, data, networking, crypto...),
// from both the boot list inside dotnet.js and the folder. Untrimmed publish is ~35 MB; trimming
// needs more RAM than our build box has, so we prune by name instead. The full test suite runs on the result.
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
const DIR = 'public/dotnet/_framework/';
const DROP = [
  /^Microsoft\.(VisualBasic|CSharp|Win32\.Registry)/, /^System\.(Private\.)?Xml/, /^System\.Data/, /^System\.Net\b/, /^System\.Security\.(Cryptography|AccessControl|Claims|Principal|SecureString)/,
  /^System\.Private\.DataContractSerialization/, /^System\.Runtime\.Serialization/, /^System\.Drawing/, /^System\.ServiceModel/, /^System\.ServiceProcess/, /^System\.Web/,
  /^System\.Windows/, /^WindowsBase/, /^System\.Transactions/, /^System\.Formats\./, /^System\.IO\.(Compression|Pipes|Pipelines|FileSystem\.(Watcher|DriveInfo|AccessControl)|IsolatedStorage|MemoryMappedFiles)/,
  /^System\.Linq\.(Parallel|Queryable|AsyncEnumerable|Expressions)/, /^System\.ComponentModel\.(Annotations|DataAnnotations|TypeConverter|EventBasedAsync)/,
  /^System\.Threading\.(Tasks\.Dataflow|Channels|AccessControl)/, /^System\.Diagnostics\.(Process|TraceSource|TextWriterTraceListener|FileVersionInfo)/, /^System\.Configuration/,
  /^System\.Resources\.Writer/, /^System\.Reflection\.(Emit|DispatchProxy)/, /^System\.Dynamic\.Runtime/, /^System\.(Diagnostics\.DiagnosticSource)$/, /^System\.Text\.(Json|Encodings\.Web|Encoding\.CodePages)/,
];
// needed after all (found by the tests: Roslyn or the engine load them)
const KEEP = new Set(['System.Security.Cryptography', 'System.Security.Cryptography.Primitives', 'System.Security.Cryptography.Algorithms', 'System.Xml.XDocument', 'System.Private.Xml.Linq', 'System.Private.Xml', 'System.Xml.Linq', 'System.Xml.ReaderWriter', 'System.IO.MemoryMappedFiles']);
const js = readFileSync(DIR + 'dotnet.js', 'utf8');
let removed = 0;
const out = js.replace(/,?\s*\{\s*"virtualPath": "([^"]+)\.wasm",\s*"name": "([^"]+)",\s*"hash": "[^"]+",\s*"cache": "[^"]+"\s*\}/g, (m, vp, name) => {
  if (KEEP.has(vp) || !DROP.some((r) => r.test(vp))) return m;
  try { unlinkSync(DIR + name); } catch { /* already gone */ }
  removed++;
  return '';
});
// a dropped first element leaves "[," behind
writeFileSync(DIR + 'dotnet.js', out.replace(/\[\s*,/g, '['));
console.log(`pruned ${removed} assemblies`);
