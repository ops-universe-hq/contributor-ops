#!/usr/bin/env bash
# Use a temporary copy so the GitHub Pages build keeps its project base.
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci
stage=$(mktemp -d ./cloudflare-site.XXXXXX)
trap 'rm -rf "$stage"' EXIT
cp -R apps/site/. "$stage/"
cd "$stage"
sed -i 's|https://ops-universe-hq.github.io/contributor-ops/|https://contributor-ops.ankit-parekh.dev/|g' index.html public/{robots.txt,sitemap.xml} src/{components/RouteMeta.tsx,lib/campaigns.ts,pages/RecruiterBrief.tsx}
sed -i 's|"/contributor-ops/|"/|g' index.html public/site.webmanifest vite.config.ts
npm run build
grep -q 'href="https://contributor-ops.ankit-parekh.dev/"' dist/index.html
grep -q 'src="/assets/' dist/index.html
mkdir -p ../apps/site/dist
cp -R dist/. ../apps/site/dist/
