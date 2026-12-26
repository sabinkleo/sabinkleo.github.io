# A importação permite usar io neste módulo. Procure a próxima referência a esse nome.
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
            stream = io.BytesIO(raw.encode())
            stream.status = 200
            opener.return_value.open.return_value = stream
            return agent.propose('https://example.org', 'dummy', 'test','public')
        self.assertIn('Teste de aceitação', run('Alterar o painel'))
        for value in ['dummy', 'https://example.org', '<iframe>']:
            with self.assertRaises(ValueError):
                run(value)

    @patch.object(agent, 'build_opener')
    def test_recovery(self, opener):
        for plain, text in [(True, '\n'.join(k+': Alterar o painel' for k in agent.FIELDS)),
                            (False,'Resultado: '+json.dumps(dict.fromkeys(agent.FIELDS,['Alterar','o painel'])))]:
            raw = json.dumps({'choices':[{'message':{'content':text}}]})
            stream = io.BytesIO(raw.encode())
            stream.status = 200
            opener.return_value.open.return_value = stream
            self.assertIn('Alterar o painel',agent.propose('https://example.org','dummy','test','sample',plain))
