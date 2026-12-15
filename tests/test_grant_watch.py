import json
import importlib.util
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import genlayer_stub

genlayer_stub.install()

CONTRACT_PATH = os.path.join(
    os.path.dirname(__file__), "..", "contract", "grant_watch.py"
)
spec = importlib.util.spec_from_file_location("grant_watch", CONTRACT_PATH)
gw = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gw)

REGISTRANT = genlayer_stub.Address("0x1111111111111111111111111111111111111111")
OTHER = genlayer_stub.Address("0x2222222222222222222222222222222222222222")
SOURCE = "https://example.com/roadmap"


class GrantWatchTest(unittest.TestCase):
    def setUp(self):
        genlayer_stub._Message.sender_address = REGISTRANT
        genlayer_stub._Web.page_text = (
            "Roadmap update: mainnet launch shipped in Q2, audit published."
        )
        genlayer_stub._Web.last_url = None
        genlayer_stub._Nondet.model_reply = {"verdict": "CONFIRMED"}
        self.c = gw.GrantWatch()
        # GenVM auto-initialises storage containers; mirror that locally.
        self.c.claims = genlayer_stub.TreeMap()
        self.c.history_entries = genlayer_stub.TreeMap()
        self.c.ids = genlayer_stub.DynArray()

    def register(self, project="Acme Protocol"):
        return self.c.register_claim(
            project,
            "Ship mainnet and publish the audit by the deadline.",
            SOURCE,
            "2026-Q2",
        )

    def claim(self, claim_id):
        return json.loads(self.c.get_claim(claim_id))

    def history(self, claim_id, offset=0, limit=50):
        return json.loads(
            self.c.get_history(claim_id, gw.u256(offset), gw.u256(limit))
        )

    def stats(self):
        return json.loads(self.c.get_stats())

    def test_register_and_read(self):
        cid = self.register()
        self.assertEqual(int(cid), 1)
        view = self.claim(cid)
        self.assertEqual(view["project"], "Acme Protocol")
        self.assertEqual(view["deadline_label"], "2026-Q2")
        self.assertEqual(view["source_url"], SOURCE)
        self.assertEqual(view["verdict"], "PENDING")
        self.assertEqual(view["checks"], 0)
        self.assertEqual(view["last_checker"], "")
        self.assertEqual(view["registrant"], str(REGISTRANT))
        self.assertEqual(len(view["promise_hash"]), 8)
        self.assertEqual(self.history(cid), [])
        self.assertEqual(self.stats()["pending"], 1)

    def test_check_confirmed_updates_state_history_and_stats(self):
        cid = self.register()
        self.assertEqual(self.c.check_claim(cid), "CONFIRMED")
        view = self.claim(cid)
        self.assertEqual(view["verdict"], "CONFIRMED")
        self.assertEqual(view["checks"], 1)
        self.assertEqual(view["last_checker"], str(REGISTRANT))
        entries = self.history(cid)
        self.assertEqual(len(entries), 1)
        self.assertEqual(entries[0]["check"], 1)
        self.assertEqual(entries[0]["verdict"], "CONFIRMED")
        self.assertEqual(entries[0]["source_url"], SOURCE)
        stats = self.stats()
        self.assertEqual(
            (stats["claims"], stats["checks"], stats["confirmed"],
             stats["pending"]),
            (1, 1, 1, 0),
        )
        # Validators must fetch the registered source, and the prompt must
        # carry the promise plus the injection and silence defences.
        self.assertEqual(genlayer_stub._Web.last_url, SOURCE)
        prompt = genlayer_stub._Nondet.last_prompt
        self.assertIn("publish the audit", prompt)
        self.assertIn("mainnet launch shipped", prompt)
        self.assertIn("untrusted data", prompt)
        self.assertIn("Silence is not contradiction", prompt)

    def test_check_contradicted_and_unverifiable(self):
        cid = self.register()
        genlayer_stub._Nondet.model_reply = {"verdict": "contradicted"}
        self.assertEqual(self.c.check_claim(cid), "CONTRADICTED")
        genlayer_stub._Nondet.model_reply = {"verdict": "UNVERIFIABLE"}
        self.assertEqual(self.c.check_claim(cid), "UNVERIFIABLE")
        self.assertEqual(self.claim(cid)["verdict"], "UNVERIFIABLE")
        stats = self.stats()
        self.assertEqual(
            (stats["contradicted"], stats["unverifiable"], stats["checks"]),
            (1, 1, 2),
        )

    def test_recheck_by_anyone_appends_public_history(self):
        cid = self.register()
        self.assertEqual(self.c.check_claim(cid), "CONFIRMED")
        # A different account rechecks later; the verdict can flip and
        # both results stay in the public history.
        genlayer_stub._Message.sender_address = OTHER
        genlayer_stub._Nondet.model_reply = {"verdict": "CONTRADICTED"}
        self.assertEqual(self.c.check_claim(cid), "CONTRADICTED")
        view = self.claim(cid)
        self.assertEqual(view["checks"], 2)
        self.assertEqual(view["last_checker"], str(OTHER))
        entries = self.history(cid)
        self.assertEqual(
            [e["verdict"] for e in entries], ["CONFIRMED", "CONTRADICTED"]
        )
        self.assertEqual(entries[1]["checker"], str(OTHER))
        stats = self.stats()
        # Pending drops only on the first check, not on rechecks.
        self.assertEqual(
            (stats["pending"], stats["confirmed"], stats["contradicted"]),
            (0, 1, 1),
        )

    def test_off_list_verdict_is_rejected_without_state_change(self):
        cid = self.register()
        genlayer_stub._Nondet.model_reply = {"verdict": "PROBABLY"}
        with self.assertRaises(Exception):
            self.c.check_claim(cid)
        self.assertEqual(self.claim(cid)["verdict"], "PENDING")
        self.assertEqual(self.claim(cid)["checks"], 0)
        self.assertEqual(self.history(cid), [])
        self.assertEqual(self.stats()["checks"], 0)

    def test_validator_disagreement_writes_nothing(self):
        cid = self.register()
        # Leader says CONFIRMED, validator independently says CONTRADICTED.
        genlayer_stub._Nondet.model_reply = [
            {"verdict": "CONFIRMED"},
            {"verdict": "CONTRADICTED"},
        ]
        with self.assertRaises(Exception):
            self.c.check_claim(cid)
        self.assertEqual(self.claim(cid)["checks"], 0)
        self.assertEqual(self.history(cid), [])
        self.assertEqual(self.stats()["confirmed"], 0)

    def test_bad_source_urls(self):
        for bad in (
            "http://example.com/roadmap",
            "https://localhost/roadmap",
            "https://node.local/roadmap",
            "https://127.0.0.1/roadmap",
            "https://192.168.1.5/roadmap",
            "https://10.0.0.9/roadmap",
            "https://172.16.0.4/roadmap",
            "https://169.254.1.1/roadmap",
            "https://nodot/roadmap",
            "https://user:pass@example.com/roadmap",
            "https://example.com@127.0.0.1/roadmap",
            "",
        ):
            with self.assertRaises(Exception, msg=bad):
                self.c.register_claim("Acme", "promise", bad, "2026-Q2")
        self.assertEqual(self.stats()["claims"], 0)

    def test_length_and_empty_guards(self):
        cases = (
            ("", "promise", SOURCE, "2026-Q2"),
            ("x" * 121, "promise", SOURCE, "2026-Q2"),
            ("Acme", "", SOURCE, "2026-Q2"),
            ("Acme", "x" * 1001, SOURCE, "2026-Q2"),
            ("Acme", "promise", SOURCE, ""),
            ("Acme", "promise", SOURCE, "x" * 81),
        )
        for args in cases:
            with self.assertRaises(Exception, msg=str(args)[:60]):
                self.c.register_claim(*args)
        self.assertEqual(self.stats()["claims"], 0)

    def test_unknown_claim(self):
        missing = gw.u256(99)
        with self.assertRaises(Exception):
            self.c.get_claim(missing)
        with self.assertRaises(Exception):
            self.c.check_claim(missing)
        with self.assertRaises(Exception):
            self.c.get_history(missing, gw.u256(0), gw.u256(10))

    def test_duplicate_registration_gets_own_id_same_hash(self):
        first = self.register()
        second = self.register()
        self.assertEqual((int(first), int(second)), (1, 2))
        self.assertEqual(
            self.claim(first)["promise_hash"],
            self.claim(second)["promise_hash"],
        )
        self.assertEqual(self.stats()["pending"], 2)

    def test_list_pagination_and_stats_across_claims(self):
        for i in range(5):
            self.register(project=f"Project {i}")
        self.assertEqual(
            json.loads(self.c.list_ids(gw.u256(0), gw.u256(2))), [1, 2]
        )
        self.assertEqual(
            json.loads(self.c.list_ids(gw.u256(4), gw.u256(50))), [5]
        )
        self.assertEqual(json.loads(self.c.list_ids(gw.u256(9), gw.u256(10))), [])
        self.c.check_claim(gw.u256(1))
        stats = self.stats()
        self.assertEqual(
            (stats["claims"], stats["pending"], stats["confirmed"]),
            (5, 4, 1),
        )

    def test_history_pagination(self):
        cid = self.register()
        for verdict in ("UNVERIFIABLE", "UNVERIFIABLE", "CONFIRMED"):
            genlayer_stub._Nondet.model_reply = {"verdict": verdict}
            self.c.check_claim(cid)
        self.assertEqual(
            [e["check"] for e in self.history(cid, offset=0, limit=2)], [1, 2]
        )
        self.assertEqual(
            [e["check"] for e in self.history(cid, offset=2, limit=50)], [3]
        )
        self.assertEqual(self.history(cid, offset=3, limit=10), [])


if __name__ == "__main__":
    unittest.main()
