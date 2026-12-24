"""Runs the page's own code on the server, so that the agent and the person read the same steps, checks and layout."""

import hashlib
import json
import os
import subprocess
import threading
from collections import OrderedDict
from pathlib import Path

WORKER = Path(__file__).parent / "node" / "worker.js"
LONGEST = 75  # Seconds. Cloudflare waits 100.


class Trouble(Exception):
    """The engine did not answer. Nothing was saved."""


class Engine:
    def __init__(self, node=None, longest=LONGEST):
        self.node, self.longest = node or os.environ.get("PINBIN_NODE", "node"), longest
        self._one = threading.Lock()  # One at a time: a search uses a whole processor
        self._known = OrderedDict()  # The last answers, so that a change right after its try is immediate

    def ask(self, job):
        raw = json.dumps(job, ensure_ascii=False, sort_keys=True).encode()
        key = hashlib.sha256(raw).digest()
        with self._one:
            if key not in self._known:
                self._known[key] = self._run(raw)
                while len(self._known) > 8:
                    self._known.popitem(last=False)
            self._known.move_to_end(key)
            return json.loads(self._known[key])

    def _run(self, raw):
        try:
            r = subprocess.run([self.node, "--max-old-space-size=192", str(WORKER)], input=raw, capture_output=True,
                               timeout=self.longest, env={"PATH": os.environ.get("PATH", "")})
        except subprocess.TimeoutExpired:
            raise Trouble("The planner took too long, so nothing was saved. Use fewer parts, or try again.") from None
        except OSError as e:
            raise Trouble(f"The planner does not start: {e}") from None
        if r.returncode or not r.stdout:
            print(r.stderr.decode(errors="replace")[-2000:], flush=True)
            raise Trouble("The planner stopped with an error, so nothing was saved. The log of the server has the reason.")
        return r.stdout
