#!/usr/bin/env bash
# Runs every test, and fails if less of the code runs than tests/coverage_min.json says.
#   tests/run_all.sh              run all tests
#   tests/run_all.sh --raise-min  run all tests, then raise the minimums to the new coverage
# Several computers can share the work, as on GitHub. Each writes its coverage into DIR, and one computer then joins them:
#   tests/run_all.sh --part code DIR   Python and JavaScript
#   tests/run_all.sh --part 3/10 DIR   the third of ten parts of the browser tests
#   tests/run_all.sh --join DIR        the coverage of all parts together
# Needs: Python with requirements-dev.txt, Node 22 or later with the packages of "npm ci", g++, and Chromium or Chrome.
# PYTHON and CHROMIUM_BIN can name other programs. BROWSERS is the number of browsers at the same time (3).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

WHAT=all DIR=
case "${1:-}" in
  --part) WHAT="$2" DIR="$(mkdir -p "$3" && cd "$3" && pwd)" ;;
  --join) WHAT=join DIR="$(cd "$2" && pwd)" ;;
esac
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

if [ "$WHAT" = all ] || [ "$WHAT" = code ]; then
  step "Python"
  "$PYTHON" -m coverage run -m pytest -q
  step "JavaScript"
  NODE_V8_COVERAGE="$WORK/js" quiet npm run --silent test:js
fi
if [ "$WHAT" != code ] && [ "$WHAT" != join ]; then
  step "Browser: every page and every way, on a desktop and a phone"
  [ "$WHAT" = all ] || export PART="$WHAT"
  PINBIN_COVERAGE_DIR="$WORK/js" quiet npm run --silent test:browser
  [ "$WHAT" = all ] || grep -E -A 2 '^    ok ' "$WORK/log" | grep -E '^    ok |duration_ms' || true # How long each test took: see tests/browser/part.mjs. A newer Node writes another format, and then there is no list
fi

if [ "$WHAT" != all ] && [ "$WHAT" != join ]; then
  "$PYTHON" -m coverage combine -q
  cp "$COVERAGE_FILE" "$DIR/.coverage.${WHAT/\//-}"
  node tests/js_coverage.mjs "$WORK/js" --save "$DIR/js-${WHAT/\//-}.json"
  echo "This part passed."
  exit
fi
step "Coverage"
if [ "$WHAT" = join ]; then
  of="$(ls "$DIR" | sed -nE 's/^js-1-([0-9]+)\.json$/\1/p')"
  for part in code $(seq -f "%g-${of:?part 1 is missing}" "$of"); do # A part that is missing must never look like a pass
    [ -s "$DIR/.coverage.$part" ] && [ -s "$DIR/js-$part.json" ] || { echo "Part $part is missing."; exit 1; }
  done
  "$PYTHON" -m coverage combine -q --keep "$DIR"
  cp "$DIR"/js-*.json "$WORK/js"
  set --
else
  "$PYTHON" -m coverage combine -q
fi
"$PYTHON" -m coverage report
node tests/js_coverage.mjs "$WORK/js" | tee "$WORK/js.txt"
"$PYTHON" tests/coverage_min.py "$("$PYTHON" -m coverage report --format=total --precision=1)" "$(sed -nE 's/^TOTAL ([0-9.]+)%.*/\1/p' "$WORK/js.txt")" "$@"
echo "All tests passed."
