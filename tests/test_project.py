"""Run with: python3 -m unittest discover tests"""
import json
import shutil
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import build  # noqa: E402
import server  # noqa: E402


class BuildTest(unittest.TestCase):
    def test_real_content_is_valid(self):
        result = build.build(build.load_all())
        self.assertGreater(len(result["rows"]), 1000)
        self.assertTrue(all(len(r) >= 16 for r in result["rows"]))

    def test_rulers_are_complete_and_linked(self):
        data = build.load_all()
        houses = build.build_rulers(data)
        self.assertEqual(sum(len(h["rulers"]) for h in houses), len(data["rulers"]))
        data["rulers"][1]["id"] = data["rulers"][0]["id"]
        data["rulers"][2]["house"] = "nowhere"
        self.assertEqual(len(build.check_rulers(data)), 2)

    def test_every_ruler_can_be_read_about(self):
        data = build.load_all()
        for house in build.build_rulers(data):
            for ruler in house["rulers"]:
                self.assertGreaterEqual(sum(map(len, ruler["sources"].values())), 1, ruler["id"])
        data["ruler_sources"][0]["ref"] = "明史|no such chapter"
        self.assertEqual(len(build.check_ruler_sources(data)), 1)

    def test_extras(self):
        extras = build.build_extras(build.load_all())
        self.assertGreater(len(extras["daily"]), 200)
        self.assertGreaterEqual(len(extras["stories"]), 5)
        for both in extras["stories"].values():
            self.assertEqual([b[0] for b in both["en"]["blocks"]].count("image"), [b[0] for b in both["zh"]["blocks"]].count("image"))
        row = dict.fromkeys(build.columns("daily"), "x") | {"month": "2", "day": "31", "year": "1900", "link": ""}
        self.assertTrue(build.check_table("daily", [row], set()))

    def test_problems_are_reported_with_row_numbers(self):
        row = dict.fromkeys(build.columns("events"), "x") | {"start": "1700", "end": "1600", "link": "example.com"}
        problems = build.check_table("events", [row], {"qing"})
        self.assertTrue(any("row 2" in p and "later than" in p for p in problems))
        self.assertTrue(any("http" in p for p in problems))


class ServerTest(unittest.TestCase):
    """Works on a copy of the content, so your files are never touched."""

    @classmethod
    def setUpClass(cls):
        cls.folder = Path(tempfile.mkdtemp())
        shutil.copytree(ROOT / "content", cls.folder / "content")
        cls.kept = (build.CONTENT, server.BACKUPS, build.write)
        build.CONTENT, server.BACKUPS = cls.folder / "content", cls.folder / "backups"
        cls.written = []
        build.write = lambda result, path=None: cls.written.append(result)
        real_read, real_build = build.read_table, build.build
        cls.real = (real_read, real_build)
        build.read_table = lambda table, folder=None: real_read(table, build.CONTENT)
        build.build = lambda data, folder=None: real_build(data, build.CONTENT)
        server.Handler.token = "secret"
        server.Handler.log_message = lambda *args: None
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        build.CONTENT, server.BACKUPS, build.write = cls.kept
        build.read_table, build.build = cls.real
        shutil.rmtree(cls.folder)

    def call(self, path, body=None, token="secret"):
        request = urllib.request.Request(self.base + path, method="PUT" if body is not None else "GET",
                                         data=json.dumps(body).encode() if body is not None else None,
                                         headers={"X-Archive-Token": token})
        try:
            with urllib.request.urlopen(request) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as error:
            with error:
                return error.code, json.load(error)

    def test_save_needs_the_token(self):
        _, table = self.call("/api/tables/events")
        self.assertEqual(self.call("/api/tables/events", table, token="wrong")[0], 401)

    def test_save_check_conflict_and_backup(self):
        _, table = self.call("/api/tables/events")
        old = table["version"]
        table["rows"][0]["title_en"] = "Changed, \"quoted\"\nand on two lines"
        status, answer = self.call("/api/tables/events", table)
        self.assertEqual(status, 200, answer)
        _, again = self.call("/api/tables/events")
        self.assertEqual(again["rows"][0]["title_en"], table["rows"][0]["title_en"])
        self.assertEqual(len(again["rows"]), len(table["rows"]))
        self.assertTrue(list((self.folder / "backups").glob("events-*.csv")))
        self.assertTrue(self.written)
        self.assertEqual(self.call("/api/tables/events", {"version": old, "rows": table["rows"]})[0], 409)
        again["rows"][0]["start"] = "long ago"
        self.assertEqual(self.call("/api/tables/events", again)[0], 422)

    def test_unknown_table_and_bad_body(self):
        self.assertEqual(self.call("/api/tables/..%2f..%2fbuild")[0], 404)
        self.assertEqual(self.call("/api/tables/events", {"rows": 3})[0], 400)

    def test_search(self):
        _, traditional = self.call("/api/search?q=" + quote("蘇軾"))
        _, simple = self.call("/api/search?q=" + quote("苏轼"))
        self.assertGreater(simple["total"], 0)
        self.assertEqual(simple["total"], traditional["total"])
        _, events = self.call("/api/search?kind=event&from=1550&to=1560")
        self.assertIn("Shaanxi earthquake", [r["title"] for r in events["results"]])
        self.assertEqual(self.call("/api/search?from=soon")[0], 400)


if __name__ == "__main__":
    unittest.main()
