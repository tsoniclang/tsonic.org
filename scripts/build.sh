#!/usr/bin/env bash
# Builds the site into public/. TSUMO is the folder of Tsumo.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tsumo="${TSUMO:-$root/../tsumo}"

if [[ ! -f "$tsumo/dist/engine/manifest.json" ]]; then
  echo "Tsumo is not built in $tsumo. Run npm run build there, or set TSUMO." >&2
  exit 1
fi

node "$tsumo/cli/tsumo.mjs" build --source "$root" --destination "$root/public"
