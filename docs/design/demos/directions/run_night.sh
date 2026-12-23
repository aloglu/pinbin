#!/bin/bash
# run_night.sh program.ino SENSOR BUTTON LIGHT [1 if Pinbin added the light test] — runs the night light program on this computer with a pretend room, button and memory. Needs g++.
set -e; cd "$(dirname "$0")"; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
pin() { case $1 in A*) echo $((14 + ${1#A}));; *) echo "$1";; esac; }
grep -v '#include <EEPROM.h>' "$1" | sed 's/unsigned long/uint32_t/g; s/\blong\b/int32_t/g; s/\bint \(limit\|glow\|brightness\|b\|v\)\b/int16_t \1/g' > "$D/body.inc"
g++ -std=c++17 -w -DHELLO=${5:-0} -DP_SENSOR=$(pin "$2") -DP_BUTTON=$(pin "$3") -DP_LIGHT=$(pin "$4") -iquote "$D" -o "$D/t" night_light.test.cpp; "$D/t"
