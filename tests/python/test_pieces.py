"""A small correction of a 3D model: which piece changes, and what the message says. The way through the server is in test_agent.py."""

import copy

import pytest

from pinbin.kinds import Invalid
from pinbin.pieces import with_pieces
from pinbin.store import Conflict, Missing

BOX = [{"is": "box", "n": n} for n in range(5)]
PART = {"id": "thing", "rev": 3, "shape": {"size": [9, 9], "items": [*BOX, {"is": "print", "marks": [["a"], ["b"], ["c"], ["d"]]}]}}


def model(*pieces, part=PART, before=(), earlier=None, **more):
    parts = [copy.deepcopy(part)]
    made = with_pieces([*before, {"do": "model", "id": "thing", "rev": 3, "pieces": list(pieces), **more}], parts, lambda id, rev: earlier[id, rev])
    assert parts == [part]  # The record itself never changes here
    assert made[:-1] == list(before) and {k: v for k, v in made[-1].items() if k != "set"} == {"do": "edit", "id": "thing", "rev": 3}  # The numbers fit this version
    return made[-1]["set"]["newshape"]


def test_removing_several_things_takes_the_right_ones():
    new = model({"at": "items 1", "remove": True}, {"at": "items 5: marks 0", "remove": True}, {"at": "items 3", "remove": True}, {"at": "items 0", "remove": True}, {"at": "items 5: marks 2", "remove": True})
    assert new["items"] == [BOX[2], BOX[4], {"is": "print", "marks": [["b"], ["d"]]}]


def test_adding_twice_and_adding_to_a_list_that_is_not_there_yet():
    new = model({"at": "items", "add": [1]}, {"at": "items", "add": [2, 3]}, {"at": "pins", "add": [{"name": "A"}]})
    assert new["items"][6:] == [1, 2, 3] and new["pins"] == [{"name": "A"}]


def test_a_field_can_go_away_also_when_it_is_not_there():
    assert model({"set": {"view": None, "size": None, "two": True}}) == {"items": PART["shape"]["items"], "two": True}


def test_the_new_model_that_waits_comes_first():
    assert model({"set": {"two": True}}, part={**PART, "newshape": {"items": []}}) == {"items": [], "two": True}


def test_an_older_version_with_the_same_model_is_good_too():
    """The part got a new place, a new name or a Keep in the meantime. The correction must not go lost."""
    gone = {"at": "items 5", "remove": True}
    for then in ({"shape": PART["shape"], "place": "Box"}, {"newshape": PART["shape"]}, {"shape": {"items": []}, "newshape": PART["shape"]}):
        assert model(gone, rev=2, earlier={("thing", 2): then})["items"] == BOX
        assert model(gone, rev=1, earlier={("thing", 1): then})["items"] == BOX


def test_numbers_of_another_model_are_refused():
    for then in ({}, {"shape": {"items": BOX}}, {"shape": PART["shape"], "newshape": {"items": BOX}}):
        with pytest.raises(Conflict, match="^action 1: The 3D model of thing changed since you read it"):
            model({"at": "items 0", "remove": True}, rev=2, earlier={("thing", 2): then})
    for rev in (0, 4, True, "3", None, 2.0):
        with pytest.raises(Invalid, match="^action 1: rev must be the version that you read, from 1 to 3$"):
            model({"at": "items 0", "remove": True}, rev=rev)


def test_the_messages_name_the_place():
    first = {"do": "count", "id": "other", "was": 1, "now": 2}
    with pytest.raises(Invalid, match="^action 2: pieces 0: the model has no items 9$"):
        model({"at": "items 9", "remove": True}, before=[first])
    with pytest.raises(Invalid, match="^action 1: pieces 0: the whole model needs newshape"):
        model({"put": {}})
    for id in ("nobody", 5, ["thing"]):
        with pytest.raises(Missing, match="^action 1: .* is not a part$"):
            with_pieces([{"do": "model", "id": id, "rev": 3, "pieces": []}], [PART], None)
    for n, ok in ((0, False), (1, True), (200, True), (201, False)):
        l = [{"at": "items", "add": [k]} for k in range(n)]
        if ok:
            assert len(model(*l)["items"]) == 6 + n
        else:
            with pytest.raises(Invalid, match="1 to 200 pieces"):
                model(*l)
    with pytest.raises(Invalid, match="^action 1: pieces 0: Write each piece as"):
        model({"set": {}, "put": {}, "add": [], "remove": True})


def test_other_actions_stay_as_they_are():
    for l in (None, "x", [5, {"do": "add"}]):
        assert with_pieces(l, [], None) == l
