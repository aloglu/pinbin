import json

from fastapi.testclient import TestClient

from app.db import (
    add_project_item, create_project_variant, get_project, set_project_checks, set_project_code,
    set_source_check, update_mcp_runtime_settings, update_part, update_project_variant,
)
from app.main import create_app
from tests.sample_fixture import button_test, jumper_event
from tests.test_mcp_facts import _call, _settings
from tests.test_sample_tests import button


def test_resume_project_read_only(tmp_path):
    settings = _settings(tmp_path)
    db = settings.db_path
    with TestClient(create_app(settings)) as client:
        project = _call(client, "create_project", {"name": "Clock", "notes": "Desk test"})
        pid = project["id"]
        key = {"project_id": pid}
        part = button(client)["id"]
        photo = "a" * 32 + ".webp"
        update_part(db, part, {"image_path": photo})
        add_project_item(db, pid, {"part_id": part, "ref": "BTN1"})
        event = _call(client, "record_project_event", jumper_event(pid))["event"]
        test = _call(client, "record_sample_test", dict(button_test(part), photo="part"))["sample_test"]
        _call(client, "set_project_wiring", dict(key, nets=[
            {"name": "Signal", "kind": "sig", "conns": [["BTN1", "1"], ["MISSING", "2"]]}]))
        set_project_checks(db, pid, [
            {"title": "Check the wire.", "severity": "check"},
            {"title": "Done", "severity": "check", "is_done": True},
            {"title": "Information", "severity": "ok"},
        ])
        set_project_code(db, pid, "private sketch")
        set_source_check(db, "parts", part, {"facts_hash": "old"})
        before = get_project(db, pid)
        update_mcp_runtime_settings(settings, {"access": "ro", "can_projects": False})
        tools = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}).json()["result"]["tools"]
        tool = next(t for t in tools if t["name"] == "get_project_context")
        assert tool["annotations"]["readOnlyHint"] and tool["inputSchema"]["required"] == ["project_id"]
        result = _call(client, "get_project_context", key)
        assert get_project(db, pid) == before
        assert result["history"] == [event] and result["notes"] == "Desk test"
        assert result["sample_tests_by_part"] == {part: {"refs": ["BTN1"], "tests": [test]}}
        assert result["items"][0]["active"] and result["items"][0]["has_photo"]
        assert photo not in json.dumps(result) and "private sketch" not in json.dumps(result)
        assert result["has_code"] and "sample_tests" not in result["items"][0]
        listed = _call(client, "list_projects", {})["projects"][0]
        assert "sample_tests" not in listed["items"][0] and "history" not in listed
        for field in ("nets", "checks", "verification_report", "readiness"):
            assert result[field] == listed[field]
        assert result["nets"][0]["conns"][1][0] == "MISSING"
        assert result["verification_report"]["draft"]
        assert result["open_questions"] == [
            {"kind": "open_check", "check_id": result["checks"][0]["id"], "title": "Check the wire."},
            {"kind": "unverified_facts", "ref": "BTN1", "fields": ["pins"]},
            {"kind": "stale_source_check", "ref": "BTN1"},
            {"kind": "sample_review", "test_id": test["id"], "part_id": part, "unknown_positions": ["2", "3"]},
        ]


def test_variant_and_sample_scope(tmp_path):
    settings = _settings(tmp_path)
    db = settings.db_path
    with TestClient(create_app(settings)) as client:
        pid = _call(client, "create_project", {"name": "Variants"})["id"]
        key = {"project_id": pid}
        a, b = [create_project_variant(db, pid, {"name": name})["id"] for name in ("A", "B")]
        part = button(client)["id"]
        other = _call(client, "create_part", {"name": "Other button", "quantity": 1})["id"]
        args = button_test(part)
        _call(client, "record_sample_test", args)
        _call(client, "record_sample_test", dict(args, readings=[dict(args["readings"][0], beep=False)]))
        _call(client, "record_sample_test", dict(button_test(other), sample="B only", contacts=[
            {"leg": str(i), "position": str(i)} for i in range(1, 5)]))
        for ref, variant, item in (("CORE", None, part), ("A1", a, part), ("B1", b, other)):
            add_project_item(db, pid, {"part_id": item, "ref": ref, "variant_id": variant})
        _call(client, "record_project_event", dict(jumper_event(pid), variant_id=b))
        first = _call(client, "get_project_context", key)
        assert first["history"][0]["variant_id"] == b and first["selected_variant_id"] == a
        assert {it["ref"] for it in first["items"] if it["active"]} == {"CORE", "A1"}
        assert "B only" not in json.dumps(first)
        assert set(first["sample_tests_by_part"][part]["refs"]) == {"CORE", "A1"}
        reviews = [q for q in first["open_questions"] if q["kind"] == "sample_review"]
        assert len(reviews) == 2 and all(q["conflicts"] == ["continuity"] for q in reviews)
        update_project_variant(db, pid, b, {"is_selected": True})
        second = _call(client, "get_project_context", key)
        assert second["sample_tests_by_part"][part]["refs"] == ["CORE"]
        assert second["sample_tests_by_part"][other]["tests"][0]["sample"] == "B only"
        assert all(q.get("part_id") != other for q in second["open_questions"])


def test_empty_and_invalid_context(tmp_path):
    with TestClient(create_app(_settings(tmp_path))) as client:
        pid = _call(client, "create_project", {"name": "Empty"})["id"]
        empty = _call(client, "get_project_context", {"project_id": pid})
        assert empty["history"] == empty["open_questions"] == []
        assert empty["sample_tests_by_part"] == {} and empty["verification_report"]["warnings"]
        for args in ({}, {"project_id": "missing"}, {"project_id": " "}, {"project_id": pid, "variant_id": "alt"}):
            result = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                "params": {"name": "get_project_context", "arguments": args}}).json()["result"]
            assert result["isError"] and "Internal error" not in result["content"][0]["text"]
