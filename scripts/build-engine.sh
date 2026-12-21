#!/bin/sh
# Rebuilds public/dotnet/ (the .NET WebAssembly runtime + Roslyn + engine/Program.cs) from source.
# Needs the .NET 10 SDK (no wasm-tools workload). Writes engine/engine.sha256 for verify-engine.
set -eu
cd "$(dirname "$0")/.."
REF=$(dirname "$(command -v dotnet)")/packs/Microsoft.NETCore.App.Ref
REF=$(ls -d "$REF"/10.* | sort -V | tail -1)/ref/net10.0
mkdir -p engine/refs
for a in System.Runtime System.Console System.Collections System.Linq System.Runtime.Extensions netstandard; do
  cp "$REF/$a.dll" engine/refs/
done
OUT=$(mktemp -d)
dotnet publish engine/Engine.csproj -c Release -o "$OUT"
rm -rf public/dotnet && mkdir -p public/dotnet
cp -r "$OUT/wwwroot/_framework" public/dotnet/
node scripts/prune-engine.mjs
rm -rf "$OUT" engine/bin engine/obj engine/refs
find public/dotnet -type f | sort | xargs sha256sum > engine/engine.sha256
echo "engine rebuilt: $(wc -l < engine/engine.sha256) files"
