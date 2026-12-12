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
        changed_body = write("update_project_check", check_id="inspect", body="Read the label.", is_done=True)
        assert not changed_body["checks"][0]["is_done"]
        write("update_project_check", check_id="inspect", is_done=True)
        for reset in ("wire", "all"):
            if reset == "wire":
                response = client.patch(url, json={"wired": False}, headers=headers)
            else:
                response = client.post(f"/api/projects/{pid}/nets/reset-wired", headers=headers)
            assert not response.json()["checks"][0]["is_done"]
            client.patch(url, json={"wired": True}, headers=headers).raise_for_status()
            write("update_project_check", check_id="inspect", is_done=True)
        changed = dict(check, title="Check pin 2.", is_done=True)
        assert not write("set_project_checks", checks=[changed])["checks"][0]["is_done"]
        write("update_project_check", check_id="inspect", is_done=True)
        write("set_project_wiring", nets=[dict(net, wired=True, conns=[["a", "2"], ["b", "2"]])])
        project = client.get("/api/bootstrap").json()["projects"][0]
        assert not project["nets"][0]["wired"]
        assert not project["checks"][0]["is_done"]


def test_stock_is_shared_by_core_and_selected_option(tmp_path):
    with TestClient(create_app(_settings(tmp_path))) as client:
        pid = _call(client, "create_project", {"name": "Lights"})["id"]

        def write(tool, **kwargs):
            return _call(client, tool, dict(project_id=pid, **kwargs))

        def counts():
            return client.get("/api/bootstrap").json()["projects"][0]["readiness"]

        part = _call(client, "create_part", {"name": "Red LED", "category": "Other", "quantity": 2,
                                               "electrical_facts": {"kind": "led", "hazards": []}})
        large = write("create_project_variant", name="Large")
        small = write("create_project_variant", name="Small")
        write("add_project_item", part_id=part["id"], quantity_needed=1)
        extra = write("add_project_item", part_id=part["id"], quantity_needed=2, variant_id=large["id"])
        assert counts()["shortages"] == [{"part_id": part["id"], "name": "Red LED", "owned": 2, "needed": 3}]
        assert counts()["owned_count"] == 0
        report = _call(client, "list_projects", {})["projects"][0]["verification_report"]
        assert report["draft"] and report["status"] == "unverified"
        assert "Missing parts. You need 3 of Red LED. You have 2." in report["warnings"]
        write("update_project_variant", variant_id=small["id"], is_selected=True)
        assert counts()["owned_count"] == counts()["total_count"] == 1
        assert not counts()["shortages"]
        write("update_project_variant", variant_id=large["id"], is_selected=True)
        write("update_project_item", item_id=extra["id"], quantity_needed=1)
        assert counts()["owned_count"] == counts()["total_count"] == 2
        item = write("create_shopping_item", name="Case", quantity=1, fetch_metadata=False)
        assert counts()["to_buy_count"] == 1
        report = _call(client, "list_projects", {})["projects"][0]["verification_report"]
        assert not any("Missing parts." in w for w in report["warnings"])
        assert any("shopping list" in w for w in report["warnings"])
        _call(client, "move_shopping_to_inventory", {"item_id": item["id"]})
        assert counts()["to_buy_count"] == 0
        assert counts()["owned_count"] == counts()["total_count"] == 3
