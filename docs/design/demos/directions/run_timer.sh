#!/bin/bash
# Runs the knob timer program on this computer with a pretend knob, button and screen. Needs g++.
set -e; cd "$(dirname "$0")"; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
grep -v '#include <Wire.h>' src/knob_timer/knob_timer.ino | sed 's/unsigned long/uint32_t/g; s/\blong\b/int32_t/g; s/%ld:%02ld/%d:%02d/' > "$D/body.inc"
g++ -std=c++17 -w -iquote "$D" -o "$D/t" knob_timer.test.cpp; "$D/t" half; "$D/t" stuck; "$D/t" no-screen
sed -i 's/PER_CLICK = 2;/PER_CLICK = 4;/' "$D/body.inc"; g++ -std=c++17 -w -iquote "$D" -o "$D/t4" knob_timer.test.cpp; "$D/t4"
