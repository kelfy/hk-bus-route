#!/usr/bin/env bash
# Manual live check; --save stages validated fixtures and records capture provenance.
set -euo pipefail
exec python3 "$(dirname "$0")/api_smoke.py" "$@"
