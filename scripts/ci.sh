#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

npm run typecheck
npm test
npm run build
node audit.mjs --help

if ! command -v gitleaks >/dev/null; then
  echo "gitleaks is not installed, so the secret scan cannot run." >&2
  echo "Install it from https://github.com/gitleaks/gitleaks and run this script again." >&2
  exit 1
fi
gitleaks git --no-banner --redact .
