"""Runs the page's own code on the server, so that the agent and the person read the same steps, checks and layout."""

import hashlib
import json
import os
import subprocess
import tempfile
import threading
from collections import OrderedDict
from pathlib import Path

WORKER = Path(__file__).parent / "node" / "worker.js"
LONGEST = 75  # Seconds. Cloudflare waits 100.
CACHE_ITEMS = 64
CACHE_BYTES = 4 * 1024 * 1024
PICTURE_ITEMS = 4
PICTURE_BYTES = 6 * 1024 * 1024


def _home():
    """A user of a container is often only a number, without a home folder. Then the package for pictures of a 3D model does not start."""
    home = os.path.expanduser("~")
    return home if os.path.isabs(home) else tempfile.gettempdir()


class Trouble(Exception):
    """The engine did not answer. Nothing was saved."""


class TimedOut(Trouble):
    """The planner took too long. Nothing was saved."""


class Engine:
    def __init__(self, node=None, longest=LONGEST, max_items=CACHE_ITEMS, max_bytes=CACHE_BYTES, picture_items=PICTURE_ITEMS, picture_bytes=PICTURE_BYTES):
        self.node, self.longest = node or os.environ.get("PINBIN_NODE", "node"), longest
        self._one = threading.Lock()  # One at a time: a search uses a whole processor
        self._known = OrderedDict()  # The last answers, so that a change right after its try is immediate
        self._pictures = OrderedDict()  # Pictures are large, so they stay out of the main cache
        self._max_items, self._max_bytes = max_items, max_bytes
        self._pic_items, self._pic_bytes = picture_items, picture_bytes

    def ask(self, job):
        raw = json.dumps(job, ensure_ascii=False, sort_keys=True).encode()
        key = hashlib.sha256(raw).digest()
        is_picture = isinstance(job, dict) and job.get("do") == "picture"
        cache, limit_items, limit_bytes = (self._pictures, self._pic_items, self._pic_bytes) if is_picture else (self._known, self._max_items, self._max_bytes)
        with self._one:
            if key in cache:
                cache.move_to_end(key)
                out = cache[key]
            else:
                out = self._run(raw)
                if limit_items > 0 and len(out) <= limit_bytes:
                    cache[key] = out
                    cache.move_to_end(key)
                    total = sum(len(v) for v in cache.values())
                    while len(cache) > limit_items or total > limit_bytes:
                        _, old = cache.popitem(last=False)
                        total -= len(old)
            return json.loads(out)

    def _run(self, raw):
        try:
            r = subprocess.run([self.node, "--max-old-space-size=192", str(WORKER)], input=raw, capture_output=True,
                               timeout=self.longest, env={"PATH": os.environ.get("PATH", ""), "HOME": _home()})
        except subprocess.TimeoutExpired:
            raise TimedOut("The planner took too long, so nothing was saved. Use fewer parts, or try again.") from None
        except OSError as e:
            raise Trouble(f"The planner does not start: {e}") from None
        if r.stderr:
            print(r.stderr.decode(errors="replace")[-2000:], flush=True)
        if r.returncode or not r.stdout:
            raise Trouble("The planner stopped with an error, so nothing was saved. The log of the server has the reason.")
        return r.stdout
