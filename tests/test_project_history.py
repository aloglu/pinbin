import sqlite3

from fastapi.testclient import TestClient

from app.db import create_project_variant, update_mcp_runtime_settings, update_project_variant
from app.main import create_app
from tests.sample_fixture import jumper_event
from tests.test_mcp_facts import _call, _settings


def test_history_survives_upgrade_and_edits(tmp_path):
    settings = _settings(tmp_path)
    with TestClient(create_app(settings)) as client:
        project = _call(client, "create_project", {"name": "Clock", "notes": "Original notes"})
        pid = project["id"]
    with sqlite3.connect(settings.db_path) as db:
        db.execute("ALTER TABLE projects DROP COLUMN history")
    with TestClient(create_app(settings)) as client:
        key = {"project_id": pid}
        assert _call(client, "get_project_history", key)["history"] == []
        variant = create_project_variant(settings.db_path, pid, {"name": "Desk"})
        args = dict(jumper_event(pid), variant_id=variant["id"])
        first = _call(client, "record_project_event", args)["event"]
        assert first["variant_name"] == "Desk" and first["recorded_at"]
        for field in args.keys() - {"project_id"}:
            assert first[field] == args[field]
        update_project_variant(settings.db_path, pid, variant["id"], {"name": "New name"})
        second = _call(client, "record_project_event", dict(
            key, title="Later test", observation="Screen went black.", source="Owner"))["event"]
        assert second["id"] != first["id"]
        assert not {"variant_id", "suspected_cause", "result"} & second.keys()
        compact = _call(client, "list_projects", {})["projects"][0]
        assert compact["history_count"] == 2 and "history" not in compact
        assert compact["notes"] == "Original notes"
        for field in ("checks", "nets", "verification_report"):
            assert compact[field] == project[field]
        _call(client, "update_project", dict(key, notes="Edited notes"))
    with TestClient(create_app(settings)) as client:
        assert _call(client, "get_project_history", key)["history"] == [first, second]
        assert client.get("/api/bootstrap").json()["projects"][0]["history"] == [first, second]


def test_scope_and_permissions(tmp_path):
    settings = _settings(tmp_path)
    with TestClient(create_app(settings)) as client:
        pid, other = [_call(client, "create_project", {"name": n})["id"] for n in ("A", "B")]
        variant = create_project_variant(settings.db_path, other, {"name": "Other"})
        args = jumper_event(pid)

        def rejected(data, tool="record_project_event"):
            response = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                "params": {"name": tool, "arguments": data}}).json()["result"]
            assert response["isError"] and "Internal error" not in response["content"][0]["text"]

        rejected({"project_id": "missing"}, "get_project_history")
        for patch in ({"variant_id": variant["id"]}, {"project_id": "missing"}, {"source": " "},
                      {"observation": 3}, {"result": "x"*601}, {"recorded_at": "yesterday"}):
            rejected({**args, **patch})
        _call(client, "record_project_event", args)
        for runtime in ({"access": "rw", "can_projects": False}, {"access": "ro"}):
            update_mcp_runtime_settings(settings, runtime)
            rejected(args)
            tools = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"}).json()["result"]["tools"]
            names = {t["name"] for t in tools}
            assert "record_project_event" not in names and "get_project_history" in names
            assert len(_call(client, "get_project_history", {"project_id": pid})["history"]) == 1
            assert _call(client, "get_project_history", {"project_id": other})["history"] == []
