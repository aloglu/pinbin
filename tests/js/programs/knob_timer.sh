#!/bin/bash
# run_timer.sh [program.ino] [1 if Pinbin added the light test]
# Runs the knob timer program on this computer with a pretend knob, button and screen. Needs g++.
set -e; P=$(realpath "${1:-$(dirname "$0")/../../../../pinbin/projects/knob_timer/knob_timer.ino}"); cd "$(dirname "$0")"; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
grep -v '#include <Wire.h>' "$P" | sed 's/unsigned long/uint32_t/g; s/\blong\b/int32_t/g; s/%ld:%02ld/%d:%02d/' > "$D/body.inc"
g++ -std=c++17 -w -DHELLO=${2:-0} -iquote "$D" -o "$D/t" knob_timer.test.cpp; "$D/t" half; "$D/t" stuck; "$D/t" no-screen
sed -i 's/PER_CLICK = 2;/PER_CLICK = 4;/' "$D/body.inc"; g++ -std=c++17 -w -DHELLO=${2:-0} -iquote "$D" -o "$D/t4" knob_timer.test.cpp; "$D/t4"
