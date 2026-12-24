#!/usr/bin/env bash
# Builds the site into public/, or into the folder that is given. TSUMO is the folder of Tsumo.
# handbook.commit gets the last commit of ../tsonic that changed the handbook.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tsumo="${TSUMO:-$root/../tsumo}"

if [[ ! -f "$tsumo/out/js/start.mjs" ]]; then
  echo "Tsumo is not built in $tsumo. Run npm run build there, or set TSUMO." >&2
  exit 1
fi

node "$tsumo/out/js/start.mjs" build --source "$root" --destination "${1:-$root/public}"

if [[ $# -eq 0 ]]; then
  commit="$(git -C "$root/../tsonic" log -1 --format=%H -- docs/handbook)"
  if [[ -n "$(git -C "$root/../tsonic" status --porcelain -- docs/handbook)" ]]; then commit="$commit with changes"; fi
  echo "$commit" > "$root/handbook.commit"
fi
