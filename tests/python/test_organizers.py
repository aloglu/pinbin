"""Organizers with drawers: a name can change, a part never gets lost, and an undo brings everything back."""

import pytest

from pinbin.kinds import Invalid, check
from pinbin.store import GONE, Conflict, Missing, Store, place_say
from tests.python.test_store import LAMP, do, edit, part, s, undo  # noqa: F401

DESK = {"do": "create", "kind": "organizer", "id": "desk", "data": {"name": "Desk organizer", "rows": [
    [{"name": "A1", "w": 54, "h": 40, "d": 140}, {"name": "A2"}], [{"name": "Big things"}]]}}


def desk(s):
    return next(o for o in s.all()["organizer"] if o["id"] == "desk")


def rows(s, *names):
    """The rows of the desk organizer with only these drawers, each with its number."""
    return [[q for q in row if q["name"] in names] for row in desk(s)["rows"] if any(q["name"] in names for q in row)]


def where(s, id="lamp"):
    return place_say(part(s, id).get("place"), {o["id"]: o for o in s.all()["organizer"]})


def test_each_drawer_gets_a_number(s):
    do(s, DESK)
    assert [[(q["id"], q["name"]) for q in r] for r in desk(s)["rows"]] == [[(1, "A1"), (2, "A2")], [(3, "Big things")]]
    assert desk(s)["path"] == "desk-organizer" and desk(s)["rows"][0][0] == {"id": 1, "name": "A1", "w": 54, "h": 40, "d": 140}


@pytest.mark.parametrize("words", ["Desk organizer, A2", "desk organizer a2", " DESK  ORGANIZER,A2 ", "Desk organizer: a2", "Desk organizer - A2", "@desk/2"])
def test_the_words_of_a_drawer_mean_the_drawer(s, words):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place=words))
    assert part(s)["place"] == "@desk/2" and where(s) == "Desk organizer, A2"


def test_a_new_part_can_start_in_a_drawer(s):
    do(s, DESK, {**LAMP, "data": {**LAMP["data"], "place": "Desk organizer, big things"}})
    assert where(s) == "Desk organizer, Big things"


def test_other_words_stay_a_place_of_their_own(s):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="Blue  box"))
    assert part(s)["place"] == where(s) == "Blue box"
    do(s, edit("lamp", 2, place="Desk organizers at work"))  # Another word, not this organizer
    assert part(s)["place"] == "Desk organizers at work"
    do(s, edit("lamp", 3, place=""))
    assert "place" not in part(s) and where(s) == ""


def lamps(s, *places):
    """Lamps in these places: lamp1, lamp2 …"""
    for n, place in enumerate(places, 1):
        do(s, {**LAMP, "id": f"lamp{n}", "data": {**LAMP["data"], "name": f"Lamp {n}", "place": place}})


def test_a_box_keeps_its_spelling(s):
    lamps(s, "Blue box", "blue  BOX", "BLUE BOX")
    assert {p["place"] for p in s.all()["part"]} == {"Blue box"}
    with pytest.raises(Invalid, match="changes nothing"):
        do(s, edit("lamp1", 1, place="Blue Box"))  # The others are still in “Blue box”


def test_a_box_can_get_another_spelling(s):
    lamps(s, "blue box", "blue box")
    do(s, edit("lamp1", 1, place="Blue Box"), edit("lamp2", 1, place="Blue BOX"))  # All its parts in one change: the first one decides
    assert {p["place"] for p in s.all()["part"]} == {"Blue Box"}
    do(s, edit("lamp1", 2, place=""))
    do(s, edit("lamp2", 2, place="BLUE box"))  # The only part there
    assert part(s, "lamp2")["place"] == "BLUE box"


def test_two_spellings_from_before_stay_two_boxes(s):
    lamps(s, "Blue box", "Shelf", "Shelf")
    n = do(s, edit("lamp1", 1, place=""))
    do(s, edit("lamp2", 1, place="BLUE box"))
    do(s, undo(n))
    do(s, edit("lamp3", 1, place="BLUE box"))
    assert [part(s, f"lamp{i}")["place"] for i in (1, 2, 3)] == ["Blue box", "BLUE box", "BLUE box"]


def test_a_drawer_alone_is_not_a_box(s):
    lamps(s, "Big Things")  # This box was there before the organizer
    do(s, DESK, LAMP)
    with pytest.raises(Invalid, match="^A2 is a drawer of Desk organizer. For this drawer, write: Desk organizer, A2. For another place"):
        do(s, edit("lamp", 1, place="a2"))
    do(s, edit("lamp", 1, place="big things"))
    assert part(s)["place"] == "Big Things"
    do(s, edit("lamp1", 1, place="Shelf"), edit("lamp", 2, place="Big things"))
    assert where(s) == "Big things"


@pytest.mark.parametrize("words, says", [
    ("Desk organizer, Z9", "Desk organizer has no drawer Z9. Its drawers are: A1, A2, Big things"),
    ("Desk organizer", "Name a drawer of Desk organizer too. Its drawers are: A1"),
    ("@desk/9", "not in Pinbin any more"), ("@shelf/1", "not in Pinbin any more"), ("@home", "not in Pinbin any more")])
def test_a_drawer_that_does_not_exist_is_refused(s, words, says):
    do(s, DESK, LAMP)
    with pytest.raises(Invalid, match=says):
        do(s, edit("lamp", 1, place=words))
    assert "place" not in part(s)


def test_the_longest_name_counts(s):
    do(s, DESK, LAMP, {**DESK, "id": "two", "data": {"name": "Desk organizer 2", "rows": [[{"name": "A1"}]]}})
    do(s, edit("lamp", 1, place="desk organizer 2 a1"))
    assert part(s)["place"] == "@two/1"
    with pytest.raises(Invalid, match="Desk organizer 2 has no drawer a2"):
        do(s, edit("lamp", 2, place="desk organizer 2, a2"))


def test_a_new_name_moves_no_part(s):
    do(s, DESK, LAMP, {**LAMP, "id": "other", "data": {**LAMP["data"], "name": "Blue LED"}})
    do(s, edit("lamp", 1, place="Desk organizer, A1"), edit("other", 1, place="Desk organizer, A2"))
    r = desk(s)["rows"]
    r[0][0]["name"], r[0][1]["name"] = "A2", "A1"  # Both change their names with each other
    do(s, edit("desk", 1, name="Shelf", rows=r))
    assert (where(s), where(s, "other")) == ("Shelf, A2", "Shelf, A1")
    assert part(s)["rev"] == 2


def test_a_gap_stays_and_a_number_is_never_used_again(s):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="@desk/3"))
    do(s, edit("desk", 1, rows=rows(s, "A1", "A2")))
    assert [q["name"] for q in desk(s)["rows"][0]] == ["A1", "A2"] and "place" not in part(s)
    do(s, edit("desk", 2, rows=[[*desk(s)["rows"][0], {"name": "New"}]]))
    assert desk(s)["rows"][0][2] == {"id": 4, "name": "New"}  # 3 was the drawer that went away


def test_an_organizer_that_comes_again_has_new_numbers(s):
    do(s, undo(do(s, DESK)))
    do(s, DESK)
    assert [q["id"] for r in desk(s)["rows"] for q in r] == [4, 5, 6]  # So nothing can lead to another drawer than before


def test_a_drawer_without_its_number_is_known_by_its_name(s):
    """An agent can forget the numbers. Then no part may lose its place."""
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="@desk/2"))
    do(s, edit("desk", 1, rows=[[{"name": "a2", "w": 30}, {"name": "B1"}]]))
    assert desk(s)["rows"] == [[{"id": 2, "name": "a2", "w": 30}, {"id": 4, "name": "B1"}]] and where(s) == "Desk organizer, a2"
    do(s, edit("desk", 2, rows=[[{"id": 2, "name": "C1"}, {"name": "a2"}]]))  # The number says more than the name
    assert [q["id"] for q in desk(s)["rows"][0]] == [2, 5]


@pytest.mark.parametrize("wrong", [[[{"id": 9, "name": "A1"}]], [[{"id": 1, "name": "A1"}, {"id": 1, "name": "B1"}]]])
def test_nobody_makes_up_a_number(s, wrong):
    do(s, DESK)
    with pytest.raises(Invalid, match="keeps its own id"):
        do(s, edit("desk", 1, rows=wrong))
    with pytest.raises(Invalid, match="keeps its own id"):
        do(s, {**DESK, "id": "two", "data": {"name": "Two", "rows": [[{"id": 1, "name": "A1"}]]}})


def test_undo_brings_back_the_drawer_and_its_parts(s):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="@desk/1", note="Bright"))
    n = do(s, edit("desk", 1, rows=rows(s, "A2")))
    assert "place" not in part(s) and part(s)["note"] == "Bright"
    assert {(e["id"], e["do"]) for e in s.history(limit=1)[0]["did"]} == {("lamp", "edit"), ("desk", "edit")}
    do(s, undo(n))
    assert where(s) == "Desk organizer, A1" and len(desk(s)["rows"]) == 2


def test_remove_an_organizer_and_undo(s):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="@desk/1"))
    n = do(s, {"do": "remove", "id": "desk", "rev": 1})
    assert s.all()["organizer"] == [] and "place" not in part(s)
    do(s, undo(n))
    assert where(s) == "Desk organizer, A1"


def test_undo_never_takes_a_drawer_with_parts_away(s):
    n = do(s, DESK)
    do(s, LAMP)
    m = do(s, edit("desk", 1, rows=[*desk(s)["rows"], [{"name": "New"}]]))
    do(s, edit("lamp", 1, place="@desk/4"))
    with pytest.raises(Conflict, match="came with this change"):
        do(s, undo(m))
    do(s, edit("lamp", 2, place="@desk/1"))
    do(s, undo(m))
    assert len(desk(s)["rows"]) == 2
    with pytest.raises(Conflict, match="was used after this change"):
        do(s, undo(n))
    assert where(s) == "Desk organizer, A1"


def test_undo_of_a_move_to_a_drawer_that_went_away(s):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="@desk/1"))
    n = do(s, edit("lamp", 2, place="Blue box"))
    do(s, edit("desk", 1, rows=rows(s, "A2")))
    with pytest.raises(Invalid, match="not in Pinbin any more"):
        do(s, undo(n))
    assert where(s) == "Blue box"


def test_a_part_that_comes_back_loses_only_a_place_that_is_gone(s):
    do(s, DESK, LAMP, {**LAMP, "id": "other", "data": {**LAMP["data"], "name": "Blue LED", "place": "@desk/2"}})
    do(s, edit("lamp", 1, place="@desk/1", note="Bright"))
    do(s, {"do": "remove", "id": "lamp", "rev": 2}, {"do": "remove", "id": "other", "rev": 1})
    do(s, edit("desk", 1, rows=rows(s, "A2")))
    do(s, {"do": "restore", "id": "lamp"}, {"do": "restore", "id": "other"})
    assert "place" not in part(s) and part(s)["note"] == "Bright" and where(s, "other") == "Desk organizer, A2"


def test_two_things_never_have_the_same_name(s):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="Blue box"))
    with pytest.raises(Invalid, match="already an organizer"):
        do(s, {**DESK, "id": "two", "data": {**DESK["data"], "name": "desk  ORGANIZER"}})
    with pytest.raises(Invalid, match="already a place"):
        do(s, edit("desk", 1, name="blue box"))
    do(s, edit("desk", 1, name="Desk Organizer"))  # Its own name is no problem
    assert desk(s)["name"] == "Desk Organizer"


def test_two_devices_change_the_drawers(s):
    do(s, DESK)
    r = desk(s)["rows"]
    do(s, edit("desk", 1, rows=r[:1]))
    with pytest.raises(Conflict, match="rows"):
        do(s, edit("desk", 1, rows=r[1:]))
    do(s, edit("desk", 1, name="Shelf"))
    assert desk(s)["name"] == "Shelf" and len(desk(s)["rows"]) == 1


@pytest.mark.parametrize("bad, says", [
    ([], "1 to 16 rows"), ([[]], "1 to 16 rows"), ("A1", "1 to 16 rows"), ([["A1"]], "row 1, drawer 1: must be a set"),
    ([[{"name": str(n)} for n in range(11)]], "1 to 10 drawers"), ([[{"name": str(n)}] for n in range(17)], "1 to 16 rows"),
    ([[{"name": "A1"}], [{"name": "a1"}]], "two drawers with the name A1"), ([[{"w": 5}]], "need a name"), ([[{"name": " "}]], "name must not be empty"),
    ([[{"name": "x" * 25}]], "24 fit"), ([[{"name": "A1"}], [{"name": "B1"}, {"name": "B2", "h": 0}]], "row 2, drawer 2: h must be a whole number from 1 to 2000"),
    ([[{"name": "A1", "w": 2001}]], "from 1 to 2000"), ([[{"name": "A1", "color": "red"}]], "color is not a field")])
def test_what_an_organizer_can_hold(bad, says):
    with pytest.raises(Invalid, match=says):
        check("organizer", {"name": "Desk", "rows": bad})


def test_the_largest_organizer():
    most = [[{"name": f"{r}-{c}", "w": 1, "h": 2000, "d": 7} for c in range(10)] for r in range(16)]
    assert check("organizer", {"name": " Desk \n organizer ", "rows": most}) == {"name": "Desk organizer", "rows": most}
    for missing in ("name", "rows"):
        with pytest.raises(Invalid, match=f"{missing} is missing"):
            check("organizer", {k: v for k, v in {"name": "Desk", "rows": most}.items() if k != missing})


def test_a_place_in_words():
    assert place_say(None, {}) == "" and place_say("Blue box", {}) == "Blue box" and place_say("@desk/1", {}) == GONE
    assert place_say("@desk/7", {"desk": {"name": "Desk", "rows": [[{"id": 1, "name": "A1"}]]}}) == GONE


def test_an_organizer_has_no_count(s):
    do(s, DESK)
    with pytest.raises(Invalid, match="not a part"):
        do(s, {"do": "add", "id": "desk", "more": 1})
    with pytest.raises(Missing):
        do(s, {"do": "restore", "id": "desk"})


def test_the_drawers_are_there_after_a_restart(s, tmp_path):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="@desk/2"))
    again = Store(tmp_path / "p.db")
    assert again.all() == s.all()
    again.close()


# ---- What the agent suggests: it waits in the part until the person decides

def suggest(to, why="Lights together", rev=1, id="lamp"):
    return edit(id, rev, suggest={"place": to, "why": why})


def test_a_suggestion_moves_nothing(s):
    do(s, DESK, LAMP)
    do(s, suggest("desk organizer a2"))
    assert part(s)["suggest"] == {"place": "@desk/2", "why": "Lights together"} and "place" not in part(s)
    do(s, suggest("Desk organizer, Big things", rev=2))  # The new one replaces the old one
    assert part(s)["suggest"]["place"] == "@desk/3"
    do(s, edit("lamp", 3, note="Bright"))
    assert part(s)["suggest"]["place"] == "@desk/3"
    do(s, edit("lamp", 4, suggest={}))
    assert "suggest" not in part(s)


@pytest.mark.parametrize("to", ["Desk organizer, A1", "Desk organizer, A2", "Blue box"])
def test_a_move_ends_the_suggestion_and_undo_brings_both_back(s, to):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="Shelf"))
    do(s, suggest("Desk organizer, A2", rev=2))
    n = do(s, edit("lamp", 3, place=to))
    assert where(s) == to and "suggest" not in part(s)
    do(s, undo(n))
    assert where(s) == "Shelf" and part(s)["suggest"]["place"] == "@desk/2"
    n = do(s, edit("lamp", part(s)["rev"], place=""))
    assert "suggest" not in part(s)
    do(s, undo(n))
    do(s, edit("lamp", part(s)["rev"], place="Shelf", note="Same place"))
    assert part(s)["suggest"]["place"] == "@desk/2"  # Nothing moved


def test_one_change_can_move_and_suggest(s):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="Blue box", suggest={"place": "Desk organizer, A1"}))
    assert where(s) == "Blue box" and part(s)["suggest"] == {"place": "@desk/1"}


@pytest.mark.parametrize("v, says", [
    ({"place": "Blue box"}, "Suggest a drawer of an organizer"), ({"place": "Desk organizer, Z9"}, "has no drawer Z9"), ({"why": "Small"}, "suggest needs a place"),
    ({"place": ""}, "place"), ({"place": "@desk/1", "to": 1}, "to is not a field"), ("Desk organizer, A1", "suggest must be"), ({"place": "@desk/1", "why": "x" * 121}, "why"),
    ({"place": "Desk organizer, A2"}, "in the drawer that you suggest already")])
def test_a_wrong_suggestion_is_refused(s, v, says):
    do(s, DESK, LAMP)
    do(s, edit("lamp", 1, place="Desk organizer, A2"))
    with pytest.raises(Invalid, match=says):
        do(s, edit("lamp", 2, suggest=v))
    assert part(s)["rev"] == 2


def test_a_drawer_that_goes_away_takes_its_suggestions_along(s):
    do(s, DESK, LAMP, {**LAMP, "id": "other", "data": {**LAMP["data"], "name": "Blue LED"}})
    do(s, edit("lamp", 1, place="Desk organizer, A1", suggest={"place": "Desk organizer, A2"}), edit("other", 1, suggest={"place": "Desk organizer, A1"}))
    n = do(s, edit("desk", 1, rows=rows(s, "A1", "Big things")))
    assert where(s) == "Desk organizer, A1" and "suggest" not in part(s) and part(s, "other")["suggest"]["place"] == "@desk/1"
    do(s, undo(n))
    assert part(s)["suggest"]["place"] == "@desk/2"
    n = do(s, {"do": "remove", "id": "desk", "rev": desk(s)["rev"]})
    assert not {"suggest", "place"} & (set(part(s)) | set(part(s, "other")))
    do(s, undo(n))
    assert part(s)["suggest"]["place"] == "@desk/2" and where(s) == "Desk organizer, A1"


def test_undo_never_brings_back_a_suggestion_for_a_drawer_that_is_gone(s):
    do(s, DESK, LAMP)
    do(s, suggest("Desk organizer, A2"))
    n = do(s, edit("lamp", 2, place="Blue box"))
    do(s, edit("desk", 1, rows=rows(s, "A1")))
    do(s, undo(n))
    assert not {"suggest", "place"} & set(part(s))


def test_undo_of_a_new_drawer_ends_the_suggestions_for_it(s):
    do(s, DESK, LAMP)
    n = do(s, edit("desk", 1, rows=[*desk(s)["rows"], [{"name": "C1"}]]))
    do(s, suggest("Desk organizer, C1"))
    do(s, undo(n))
    assert "suggest" not in part(s)


def test_a_part_that_comes_back_keeps_a_suggestion_that_is_still_good(s):
    do(s, DESK, LAMP)
    do(s, suggest("Desk organizer, A2"))
    do(s, {"do": "remove", "id": "lamp", "rev": 2})
    do(s, {"do": "restore", "id": "lamp"})
    assert part(s)["suggest"]["place"] == "@desk/2"
    do(s, {"do": "remove", "id": "lamp", "rev": part(s)["rev"]})
    do(s, {"do": "remove", "id": "desk", "rev": 1})
    do(s, {"do": "restore", "id": "lamp"})
    assert "suggest" not in part(s)
