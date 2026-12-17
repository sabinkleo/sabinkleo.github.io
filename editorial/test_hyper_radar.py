import json
import unittest
from .hyper_radar import render


class HyperRadarTests(unittest.TestCase):
    def test_only_approved_records_are_public(self):
        approved = {"content_status": "approved", "title": "Título <seguro>", "summary": "Resumo",
                    "published_at": "2026-12-17T12:00:00Z", "slug": "exemplo", "category": "Tecnologia"}
        candidate = dict(approved, content_status="candidate", slug="rascunho")
        result = render([approved, candidate])
        self.assertEqual(len(json.loads(result["hyper-radar/data.json"])["articles"]), 1)
        self.assertIn("&lt;seguro&gt;", result["hyper-radar/index.html"])
        self.assertNotIn("rascunho", result["hyper-radar/index.html"])
