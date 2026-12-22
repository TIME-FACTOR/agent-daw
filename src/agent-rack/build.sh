#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
# Build Agent Rack Rust/WASM DSP engine and sync assets into Nota.App/Assets/AgentRack.
# [impl->req~ao-dec-1227~1]
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="${ROOT}/../managed/Nota.App/Assets/AgentRack"

echo "==> Building Agent Rack Rust/WASM DSP engine (release)..."
(cd "${ROOT}/engine-rs" && cargo build --target wasm32-unknown-unknown --release)

echo "==> Syncing Agent Rack UI & WASM assets -> ${OUT}..."
rm -rf "${OUT}"
mkdir -p "${OUT}/engine" "${OUT}/js"
cp "${ROOT}/ui/index.html" "${OUT}/index.html"
cp "${ROOT}/ui/styles.css" "${ROOT}/ui/shell.css" "${OUT}/"
cp "${ROOT}/ui/favicon.svg" "${OUT}/favicon.svg"
cp "${ROOT}/ui/THIRD_PARTY_NOTICES.txt" "${OUT}/THIRD_PARTY_NOTICES.txt"
cp "${ROOT}/ui/engine/worklet.js" "${OUT}/engine/worklet.js"
cp "${ROOT}/ui/js/"*.js "${OUT}/js/"
cp -R "${ROOT}/ui/kit" "${OUT}/kit"
cp "${ROOT}/engine-rs/target/wasm32-unknown-unknown/release/agent_rack_engine.wasm" "${OUT}/engine/agent-rack-engine.wasm"

echo "==> Agent Rack bundle size:"
du -sh "${OUT}"
ls -lh "${OUT}/engine/agent-rack-engine.wasm"
