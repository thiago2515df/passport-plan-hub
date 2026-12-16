import importlib.util
import sqlite3
import unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location("migration", Path(__file__).with_name("migrate-bunny.py"))
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def process(batch, conn):
    oks = []
    def holds(cond):
        match cond:
            case None: return True
            case {"type":"ok","step": idx}: return oks[idx]
            case {"type":"not","cond": nested}: return not holds(nested)
        raise AssertionError(cond)
    for step in batch["batch"]["steps"]:
        if not holds(step.get("condition")):
            oks.append(False)
            continue
        try:
            conn.execute(step["stmt"]["sql"])
            oks.append(True)
        except sqlite3.Error:
            oks.append(False)
    return oks

class TestMigration(unittest.TestCase):
    def test_apply_and_verify_expected_tables(self):
        con=sqlite3.connect(":memory:")
        for _ in range(2):
            result=process(m.make_batch(m.statements()), con)
            self.assertTrue(result[-2])
        tables={r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertEqual(tables, m.NAMES)
    def test_error_rolls_back_every_table(self):
        con=sqlite3.connect(":memory:")
        statements=m.statements()
        result=process(m.make_batch([*statements[:3], "INVALID SQL", *statements[3:]]), con)
        self.assertFalse(result[-2])
        self.assertTrue(result[-1])
        self.assertEqual(con.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table'").fetchone(), (0,))
if __name__ == "__main__": unittest.main()
