"""Offline SQLite plan and uniqueness regression for the signup lookup."""
import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOOKUP = "SELECT * FROM signups WHERE email = ?1 AND kind = ?2 AND topic IS ?3"


class SignupLookupTest(unittest.TestCase):
    def test_index_keeps_both_topic_shapes_and_constraints(self):
        self.assertIn(LOOKUP, (ROOT / "src/worker.js").read_text())
        with sqlite3.connect(":memory:") as db:
            for name in ("0001_init.sql", "0007_signups_email_kind_idx.sql"):
                db.executescript((ROOT / "migrations" / name).read_text())
            insert = "INSERT INTO signups (email,kind,topic,token,created_at) VALUES (?,?,?,?,?)"
            for kind, topic in (("newsletter", None), ("waitlist", "preview")):
                keys = ("sample@example.invalid", kind, topic)
                bindings = dict(zip(("1", "2", "3"), keys))
                db.execute(insert, (*keys, kind, "2026-01-01"))
                self.assertEqual(len(db.execute(LOOKUP, bindings).fetchall()), 1)
                plan = db.execute("EXPLAIN QUERY PLAN " + LOOKUP, bindings).fetchall()
                self.assertTrue(any("SEARCH signups" in row[3] and "signups_email_kind_lookup" in row[3] for row in plan), plan)
                with self.assertRaises(sqlite3.IntegrityError):
                    db.execute(insert, (*keys, kind + "-duplicate", "2026-01-01"))


if __name__ == "__main__":
    unittest.main()
