#!/usr/bin/env bash
# Runs every test, and fails if less of the code runs than tests/coverage_min.json says.
#   tests/run_all.sh              run all tests
#   tests/run_all.sh --raise-min  run all tests, then raise the minimums to the new coverage
# Needs: Python with requirements-dev.txt, Node 22 or later, g++, and Chromium or Chrome.
# PYTHON and CHROMIUM_BIN can name other programs. BROWSERS is the number of browsers at the same time (3).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

export PYTHON="${PYTHON:-python3}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/pinbin-tests.XXXXXX")"
JOB=
# When somebody stops this script, the tests that run stop too
trap '[ -z "$JOB" ] || kill -- "-$JOB" 2> /dev/null || true; rm -rf "$WORK"' EXIT
export COVERAGE_FILE="$WORK/.coverage"
mkdir "$WORK/js"
step() { printf '\n=== %s ===\n' "$1"; }
# Shows the last lines when all is well, and everything when a test fails
quiet() {
  local ok=0
  set -m; "$@" > "$WORK/log" 2>&1 < /dev/null & JOB=$!; set +m # With a process group of its own
  wait "$JOB" || ok=$?
  JOB=
  if [ "$ok" = 0 ]; then tail -n 8 "$WORK/log"; else cat "$WORK/log"; exit 1; fi
}

step "Python"
"$PYTHON" -m coverage run -m pytest -q
step "JavaScript"
NODE_V8_COVERAGE="$WORK/js" quiet npm run --silent test:js
step "Browser: every page and every way, on a desktop and a phone"
PINBIN_COVERAGE_DIR="$WORK/js" quiet npm run --silent test:browser

step "Coverage"
"$PYTHON" -m coverage combine -q
"$PYTHON" -m coverage report
node tests/js_coverage.mjs "$WORK/js" | tee "$WORK/js.txt"
"$PYTHON" tests/coverage_min.py "$("$PYTHON" -m coverage report --format=total --precision=1)" "$(sed -nE 's/^TOTAL ([0-9.]+)%.*/\1/p' "$WORK/js.txt")" "$@"
echo "All tests passed."
