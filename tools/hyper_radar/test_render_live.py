import unittest
from render_live import render


class LiveTests(unittest.TestCase):
    def test_escapes_and_limits_sources(self):
        row = {"title": "<script>alert(1)</script>", "source": "GitHub",
               "url": "https://github.blog/a", "score": 7}
        html, md, public = render({"date": "2026-12-17", "candidates": [row]})
        self.assertNotIn("<script>", html)
        self.assertIn("&lt;script&gt;", html)
        self.assertIn("github.blog/a", md)
        self.assertEqual(public["candidates"][0]["score"], 7)
        with self.assertRaises(ValueError):
            render({"candidates": [dict(row, url="https://evil.example/a")]})
