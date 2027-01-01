#!/usr/bin/env bash
# Builds a self-contained release folder and tarball for deploy/setup.sh: the Next.js standalone server, static
# assets, migrations, the deploy scripts, bundled ops scripts and a Node runtime (no npm needed on the server).
#   bash scripts/build-release.sh [out-dir]      → <out-dir>/gi-release.tar.gz
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-/tmp/gi-build}"
REL="$OUT/gi-release"
NODE_VERSION="${NODE_VERSION:-$(node -v)}"
cd "$ROOT"

echo "==> next build"
rm -rf .next
npx next build

echo "==> assemble $REL"
rm -rf "$REL"; mkdir -p "$REL"
cp -a .next/standalone/. "$REL/"
mkdir -p "$REL/.next"; cp -a .next/static "$REL/.next/static"
cp -a public "$REL/public"
cp -a drizzle deploy "$REL/"
rm -f "$REL/.env" "$REL/.env.local"

echo "==> bundle ops scripts"
mkdir -p "$REL/ops"
BANNER="import { createRequire } from 'module'; const require = createRequire(import.meta.url);"
for s in migrate seed create-user starter-content load-country-drafts jobs; do
  npx esbuild "scripts/$s.ts" --bundle --platform=node --format=esm --target=node22 --banner:js="$BANNER" \
    --alias:@=./src --define:process.env.NEXT_RUNTIME='"nodejs"' --external:pg-native --external:@node-rs/argon2 --outfile="$REL/ops/$s.mjs" --log-level=warning
done

echo "==> node runtime $NODE_VERSION"
CACHE="$OUT/node-$NODE_VERSION-linux-x64.tar.xz"
[ -f "$CACHE" ] || curl -fsSL "https://nodejs.org/dist/$NODE_VERSION/node-$NODE_VERSION-linux-x64.tar.xz" -o "$CACHE"
mkdir -p "$REL/node"; tar -xJf "$CACHE" -C "$REL/node" --strip-components=1 "node-$NODE_VERSION-linux-x64/bin/node"

echo "==> pack"
tar -czf "$OUT/gi-release.tar.gz" -C "$OUT" gi-release
sha256sum "$OUT/gi-release.tar.gz"
