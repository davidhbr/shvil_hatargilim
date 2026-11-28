#!/usr/bin/env bash
# Publishes the web game (PWA) to GitHub Pages: commit + push to davidhbr/shvil_hatargilim (main).
# Usage: ./publish.sh "message"   — remember to bump VERSION in sw.js so installed apps update.
set -euo pipefail
cd "$(dirname "$0")"
TOKEN_FILE="$HOME/.config/shvil/github_token"
git add -A
git diff --cached --quiet || git commit -q -m "${1:-Update game}"
git -c credential.helper= -c credential.helper="!f(){ echo username=x-access-token; echo password=\$(cat $TOKEN_FILE); }; f" \
  push -q origin main
echo "✔ Pushed — live in ~1 min at https://davidhbr.github.io/shvil_hatargilim/"
