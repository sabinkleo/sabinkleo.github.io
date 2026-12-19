import io
import json
import unittest
from unittest.mock import patch
from tools import vertice_ideas as agent


class Ideas(unittest.TestCase):
    def test_restricted_input(self):
        for target in ['http://example.org', 'https://user@example.org', 'https://example.org/?x=1']:
            with self.assertRaises(ValueError):
                agent.propose(target, 'dummy', 'model', 'public')

    @patch.object(agent, 'build_opener')
    def test_review(self, opener):
        def run(text):
            msg = json.dumps(dict.fromkeys(agent.FIELDS, text))
            raw = json.dumps({'choices':[{'message':{'content':msg}}]})
            opener.return_value.open.return_value = io.BytesIO(raw.encode())
            return agent.propose('https://example.org', 'dummy', 'test','public')
        self.assertIn('Teste de aceitação', run('Alterar o painel'))
        for value in ['dummy', 'https://example.org', '<iframe>']:
            with self.assertRaises(ValueError):
                run(value)
