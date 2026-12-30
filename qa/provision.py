"""Contract tests for the offline generator. Uses synthetic data in temporary storage."""
from pathlib import Path
import json
import os
import secrets
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from provision import ROLES, provision, write_pair, validate


class ProvisionTests(unittest.TestCase):
    def setUp(self):
        self.values = {name: secrets.token_urlsafe(24) for name in ROLES}

    def test_validation(self):
        for bad in ('short', 'x' * 129, 'x' * 23 + '\n', 'x' * 23 + ' ', self.values['Reception']):
            with self.assertRaises(ValueError):
                validate(dict(self.values, Manager=bad), 'release')
        with self.assertRaises(ValueError):
            validate(self.values, 'unknown')
        with self.assertRaises(ValueError):
            validate({'Manager':self.values['Manager']}, 'release')

    def test_file_safety(self):
        settings = provision(self.values, 'test')
        self.assertEqual(set(settings), {'CLINIC_TEST_AUTH_V2', 'CLINIC_TEST_PEPPER_V2'})
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / 'settings'
            write_pair(out, settings)
            with self.assertRaises(FileExistsError):
                write_pair(out, settings)
            for f in out.iterdir():
                self.assertTrue(f.read_text() == settings[f.name])
                if os.name == 'posix':
                    self.assertEqual(f.stat().st_mode & 0o077, 0)
            other = Path(tmp) / 'partial'
            real_open = os.open
            def interrupted(name, *args):
                if str(name).endswith('_PEPPER_V2'):
                    raise OSError('Simulated partial write')
                return real_open(name, *args)
            with patch('os.open', side_effect=interrupted), self.assertRaises(OSError):
                write_pair(other, settings)
            self.assertFalse(other.exists())

    def test_full_rotation(self):
        # Keep both other passwords unchanged and change only the Manager input.
        old = provision(self.values, 'release')
        updated = dict(self.values, Manager=secrets.token_urlsafe(24))
        new = provision(updated, 'release')
        self.assertTrue(old['CLINIC_PEPPER_V2'] != new['CLINIC_PEPPER_V2'])
        self.assertTrue(json.loads(old['CLINIC_AUTH_V2'])['seed'] != json.loads(new['CLINIC_AUTH_V2'])['seed'])
        for pw in updated.values():
            self.assertTrue(pw not in json.dumps(new), 'Plaintext in generated record')
        # Feed only disposable data through stdin, never via command-line arguments.
        run = """const {exercise}=require('./qa/auth-template.cjs');
        const {settings,passwords}=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
        exercise(settings,passwords).catch(()=>{process.exitCode=1});"""
        subprocess.run(['node','-e',run], input=json.dumps({'settings':new,'passwords':updated}),
                       text=True, cwd=ROOT, check=True)


if __name__ == '__main__':
    unittest.main()
