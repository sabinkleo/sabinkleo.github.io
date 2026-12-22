import unittest
from datetime import datetime, timezone
from collect import clean_url, parse

class RadarTests(unittest.TestCase):
    def test_reject_foreign_url(self):
        self.assertIsNone(clean_url("https://evil.example/a", "github.blog"))
        self.assertIsNone(clean_url("http://github.blog/a", "github.blog"))
        self.assertEqual(clean_url("https://github.blog/a?utm=x", "github.blog"), "https://github.blog/a")

    def test_feed_and_dtd(self):
        source = ("GitHub", "https://github.blog/feed", "github.blog")
        body = b"<rss><channel><item><title>GitHub update</title><link>https://github.blog/a</link><pubDate>2026-12-17T10:00:00+00:00</pubDate></item></channel></rss>"
        now = datetime(2026, 12, 17, 12, tzinfo=timezone.utc)
        rows = parse(source, body, now)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["review"], "pendente")
        with self.assertRaises(ValueError):
            parse(source, b"<!DOCTYPE x><rss/>", now)

class EnrichmentTests(unittest.TestCase):
    def test_guard_blocks_unknown_verdict(self):
        from unittest.mock import patch
        from collect import enrich
        with patch.dict("os.environ", {"GROQ_API_KEY": "test", "GROQ_GUARD_MODEL": "guard"}, clear=True):
            with patch("collect.ai_json", return_value={"choices": [{"message": {"content": "malicious"}}]}):
                self.assertIsNone(enrich({"title": "test", "score": 4}))

    def test_guard_allows_benign(self):
        from unittest.mock import patch
        from collect import enrich
        with patch.dict("os.environ", {"GROQ_API_KEY": "test", "GROQ_GUARD_MODEL": "guard"}, clear=True):
            with patch("collect.ai_json", return_value={"choices": [{"message": {"content": "BENIGN"}}]}):
                self.assertIsNotNone(enrich({"title": "test", "score": 4}))
