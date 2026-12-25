"""The sign-in with passkeys, and the keys for agents.

A passkey is a pair of keys. The secret one never leaves the person's device, and Pinbin keeps only the public one. The device signs a
number that Pinbin made a moment ago, after a look at the face, the finger or the code of the device. The library webauthn checks this.
Of everything else that opens Pinbin (sessions, keys for agents, the code for the first passkey), only a hash is saved.
The file access.db is not in the backup, so a backup in the wrong hands opens nothing.
"""

import hashlib
import hmac
import json
import secrets
import sqlite3
import threading
import time
from pathlib import Path

from webauthn import (
    base64url_to_bytes, generate_authentication_options, generate_registration_options, options_to_json, verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import bytes_to_base64url
from webauthn.helpers.exceptions import WebAuthnException
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria, PublicKeyCredentialDescriptor, ResidentKeyRequirement, UserVerificationRequirement,
)

from .kinds import Invalid
from .log import Log
from .store import Missing

SCHEMA = """
CREATE TABLE IF NOT EXISTS person (id BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, public BLOB NOT NULL, count INTEGER NOT NULL, name TEXT NOT NULL, made INTEGER NOT NULL, used INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, passkey TEXT NOT NULL REFERENCES passkeys(id) ON DELETE CASCADE, used INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS agents (id INTEGER PRIMARY KEY AUTOINCREMENT, hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL, made INTEGER NOT NULL, used INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS allowed (agent INTEGER PRIMARY KEY REFERENCES agents(id) ON DELETE CASCADE, client TEXT NOT NULL, site TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tokens (hash TEXT PRIMARY KEY, agent INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE, refresh INTEGER NOT NULL, until INTEGER NOT NULL, used INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS secret (value BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS code (hash TEXT NOT NULL, until INTEGER NOT NULL, wrong INTEGER NOT NULL);
"""
MINUTE, DAY = 60, 86400
ASK = 5 * MINUTE  # How long the person has to answer their device
CODE = 10 * MINUTE  # How long a code works
TRIES = 10  # Wrong codes, and then the code is gone
STAY = 90 * DAY  # A device that did not open Pinbin for this long must sign in again
AGENT = "pinbin_"  # The start of each key for an agent, so that everybody sees what it is

WRONG_CODE = "This code is wrong or too old. Make a new one on the computer that runs Pinbin."


class Refused(Exception):
    """This does not open Pinbin. The message says why."""


def hashed(secret):
    """Each secret has at least 128 random bits, except the code. The code is gone after ten minutes."""
    return hashlib.sha256(secret.encode()).hexdigest()


class Keys:
    def __init__(self, path, url=""):
        """url: the address of this Pinbin. A passkey belongs to it, and works nowhere else."""
        self.url, self.host = url, url.split("://")[-1].split(":")[0]
        self._lock = threading.RLock()
        Path(path).touch(mode=0o600)
        self._db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self._db.execute("PRAGMA foreign_keys = ON")
        self._db.executescript(SCHEMA)
        self.log = Log(path)
        self._secret, self._used = secrets.token_bytes(32), {}  # For the numbers that a device signs. A new start of Pinbin makes the old ones worthless

    def _one(self, sql, *args):
        with self._lock:
            return self._db.execute(sql, args).fetchone()

    # ---- The number that a device signs. It names its own time, so nothing waits in memory, however often a stranger asks

    def _number(self):
        head = secrets.token_bytes(16) + int(time.time()).to_bytes(8)
        return head + hmac.digest(self._secret, head, "sha256")

    def _take(self, credential):
        """The number in an answer, if Pinbin made it a moment ago and nobody used it before."""
        try:
            number = base64url_to_bytes(json.loads(base64url_to_bytes(credential["response"]["clientDataJSON"]))["challenge"])
        except (KeyError, TypeError, ValueError, AttributeError, RecursionError):
            raise Refused("This is not an answer from a passkey.") from None
        now = time.time()
        if not hmac.compare_digest(hmac.digest(self._secret, number[:24], "sha256"), number[24:]) or now - int.from_bytes(number[16:24]) > ASK:
            raise Refused("This took too long. Try again.")
        with self._lock:
            self._used = {n: t for n, t in self._used.items() if now - t < 2 * ASK}
            if number in self._used:
                raise Refused("This answer was used before. Try again.")
            self._used[number] = now
        return number

    # ---- Passkeys

    def ready(self):
        """Is there a passkey?"""
        return bool(self._one("SELECT 1 FROM passkeys"))

    def ask(self):
        """What the browser needs for a sign-in"""
        return json.loads(options_to_json(generate_authentication_options(
            rp_id=self.host, challenge=self._number(), timeout=ASK * 1000, user_verification=UserVerificationRequirement.REQUIRED)))

    def sign_in(self, credential):
        """Checks the answer of the device, and returns a new session."""
        number = self._take(credential)
        row = self._one("SELECT id, public, count, name FROM passkeys WHERE id = ?", str(credential.get("id")))
        if not row:
            raise Refused("Pinbin does not know this passkey. Somebody removed it, or it belongs to another Pinbin.")
        try:
            done = verify_authentication_response(
                credential=credential, expected_challenge=number, expected_rp_id=self.host, expected_origin=self.url,
                credential_public_key=row[1], credential_current_sign_count=row[2], require_user_verification=True)
        except (WebAuthnException, ValueError, TypeError, KeyError):
            raise Refused("Pinbin could not check this passkey. Try again.") from None
        with self._lock:
            self._db.execute("UPDATE passkeys SET count = ?, used = ? WHERE id = ?", (done.new_sign_count, int(time.time()), row[0]))
            self.log.note("signed in", name=row[3])
            return self.start(row[0])

    def ask_new(self):
        """What the browser needs to make a passkey. A device that has one already says so."""
        with self._lock:
            person = self._one("SELECT id FROM person")
            if not person:
                person = [secrets.token_bytes(32)]
                self._db.execute("INSERT INTO person VALUES (?)", person)
            have = [PublicKeyCredentialDescriptor(id=base64url_to_bytes(i)) for i, in self._db.execute("SELECT id FROM passkeys")]
        return json.loads(options_to_json(generate_registration_options(
            rp_id=self.host, rp_name="Pinbin", user_id=person[0], user_name="Pinbin", user_display_name="Pinbin", challenge=self._number(), timeout=ASK * 1000,
            exclude_credentials=have, authenticator_selection=AuthenticatorSelectionCriteria(
                resident_key=ResidentKeyRequirement.REQUIRED, user_verification=UserVerificationRequirement.REQUIRED))))

    def add(self, credential, name):
        """Saves a new passkey, and returns its id."""
        number = self._take(credential)
        try:
            new = verify_registration_response(credential=credential, expected_challenge=number, expected_rp_id=self.host, expected_origin=self.url, require_user_verification=True)
        except (WebAuthnException, ValueError, TypeError, KeyError):
            raise Refused("Pinbin could not check this passkey. Try again.") from None
        id, now = bytes_to_base64url(new.credential_id), int(time.time())
        with self._lock:
            if self._one("SELECT 1 FROM passkeys WHERE id = ?", id):
                raise Refused("Pinbin has this passkey already.")
            self._db.execute("INSERT INTO passkeys VALUES (?, ?, ?, ?, ?, ?)", (id, new.credential_public_key, new.sign_count, _name(name), now, now))
            self.log.note("passkey added", name=_name(name))
        return id

    def rename(self, id, name):
        with self._lock:
            was, new = self._one("SELECT name FROM passkeys WHERE id = ?", id), _name(name)
            if not was:
                raise Missing("This passkey is gone already.")
            if was[0] != new:
                self._db.execute("UPDATE passkeys SET name = ? WHERE id = ?", (new, id))
                self.log.note("passkey renamed", was=was[0], name=new)

    def remove(self, id):
        """Every device that signed in with this passkey is out too."""
        with self._lock:
            was = self._one("SELECT name FROM passkeys WHERE id = ?", id)
            if not was:
                raise Missing("This passkey is gone already.")
            if self._one("SELECT count(*) FROM passkeys")[0] == 1:
                raise Invalid("This is your last passkey. Add another one first.")
            self._db.execute("DELETE FROM passkeys WHERE id = ?", (id,))
            self.log.note("passkey removed", name=was[0])

    # ---- Sessions: a device that signed in

    def start(self, passkey):
        """A new session. Only the device gets this secret."""
        new, now = secrets.token_urlsafe(32), int(time.time())
        with self._lock:
            self._db.execute("DELETE FROM sessions WHERE used < ?", (now - STAY,))
            self._db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (hashed(new), passkey, now))
        return new

    def session(self, token):
        """The passkey of an open session, or None."""
        row, now = self._one("SELECT passkey, used FROM sessions WHERE hash = ?", hashed(token)), int(time.time())
        if not row or row[1] < now - STAY:
            return None
        if row[1] < now - DAY:
            with self._lock:
                self._db.execute("UPDATE sessions SET used = ? WHERE hash = ?", (now, hashed(token)))
        return row[0]

    def sign_out(self, token):
        with self._lock:
            was = self._one("SELECT name FROM sessions JOIN passkeys ON passkey = id WHERE hash = ?", hashed(token))
            self._db.execute("DELETE FROM sessions WHERE hash = ?", (hashed(token),))
            if was:
                self.log.note("signed out", name=was[0])

    # ---- The code that makes a passkey without a sign-in. Only somebody who has the server can get one

    def new_code(self):
        code = f"{secrets.randbelow(10 ** 8):08}"
        with self._lock:
            self._db.execute("BEGIN IMMEDIATE")
            self._db.execute("DELETE FROM code")
            self._db.execute("INSERT INTO code VALUES (?, ?, 0)", (hashed(code), int(time.time()) + CODE))
            self._db.execute("COMMIT")
            self.log.note("code made")
        return code

    def check_code(self, code, use=False):
        """use: the code is gone after this"""
        code = "".join(c for c in str(code) if c in "0123456789")
        with self._lock:
            row = self._one("SELECT hash, until, wrong FROM code")
            good = row and row[1] >= time.time() and row[2] < TRIES and hmac.compare_digest(row[0], hashed(code))
            if not good:
                self._db.execute("UPDATE code SET wrong = wrong + 1")
                self.log.refused()
                raise Refused(WRONG_CODE)
            if use:
                self._db.execute("DELETE FROM code")

    # ---- Agents that the person allowed: see oauth.py

    def agent(self, key):
        """The name of the agent that has this key, or None."""
        now = int(time.time())
        row = self._one("SELECT a.id, a.used, a.name FROM agents a JOIN tokens t ON t.agent = a.id WHERE t.hash = ? AND NOT t.refresh AND t.until > ?", hashed(key), now)
        if row and row[1] < now - MINUTE:
            with self._lock:
                self._db.execute("UPDATE agents SET used = ? WHERE id = ?", (now, row[0]))
        return row and row[2]

    def secret(self):
        """For everything that Pinbin signs for an agent. It stays the same after a new start."""
        with self._lock:
            self._db.execute("INSERT INTO secret SELECT ? WHERE NOT EXISTS (SELECT 1 FROM secret)", (secrets.token_bytes(32),))
            return self._one("SELECT value FROM secret")[0]

    def allow_agent(self, name, site, client):
        """site: the website that got the answer, or nothing for a program on the person's device"""
        with self._lock:
            # The column hash is from the first day, when the person could make a key by hand. Now it only needs something that is not there yet
            id = self._db.execute("INSERT INTO agents (hash, name, made, used) VALUES (?, ?, ?, 0)", (secrets.token_hex(32), name, int(time.time()))).lastrowid
            self._db.execute("INSERT INTO allowed VALUES (?, ?, ?)", (id, hashed(client), site))
            self.log.note("agent allowed", name=name, site=site)
        return id

    def save_tokens(self, agent, access, access_for, refresh, refresh_for, old=None):
        """old: the refresh token that these two replace. After its first use, its time counts from there."""
        now = int(time.time())
        with self._lock:
            self._db.execute("BEGIN IMMEDIATE")
            self._db.execute("DELETE FROM tokens WHERE until <= ?", (now,))
            if old:
                self._db.execute("UPDATE tokens SET used = ? WHERE hash = ? AND NOT used", (now, hashed(old)))
            self._db.execute("INSERT OR REPLACE INTO tokens VALUES (?, ?, 0, ?, 0)", (hashed(access), agent, now + access_for))
            self._db.execute("INSERT OR IGNORE INTO tokens VALUES (?, ?, 1, ?, 0)", (hashed(refresh), agent, now + refresh_for))
            self._db.execute("COMMIT")

    def refresh(self, token, client):
        """The agent of a refresh token, and when somebody used it first. None: it is no good."""
        return self._one("SELECT t.agent, t.used FROM tokens t JOIN allowed a ON a.agent = t.agent WHERE t.hash = ? AND t.refresh AND t.until > ? AND a.client = ?", hashed(token), int(time.time()), hashed(client))

    def end_agent(self, id):
        """Somebody used an old key again, so nobody can say who the right one is."""
        self._end("agent stopped", "id = ?", id)

    def remove_agent(self, id):
        if not self._end("agent removed", "id = ?", id):
            raise Missing("This agent is gone already.")

    def _end(self, what, which, *args):
        with self._lock:
            gone = self._db.execute(f"DELETE FROM agents WHERE {which} RETURNING name", args).fetchall()
            for name, in gone:
                self.log.note(what, name=name)
        return gone

    # ---- For the page

    def all(self, here=None):
        """here: the passkey that this device used"""
        with self._lock:  # An agent that did not ask for new keys in time cannot come back, so it goes from the list
            self._end("agent expired", "id NOT IN (SELECT agent FROM tokens WHERE until > ?)", int(time.time()))
            return {"passkeys": [{"id": i, "name": n, "used": u, "here": i == here} for i, n, u in self._db.execute("SELECT id, name, used FROM passkeys ORDER BY made, rowid")],
                    "agents": [{"id": i, "name": n, "used": u, "site": s} for i, n, u, s in self._db.execute("SELECT id, name, used, site FROM agents JOIN allowed ON agent = id ORDER BY id")]}


def _name(v):
    v = " ".join(v.split()) if isinstance(v, str) else ""
    if not 1 <= len(v) <= 40:
        raise Invalid("The name must have 1 to 40 letters.")
    return v
