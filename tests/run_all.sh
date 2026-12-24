#!/usr/bin/env bash
# Run every Pinbin test, measure coverage, and fail if coverage drops below tests/coverage_min.json.
#
# Usage:
#   tests/run_all.sh              run all tests
#   tests/run_all.sh --raise-min  run all tests, then raise the minimums to the new coverage
#
# Needs: Python with requirements-dev.txt, Node 22 or later, and Chromium or Chrome.
# Set PYTHON to choose the Python interpreter (default: python3).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
PY="${PYTHON:-python3}"
RAISE_MIN=0
[[ "${1:-}" == "--raise-min" ]] && RAISE_MIN=1

WORK="$(mktemp -d "${TMPDIR:-/tmp}/pinbin-tests.XXXXXX")"
SERVER_PID=""
cleanup() {
  if [[ -n "$SERVER_PID" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill -TERM "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$WORK"
}
trap cleanup EXIT

export COVERAGE_RCFILE="$ROOT/tests/coveragerc"
export COVERAGE_FILE="$WORK/.coverage"
step() { printf '\n=== %s ===\n' "$1"; }

step "1. Syntax check"
"$PY" -m py_compile app/*.py pinbin/*.py tests/*.py tests/new/*.py
find app/static/js pinbin -name '*.js' -print0 | xargs -0 -n1 node --check

step "2. Python tests"
"$PY" -m coverage run -m pytest -q -p no:cacheprovider tests

step "3. Node tests"
mkdir -p "$WORK/js-node" "$WORK/js-browser"
for f in tests/test_*.mjs; do
  # Browser tests need the test server: they run in step 4.
  [[ "$f" == tests/test_ui_browser.mjs || "$f" == tests/test_ui_audit.mjs ]] && continue
  echo "node $f"
  NODE_V8_COVERAGE="$WORK/js-node" node "$f" > "$WORK/node.log" 2>&1 || { cat "$WORK/node.log"; exit 1; }
done
echo "new Pinbin: records, saving, projects, the agent's data, names, drawings, layouts"
NODE_V8_COVERAGE="$WORK/js-node" PYTHON="$PY" node --test $(grep -LE "(browser|ways).mjs" tests/new/*.test.mjs) docs/design/demos/directions/*.test.mjs > "$WORK/node.log" 2>&1 || { cat "$WORK/node.log"; exit 1; }

step "4. Browser test (test server with fixed test data)"
PORT="$("$PY" -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
URL="http://127.0.0.1:$PORT"
mkdir -p "$WORK/data"
LOCAL_DEV_MODE=1 MCP_ENABLED=1 DATA_DIR="$WORK/data" SEED_FILE="$WORK/no-seed.json" \
  "$PY" -m coverage run -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port "$PORT" \
  > "$WORK/server.log" 2>&1 &
SERVER_PID=$!
for _ in $(seq 60); do
  curl -fs -o /dev/null "$URL/healthz" && break
  sleep 0.5
done
curl -fs -o /dev/null "$URL/healthz" || { cat "$WORK/server.log"; echo "Test server did not start."; exit 1; }
"$PY" tests/ui_fixture.py "$URL" > /dev/null
PINBIN_TEST_URL="$URL" PINBIN_COVERAGE_DIR="$WORK/js-browser" node tests/test_ui_browser.mjs
step "4b. UI/UX audit (every screen, 3 sizes, light and dark)"
PINBIN_TEST_URL="$URL" PINBIN_COVERAGE_DIR="$WORK/js-browser" node tests/test_ui_audit.mjs
kill -TERM "$SERVER_PID"
wait "$SERVER_PID" 2>/dev/null || true
SERVER_PID=""
step "4c. The new page on a desktop and a phone, with its audit"
export PYTHON="$PY" PINBIN_COVERAGE_DIR="$WORK/js-browser"
node --test --test-concurrency=3 $(grep -lE "(browser|ways).mjs" tests/new/*.test.mjs) # A new file is part of the run by itself

step "5. Coverage"
read -r PY_MIN JS_MIN < <("$PY" -c 'import json; m=json.load(open("tests/coverage_min.json")); print(m["python"], m["javascript"])')
"$PY" -m coverage combine -q
"$PY" -m coverage report | tail -n 25
PY_NOW="$("$PY" -m coverage report --format=total --precision=1)"
node tests/js_coverage.mjs "$WORK/js-node" "$WORK/js-browser" > "$WORK/js-cov.txt"
cat "$WORK/js-cov.txt"
JS_NOW="$(tail -n 1 "$WORK/js-cov.txt" | sed -E 's/^TOTAL ([0-9.]+)%.*/\1/')"

echo
echo "Python coverage:     $PY_NOW% (minimum $PY_MIN%)"
echo "JavaScript coverage: $JS_NOW% (minimum $JS_MIN%)"

if [[ "$RAISE_MIN" == 1 ]]; then
  "$PY" - "$PY_NOW" "$JS_NOW" <<'PYEOF'
import json, math, sys
path = "tests/coverage_min.json"
cur = json.load(open(path))
# Whole percent, so a small difference between Python or Node versions does not fail the run.
new = {"python": math.floor(float(sys.argv[1])), "javascript": math.floor(float(sys.argv[2]))}
out = {k: max(cur[k], new[k]) for k in cur}
json.dump(out, open(path, "w"), indent=2)
open(path, "a").write("\n")
print(f"Minimums are now: {out}")
PYEOF
fi

FAIL=0
awk -v a="$PY_NOW" -v b="$PY_MIN" 'BEGIN { exit !(a + 0 < b + 0) }' && { echo "FAIL: Python coverage went down."; FAIL=1; }
awk -v a="$JS_NOW" -v b="$JS_MIN" 'BEGIN { exit !(a + 0 < b + 0) }' && { echo "FAIL: JavaScript coverage went down."; FAIL=1; }
[[ "$FAIL" == 0 ]] && echo "All tests passed."
exit "$FAIL"
