#!/usr/bin/env bash
# Builds an older tagged version of the site into dist/<tag>/ so it stays available,
# e.g. https://<owner>.github.io/kitchen-planner/v1/
# It gets its own browser storage, so it never touches projects saved by the current version.
set -euo pipefail
TAG="$1"
ROOT="$(pwd)"
WT="$(mktemp -d)"
git worktree add --detach "$WT" "$TAG"
cd "$WT"
sed -i "s/createStore('kitchen-planner', 'kv')/createStore('kitchen-planner-$TAG', 'kv')/; s/'kp:/'kp-$TAG:/g" src/lib/storage.ts
npm ci --no-audit --no-fund
npx vite build --outDir "$ROOT/dist/$TAG" --emptyOutDir
cd "$ROOT"
git worktree remove --force "$WT"
