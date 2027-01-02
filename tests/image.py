"""Starts a finished image like compose.yaml does, and uses it: a plan, a picture, a backup, a restore and a restart.
Usage: python tests/image.py IMAGE NUMBER [short]. short: only the start, for an image of another kind of computer, which is slow here. Needs Docker, and no packages."""

import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

EXAMPLES = Path(__file__).parents[1] / "pinbin" / "examples"
SAFE = ["--read-only", "--tmpfs", "/tmp", "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true", "--user", f"{os.getuid()}:{os.getgid()}"]
started = []


def docker(*args, ok=True):
    r = subprocess.run(["docker", *args], capture_output=True, text=True, timeout=120)
    if ok and r.returncode:
        raise SystemExit(f"docker {args[0]} failed: {r.stdout}{r.stderr}")
    return r.stdout  # Docker writes its warnings to stderr


def logs(c):
    r = subprocess.run(["docker", "logs", c], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=120)
    return r.stdout


def start(image, data, *more):
    c = docker("run", "-d", *SAFE, *more, "-p", "127.0.0.1::8080", "-v", f"{data}:/data", image).strip()
    started.append(c)
    return c


def running(c):
    """Its address, when it answers."""
    for _ in range(240):
        if docker("inspect", "-f", "{{.State.Running}}", c).strip() != "true":
            raise SystemExit("It stopped: " + logs(c))
        try:
            at = "http://" + docker("port", c, "8080").split()[0]
            send(at, "/healthz")
            return at
        except (OSError, IndexError):
            time.sleep(.5)
    raise SystemExit("It does not answer: " + logs(c))


def stopped(c, says):
    """It must refuse to run, and say why."""
    for _ in range(120):
        if docker("inspect", "-f", "{{.State.Running}}", c).strip() != "true":
            assert says in logs(c), logs(c)
            return
        time.sleep(.5)
    raise SystemExit(f"It runs, but it must stop: {says}")


def send(at, path, body=None):
    data = body if body is None or isinstance(body, bytes) else json.dumps(body).encode()
    kind = "application/zip" if isinstance(body, bytes) else "application/json"
    with urllib.request.urlopen(urllib.request.Request(at + path, data, {"Content-Type": kind}), timeout=180) as r:
        return r.read()


def agent(at, method, **params):
    return json.loads(send(at, "/mcp", {"jsonrpc": "2.0", "id": 1, "method": method, "params": params}))["result"]


def use(at, tool, **args):
    r = agent(at, "tools/call", name=tool, arguments=args)
    assert not r["isError"], r["content"][0]["text"]
    return r["content"]


def records(at):
    return {k: v for k, v in json.loads(send(at, "/api/workshop")).items() if k != "version"}


def main(image, number, short=False):
    with tempfile.TemporaryDirectory() as d:
        folders = [Path(d) / n for n in ("first", "second", "closed")]
        for f in folders:
            f.mkdir()
        first, second, closed = folders
        one = start(image, first, "-e", "PINBIN_OPEN=1")
        at = running(one)
        assert agent(at, "initialize", protocolVersion="2025-11-25", capabilities={}, clientInfo={"name": "test", "version": "1"})["serverInfo"]["version"] == number
        assert not any(records(at).values()), "A new Pinbin must be empty"
        print("It starts, it is empty, and its number is right.", flush=True)
        if short:
            return
        stopped(start(image, closed), "Nothing protects this Pinbin")
        print("Without a sign-in, it does not start.", flush=True)

        for name in ("solder", "part"):
            use(at, "change", ref=f"image-test-{name}", message="Test of the image", actions=json.loads((EXAMPLES / f"{name}.json").read_text("utf-8")))
        was = records(at)
        assert was["project"][0]["plan"], "No layout"
        ids = [p["id"] for p in was["part"] if p.get("newshape")]
        assert ids and [c["type"] for c in use(at, "read", ids=ids, pictures=True)].count("image"), "No picture of the model"
        print("It plans a project and draws a model.", flush=True)

        copy = send(at, "/api/backup")
        other = running(start(image, second, "-e", "PINBIN_OPEN=1"))
        send(other, f"/api/restore/{json.loads(send(other, '/api/restore', copy))['id']}", b"")
        assert records(other) == was, "The restored records are different"
        print("A new Pinbin takes the backup, and every record is the same.", flush=True)

        docker("restart", one)
        assert records(running(one)) == was, "The records are different after a restart"
        docker("stop", one)
        db = sqlite3.connect(first / "pinbin.db")
        db.execute("PRAGMA user_version = 1000")
        db.close()
        stopped(start(image, first, "-e", "PINBIN_OPEN=1"), "A newer Pinbin")
        print("The records stay after a restart. Records of a newer Pinbin stay closed.", flush=True)


if __name__ == "__main__":
    try:
        main(sys.argv[1], sys.argv[2], sys.argv[3:] == ["short"])
    finally:
        for c in started:
            docker("rm", "-f", c, ok=False)
    print("The image passed.")
