"""Compares the coverage with coverage_min.json. Usage: coverage_min.py PYTHON JAVASCRIPT [--raise-min]"""

import json
import sys
from pathlib import Path

FILE = Path(__file__).with_name("coverage_min.json")
least = json.loads(FILE.read_text())
now = {"python": float(sys.argv[1]), "javascript": float(sys.argv[2])}
print("\n".join(f"{k}: {now[k]}% (minimum {least[k]}%)" for k in least))
if low := [k for k in least if now[k] < least[k]]:
    sys.exit(f"The coverage went down: {', '.join(low)}.")
if "--raise-min" in sys.argv:  # Whole numbers, so that another version of Python or Node does not fail the run
    FILE.write_text(json.dumps({k: max(least[k], int(now[k])) for k in least}, indent=2) + "\n")
