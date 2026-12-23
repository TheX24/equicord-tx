#!/usr/bin/env bash
# Builds equicord/dist/desktop.asar: upstream Equicord plus the plugins in userplugins/.
set -euo pipefail
cd "$(dirname "$0")"

REPO="${REPO:-TheX24/equicord-tx}"
UPSTREAM=https://github.com/Equicord/Equicord
ref=$(cat upstream.txt 2>/dev/null || echo main)

rm -rf equicord
git init -q equicord
git -C equicord fetch -q --depth 1 "$UPSTREAM" "$ref"
git -C equicord checkout -q FETCH_HEAD
cp -r userplugins equicord/src/userplugins

# Turn our plugins on out of the box.
for entry in equicord/src/userplugins/*/index.ts*; do
    sed -i -E 's/^(    )name: "([A-Za-z]+)",$/\1name: "\2",\n\1enabledByDefault: true,/' "$entry"
    grep -q "enabledByDefault: true" "$entry" || { echo "could not enable $entry" >&2; exit 1; }
done

# The built-in updater compares this hash against this repo and downloads our releases.
hash=$(git rev-parse HEAD)
cd equicord
# Upstream sometimes bumps packageManager without refreshing the lockfile, which fails a frozen
# install. Ignore that pin; the dependencies stay frozen.
export pnpm_config_pm_on_fail=ignore
pnpm install --frozen-lockfile
EQUICORD_REMOTE="$REPO" EQUICORD_HASH="$hash" \
    node --require=./scripts/suppressExperimentalWarnings.js scripts/build/build.mjs --standalone
