"""Observations on a single, named specimen. Never input to electrical checks."""
from __future__ import annotations

import hashlib
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Label = Annotated[str, StringConstraints(min_length=1, max_length=80)]


class Record(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)


class Contact(Record):
    leg: Label
    position: Label | None = None
    pin: Label | None = Field(default=None, description="Saved pin label, only if the owner confirmed the link.")


class Reading(Record):
    first: Label
    second: Label
    state: Label = Field(description="Condition during the test, such as released or pressed.")
    beep: bool


class SampleTest(Record):
    part_id: Label
    sample: Label = Field(description="Unique name for this physical copy. Reuse it only for the same copy.")
    orientation: str = Field(min_length=1, max_length=240, description="Which face is up and where the marks are.")
    source: str = Field(min_length=1, max_length=240, description="Who tested it and what they used.")
    photo: Literal["part", "pinout"] | None = Field(default=None, description="Only if this saved photo shows the tested copy.")
    contacts: list[Contact] = Field(min_length=2, max_length=64)
    readings: list[Reading] = Field(min_length=1, max_length=512)

    @model_validator(mode="after")
    def check_contacts(self) -> SampleTest:
        legs = {p.leg.casefold(): p.leg for p in self.contacts}
        positions = [p.position.casefold() for p in self.contacts if p.position]
        if len(legs) != len(self.contacts) or len(positions) != len(set(positions)):
            raise ValueError("Give each leg a different label and position. Omit unknown positions.")
        seen = set()
        for r in self.readings:
            if any(legs.get(x.casefold()) != x for x in (r.first, r.second)) or r.first == r.second:
                raise ValueError("Use two different legs from the contact list.")
            key = (frozenset((r.first, r.second)), r.state.casefold())
            if key in seen:
                raise ValueError("Give one reading for each pair and state. Save a repeat test separately.")
            seen.add(key)
        return self


def photo_id(part, slot):
    name = part.get("image_path" if slot == "part" else "pinout_image_path")
    return hashlib.sha256(name.encode()).hexdigest() if name else None


def sample_history(part, records):
    """Report differences on both records. Never choose a winner or infer missing readings."""
    history = []
    claims = {}
    pins = {p.get("label") for p in part["electrical_facts"].get("pins", [])}
    for record in records:
        test = dict(record)
        history.append(test)
        test["conflicts"] = []
        test["unmatched_pins"] = []
        fingerprint = test.pop("photo_id", None)
        if test.get("photo"):
            test["photo_current"] = bool(fingerprint and fingerprint == photo_id(part, test["photo"]))
        sample = test["sample"].casefold()
        for c in test["contacts"]:
            leg = c["leg"].casefold()
            if c.get("position"):
                position = c["position"].casefold()
                face = test["orientation"].casefold()
                claims.setdefault((sample, "position", face, leg), []).append((position, test))
                claims.setdefault((sample, "leg", face, position), []).append((leg, test))
            if c.get("pin"):
                claims.setdefault((sample, "pin", leg), []).append((c["pin"], test))
                if c["pin"] not in pins:
                    test["unmatched_pins"].append(c["pin"])
        for r in test["readings"]:
            pair = sorted([r["first"].casefold(), r["second"].casefold()])
            key = (sample, "continuity", *pair, r["state"].casefold())
            claims.setdefault(key, []).append((r["beep"], test))
    for (_, kind, *_), values in claims.items():
        if len({value for value, _ in values}) > 1:
            for _, test in values:
                if kind not in test["conflicts"]:
                    test["conflicts"].append(kind)
    return history
