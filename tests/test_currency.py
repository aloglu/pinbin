"""Currency handling: Pinbin never adds or compares prices in different currencies."""
from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from app.config import Settings
from app.db import (
    add_shopping_offer,
    create_shopping_item,
    init_db,
    optimize_shopping_carts,
    price_currency,
    upsert_retailer,
)


def _settings(tmp: Path) -> Settings:
    return Settings(
        local_dev_mode=True,
        cf_team_domain="",
        cf_policy_aud="",
        data_dir=tmp,
        seed_file=tmp / "none.json",
        max_upload_mb=10,
        mcp_enabled=False,
        mcp_read_only=False,
        mcp_api_token="",
    )


class PriceCurrencyTests(unittest.TestCase):
    def test_price_mark_then_store_then_default(self) -> None:
        self.assertEqual(price_currency("66.07 TL", None, "EUR"), "TRY")
        self.assertEqual(price_currency("€12", {"currency": "TRY"}, "TRY"), "EUR")
        self.assertEqual(price_currency("12", {"currency": "EUR"}, "TRY"), "EUR")
        self.assertEqual(price_currency("12", {"currency": "TL"}, "EUR"), "TRY")
        self.assertEqual(price_currency("12", None, "USD"), "USD")


class MixedCurrencyCartTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.settings = _settings(Path(self.tmp.name))
        init_db(self.settings)
        self.db = self.settings.db_path

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_mixed_currencies_are_not_added_or_compared(self) -> None:
        item = create_shopping_item(self.db, {"name": "OLED", "retailer": "shop-tr.example", "price": "100 TL"})
        add_shopping_offer(self.db, item["id"], {"retailer": "shop-eu.example", "price": "5 €"})
        other = create_shopping_item(self.db, {"name": "Button", "retailer": "shop-tr.example", "price": "10 TL"})
        self.assertTrue(other["id"])

        res = optimize_shopping_carts(self.db, mode="lowest_cost")
        self.assertFalse(res["costs_comparable"])
        self.assertIn("different currencies", res["note"])
        # 5 € is not "cheaper" than 100 TL: with no exchange rate, the item must stay on its store.
        self.assertEqual(res["changes_count"], 0)

        # A plan with carts in two currencies has no single total, only one total per currency.
        upsert_retailer(self.db, "shop-eu.example", {"name": "EU shop", "currency": "EUR"})
        create_shopping_item(self.db, {"name": "Switch", "retailer": "shop-eu.example", "price": "5"})
        res_all = optimize_shopping_carts(self.db, mode="fewest_orders")
        cur = res_all["current"]
        self.assertIsNone(cur["total"])
        self.assertTrue(cur["mixed_currencies"])
        # "5" has no mark, so it takes the store's currency (EUR), not the default (TRY).
        self.assertEqual(cur["totals_by_currency"], {"TRY": 110.0, "EUR": 5.0})

    def test_single_currency_still_compares_prices(self) -> None:
        item = create_shopping_item(self.db, {"name": "OLED", "retailer": "a.example", "price": "100 TL"})
        add_shopping_offer(self.db, item["id"], {"retailer": "b.example", "price": "80 TL"})
        res = optimize_shopping_carts(self.db, mode="lowest_cost")
        self.assertTrue(res["costs_comparable"])
        self.assertEqual(res["changes_count"], 1)
        self.assertEqual(res["changes"][0]["to_retailer"], "b.example")


if __name__ == "__main__":
    unittest.main()
