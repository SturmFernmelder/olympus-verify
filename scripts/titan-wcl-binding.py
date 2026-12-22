"""Stage exactly one encrypted Worker binding for deploy-commit.sh.

Only runs inside the temporary exact-commit export. Never put a credential
in arguments, logs, a checkout, the public asset tree or the CI environment.
"""
import json
import os
from pathlib import Path
import sys
import tempfile
import time


def stage(root, dry):
    if root.parent != Path(tempfile.gettempdir()).resolve() or not root.name.startswith('tmp.'):
        raise ValueError()
    if dry:
        value = dict(id='offline', secret='fixture', guild=836891, since=1797359426)
    else:
        if os.name != 'nt' or sys.version_info < (3, 13):
            raise ValueError()
        sys.path.insert(0, str(root / 'watcher'))
        from raid_credentials412 import read_client, LOCATION
        settings = json.loads(LOCATION.with_name('raid-sources.json').read_text(encoding='utf-8-sig'))
        since = settings['guild_since']
        if (settings['guild'] != 836891 or settings['enabled'] is not True or
                settings['use_windows_client'] is not True or
                type(since) is not int or not 0 < since < time.time()):
            raise ValueError()
        client, secret = read_client()
        value = dict(id=client, secret=secret, guild=836891, since=since)
    # Python 3.13+ honors 0700 for Windows directories. The archive trap also
    # removes this directory on nonzero exit. The file is outside worker/.
    private = root / '.provision'
    private.mkdir(mode=0o700)
    with (private / 'binding.json').open('x', encoding='ascii') as dest:
        json.dump({'TITAN_WCL_CLIENT': json.dumps(value)}, dest)


if __name__ == '__main__':
    try:
        if sys.argv[1:] not in (['--dry-run'], ['--install']):
            raise ValueError()
        stage(Path(__file__).resolve().parents[1], sys.argv[1] == '--dry-run')
    except Exception:
        raise SystemExit('Titan binding not staged. Check the protected client and operator configuration.') from None
