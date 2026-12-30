"""Create a matched, private pair of Apps Script settings. No Google API calls."""
import base64
import getpass
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import sys
import warnings

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROLES = ('Manager', 'Reception', 'Secretary')
PREFIX = {'test': 'CLINIC_TEST_', 'release': 'CLINIC_'}


def b64(value):
    return base64.b64encode(value).decode('ascii')


def validate(passwords, environment):
    if environment not in PREFIX or set(passwords) != set(ROLES):
        raise ValueError('Expected a supported environment and all three account names.')
    for password in passwords.values():
        if (not isinstance(password, str) or not 16 <= len(password) <= 128
                or not password.isascii() or not password.isprintable() or ' ' in password):
            raise ValueError('Use 16–128 printable ASCII characters without spaces.')
    if len(set(passwords.values())) != len(ROLES):
        raise ValueError('Choose different passwords for the three roles.')


def provision(passwords, environment):
    """Generate only current v2 configurations, including during a full rotation."""
    validate(passwords, environment)
    pepper = b64(secrets.token_bytes(32))
    seed = secrets.token_hex(24)

    def verifier(role, purpose):
        context = f'Clinic-v2:{seed}:{purpose}:{role.lower()}'.encode()
        proof = hashlib.pbkdf2_hmac('sha256', passwords[role].encode(), context, 600_000, 32)
        message = f'{role}:{purpose}:{b64(proof)}'.encode()
        return b64(hmac.digest(pepper.encode(), message, 'sha256'))

    salt, iv = secrets.token_bytes(24), secrets.token_bytes(12)
    key = hashlib.pbkdf2_hmac('sha256', passwords['Manager'].encode(), salt, 1_000_000, 32)
    plaintext = json.dumps(passwords, separators=(',', ':')).encode()
    blob = AESGCM(key).encrypt(iv, plaintext, b'Clinic-v2:manager-vault')
    accounts = {role: {'login': verifier(role, 'login')} for role in ROLES}
    accounts['Manager']['view'] = verifier('Manager', 'view')
    record = dict(v=2, env=environment, seed=seed, accounts=accounts,
                  vault=dict(salt=b64(salt), iv=b64(iv), blob=b64(blob)))
    prefix = PREFIX[environment]
    return {prefix + 'AUTH_V2': json.dumps(record, separators=(',', ':')),
            prefix + 'PEPPER_V2': pepper}


def write_pair(directory, settings):
    """Write a fresh directory. Never modify a previous pair, even on failure."""
    directory.mkdir(mode=0o700, parents=False, exist_ok=False)
    written = []
    try:
        for name, value in settings.items():
            destination = directory / name
            fd = os.open(destination, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            written.append(destination)
            with os.fdopen(fd, 'w', encoding='ascii') as stream:
                stream.write(value)
    except BaseException:
        for path in written:
            path.unlink(missing_ok=True)
        directory.rmdir()
        raise


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in PREFIX or not sys.stdin.isatty():
        sys.exit('Run provision.py test|release <new-private-directory> in a trusted terminal.')
    directory = Path(sys.argv[2]).expanduser().resolve()
    if directory.is_relative_to(Path(__file__).resolve().parents[1]):
        sys.exit('Choose a new private folder outside this checkout.')
    if directory.exists() or not directory.parent.is_dir():
        sys.exit('Choose a new destination folder under an existing private directory.')
    passwords = {}
    with warnings.catch_warnings():
        warnings.simplefilter('error', getpass.GetPassWarning)
        for role in ROLES:
            value = getpass.getpass(role + ' password: ')
            if not hmac.compare_digest(value.encode(), getpass.getpass('Confirm: ').encode()):
                sys.exit('Values did not match. No files created.')
            passwords[role] = value
    write_pair(directory, provision(passwords, sys.argv[1]))
    print('Created the two settings. Protect both files. No remote changes were made.')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, getpass.GetPassWarning, EOFError) as error:
        sys.exit(f'Provisioning stopped: {error}')
