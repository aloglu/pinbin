"""Progress and parts must match the current project."""
from fastapi.testclient import TestClient

from app.main import create_app
from tests.test_mcp_facts import _call, _settings


def test_reused_ids_do_not_confirm_changed_work(tmp_path):
    with TestClient(create_app(_settings(tmp_path))) as client:
        pid = _call(client, "create_project", {"name": "Indicator"})["id"]

        def write(tool, **kwargs):
            return _call(client, tool, dict(project_id=pid, **kwargs))

        for ref in ("a", "b"):
            part = _call(client, "create_part", {"name": ref, "category": "Other", "quantity": 1})
            write("add_project_item", part_id=part["id"], ref=ref)
        net = dict(id="wire", name="Test", kind="sig", conns=[["a", "1"], ["b", "2"]])
        write("set_project_wiring", nets=[net])
        check = dict(id="inspect", title="Check pin 1.", net_ids=["wire"])
        write("set_project_checks", checks=[check])
        write("update_project_check", check_id="inspect", is_done=True)
        url = f"/api/projects/{pid}/nets/wire"
        headers = {"Sec-Fetch-Site": "same-origin"}
        assert client.patch(url, json={"wired": True}, headers=headers).json()["nets"][0]["wired"]
        write("set_project_wiring", nets=[dict(net, name="New label")])
        same = write("set_project_checks", checks=[check])
        assert same["nets"][0]["wired"] and same["checks"][0]["is_done"]
        changed = dict(check, title="Check pin 2.", is_done=True)
        assert not write("set_project_checks", checks=[changed])["checks"][0]["is_done"]
        write("update_project_check", check_id="inspect", is_done=True)
        write("set_project_wiring", nets=[dict(net, wired=True, conns=[["a", "2"], ["b", "2"]])])
        project = client.get("/api/bootstrap").json()["projects"][0]
        assert not project["nets"][0]["wired"]
        assert not project["checks"][0]["is_done"]
