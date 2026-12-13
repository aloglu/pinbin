import sqlite3

from fastapi.testclient import TestClient

from app.db import set_project_code, update_mcp_runtime_settings
from app.main import create_app
from tests.test_mcp_facts import _call, _settings

REF = {"repository": "aloglu/electronics", "folder": "kadran",
       "revision": "a37afe454b962a192a5e454db29cef5a7b4ea6e0"}
PROFILE = {"aliases": ["Kadran"], "purpose": "A desk clock.",
           "current_state": "The clock faces work.", "next_steps": "Inspect the wire.",
           "firmware_ref": REF}


def test_resume_by_alias_after_upgrade(tmp_path):
    settings = _settings(tmp_path)
    with TestClient(create_app(settings)) as client:
        original = _call(client, "create_project", {"name": "Round LCD Desk Prototype", "notes": "First test"})
        pid = original["id"]
        set_project_code(settings.db_path, pid, "original test")
    with sqlite3.connect(settings.db_path) as db:
        db.execute("ALTER TABLE projects DROP COLUMN profile")
    with TestClient(create_app(settings)) as client:
        old = _call(client, "list_projects", {})["projects"][0]
        assert old["aliases"] == [] and old["firmware_ref"] is None
        _call(client, "update_project", dict(PROFILE, project_id=pid, aliases=[" Kadran ", "KADRAN"]))
        _call(client, "update_project", {"project_id": pid, "status": "active"})
        _call(client, "create_project", {"name": "Round LCD Wristwatch"})
        update_mcp_runtime_settings(settings, {"access": "ro"})
    with TestClient(create_app(settings)) as client:
        hits = _call(client, "list_projects", {"query": " kADr "})
        assert hits["project_count"] == 1
        context = _call(client, "get_project_context", {"project_id": hits["projects"][0]["id"]})
        for result in (hits["projects"][0], context):
            assert all(result[k] == v for k, v in PROFILE.items())
            assert result["firmware_url"] == f"https://github.com/aloglu/electronics/tree/{REF['revision']}/kadran"
            assert result["notes"] == "First test" and result["status"] == "active"
            assert result["verification_report"] == original["verification_report"]
        assert _call(client, "get_project_code", {"project_id": pid})["code_source"] == "original test"
        assert _call(client, "list_projects", {"query": "LCD"})["project_count"] == 2
        assert _call(client, "list_projects", {"query": "absent"})["project_count"] == 0


def test_profile_updates_and_validation(tmp_path):
    with TestClient(create_app(_settings(tmp_path))) as client:
        first = _call(client, "create_project", dict(PROFILE, name="Test"))
        pid = first["id"]
        path = "/api/projects/" + pid
        assert _call(client, "create_project", dict(PROFILE, name="Second"))["aliases"] == ["Kadran"]
        assert _call(client, "list_projects", {"query": "kadran"})["project_count"] == 2
        for invalid in [{"folder": "../outside"}, {"folder": "/absolute"}, {"folder": "a\\b"},
                        {"repository": "https://example.com/a"}, {"repository": "a/.."}, {"revision": "main"}]:
            assert client.patch(path, json={"firmware_ref": {**REF, **invalid}}).status_code == 422
        for invalid in [{"aliases": [" "]}, {"aliases": ["a\nb"]}, {"purpose": "a"*601},
                        {"firmware_ref": {"folder": "new"}}]:
            response = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                "params": {"name": "update_project", "arguments": dict(invalid, project_id=pid, name="Changed")}})
            assert response.json()["result"]["isError"]
        changed = client.patch(path, json={"firmware_ref": dict(REF, folder="dir/a #b")}).json()
        assert changed["name"] == "Test" and changed["firmware_url"].endswith("/dir/a%20%23b")
        assert changed["purpose"] == PROFILE["purpose"]
        root = client.post("/api/projects", json={"name": "Root", "firmware_ref": dict(REF, folder="")}).json()
        assert root["firmware_url"].endswith(REF["revision"])
        cleared = _call(client, "update_project", {"project_id": pid, "aliases": [], "firmware_ref": None})
        assert cleared["aliases"] == [] and cleared["firmware_url"] is None
