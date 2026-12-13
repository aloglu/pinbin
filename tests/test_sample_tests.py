import json
import sqlite3

from fastapi.testclient import TestClient

from app.db import update_mcp_runtime_settings, update_part
from app.main import create_app
from tests.sample_fixture import button_test
from tests.test_mcp_facts import _call, _settings


def button(client):
    return _call(client, "create_part", {"name":"Button", "quantity":3, "electrical_facts":{
        "kind":"button", "pins":[{"label":"1","kind":"io"},{"label":"2","kind":"io"}],
        "unverified":["pins"], "hazards":[]}})


def rejected(client, args):
    response = client.post("/mcp", json={"jsonrpc":"2.0","id":1,"method":"tools/call",
        "params":{"name":"record_sample_test","arguments":args}}).json()["result"]
    assert response["isError"], response
    assert "Internal error" not in response["content"][0]["text"]


def test_history_and_conflicting_retest(tmp_path):
    settings = _settings(tmp_path)
    with TestClient(create_app(settings)) as client:
        part = button(client)
        args = button_test(part["id"])
        first = _call(client, "record_sample_test", args)["sample_test"]
        assert first["readings"] == args["readings"]
        assert first["contacts"][1] == {"leg":"2"}
        assert first["conflicts"] == []
        changed = dict(args, readings=[{"first":"4","second":"1","state":"released","beep":True}])
        other = _call(client,"record_sample_test",dict(changed,sample="Spare"))["sample_test"]
        assert other["conflicts"] == []
        changed["contacts"] = [{"leg":"1","pin":"2","position":"Bottom right"},{"leg":"4"}]
        last = _call(client,"record_sample_test",changed)["sample_test"]
        assert set(last["conflicts"]) == {"continuity","pin","position","leg"}
        compact = _call(client,"list_parts",{})["parts"][0]
        assert compact["sample_test_count"] == 3 and "sample_tests" not in compact
        assert _call(client,"get_part",{"part_id":part["id"]})["electrical_facts"] == part["electrical_facts"]
    with TestClient(create_app(settings)) as client:
        history = client.get("/api/bootstrap").json()["parts"][0]["sample_tests"]
        assert history[0]["id"] == first["id"] and history[0]["conflicts"] == last["conflicts"]
        assert history[1]["conflicts"] == []
        _call(client,"update_part",{"part_id":part["id"], "electrical_facts":{"pins":[{"label":"X","kind":"io"}]}})
        assert _call(client,"get_part",{"part_id":part["id"]})["sample_tests"][0]["unmatched_pins"] == ["1","2"]


def test_validation_and_access(tmp_path):
    settings = _settings(tmp_path)
    with TestClient(create_app(settings)) as client:
        part = button(client)
        args = button_test(part["id"])
        r = args["readings"][0]
        for patch in [{"sample":"  "},{"photo":"part"},{"part_id":"missing"},{"readings":[]},
                      {"contacts":[{"leg":"1"},{"leg":"1"}]}, {"readings":[dict(r,beep="false")]},
                      {"readings":[r,dict(r,first="2",second="1")]},{"readings":[dict(r,second="1")]},
                      {"readings":[dict(r,second="9")]},{"electrical_facts":{}},
                      {"contacts":[dict(args["contacts"][0],pin="9"),*args["contacts"][1:]]}]:
            rejected(client,{**args,**patch})
        for runtime in [{"access":"rw","can_parts":False},{"access":"ro"}]:
            update_mcp_runtime_settings(settings,runtime)
            rejected(client,args)
            tools = client.post("/mcp",json={"jsonrpc":"2.0","id":1,"method":"tools/list"}).json()["result"]["tools"]
            assert "record_sample_test" not in [t["name"] for t in tools]
        assert _call(client,"get_part",{"part_id":part["id"]})["sample_tests"] == []


def test_migration_and_photo_replacement(tmp_path):
    settings = _settings(tmp_path)
    with TestClient(create_app(settings)) as client:
        part = button(client)
    with sqlite3.connect(settings.db_path) as db:
        db.execute("ALTER TABLE parts DROP COLUMN sample_tests")
    with TestClient(create_app(settings)) as client:
        photo = 'a'*32+'.webp'
        update_part(settings.db_path,part["id"],{"image_path":photo})
        result = _call(client,"record_sample_test",dict(button_test(part["id"]),photo="part"))
        assert result["sample_test"]["photo_current"]
        assert photo not in json.dumps(result) and "photo_id" not in result["sample_test"]
        update_part(settings.db_path,part["id"],{"image_path":'b'*32+'.webp'})
        assert not _call(client,"get_part",{"part_id":part["id"]})["sample_tests"][0]["photo_current"]
