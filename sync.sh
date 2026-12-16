#!/usr/bin/env bash
# Publish local plugin changes: copy them from the Equicord checkout, commit and push.
set -euo pipefail
cd "$(dirname "$0")"

src="${EQUICORD_SRC:-$HOME/Projects/Equicord}/src/userplugins"
for dir in userplugins/*/; do
    name=$(basename "$dir")
    test -d "$src/$name"
    rm -rf "userplugins/$name"
    cp -rL "$src/$name" "userplugins/$name"
done

git add userplugins
if git diff --cached --quiet; then
    echo "No plugin changes."
    exit 0
fi
git commit -m "Update plugins"
git push origin main
