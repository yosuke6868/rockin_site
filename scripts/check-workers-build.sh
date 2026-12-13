#!/usr/bin/env bash
set -euo pipefail

if (( $# > 1 )); then
  printf 'Usage: bash scripts/check-workers-build.sh [git-ref]\n' >&2
  exit 2
fi

repo=$(git rev-parse --show-toplevel)
sha=$(git -C "$repo" rev-parse --verify --end-of-options "${1:-HEAD}^{commit}")
config_blob=$(git -C "$repo" rev-parse --verify "$sha:wrangler.json")
commit_time=$(git -C "$repo" show -s --format=%cI "$sha")
tmp=$(mktemp -d "${TMPDIR:-/tmp}/mentor-desk-build.XXXXXXXX")
checkout="$tmp/checkout"
cleanup() {
  if [[ -e "$checkout/.git" ]]; then
    git -C "$repo" worktree remove --force "$checkout" || return
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
git -C "$repo" worktree add --quiet --detach "$checkout" "$sha"

(
  cd "$checkout"
  unset CLOUDFLARE_ENV WRANGLER_CI_OVERRIDE_NAME
  export CI=true WORKERS_CI=1 WORKERS_CI_COMMIT_SHA="$sha" WRANGLER_SEND_METRICS=false
  printf 'Commit: %s\nWrangler config blob: %s\nNode.js: %s\nnpm: %s\n' \
    "$sha" "$config_blob" "$(node --version)" "$(npm --version)"

  wrangler=(npm exec --yes --package=wrangler@4.170.0 -- wrangler)
  "${wrangler[@]}" deploy --dry-run --config wrangler.json --outdir "$tmp/bundle"

  entry=$(node -p "require('./wrangler.json').main")
  if [[ "$entry" == retired-worker.mjs ]]; then
    test -s "$tmp/bundle/retired-worker.js"
    test ! -e build-commit.generated.mjs
    printf 'Retired Worker bundle verified. No upload performed.\n'
    exit 0
  fi

  node --input-type=module - "$sha" "$commit_time" <<'NODE'
import assert from 'node:assert/strict';
import metadata from './build-commit.generated.mjs';

const [, , sha, commitTime] = process.argv;
assert.equal(metadata.sha, sha, 'Generated commit SHA differs from the checked out commit');
assert.equal(metadata.committedAt, new Date(commitTime).toISOString(), 'Generated commit time differs from Git');
console.log('Build commit metadata verified. No upload performed.');
NODE
)
