"""Refresh desktop-to-phone handoff codes after a release or homepage change."""
import json
import subprocess
from pathlib import Path

folder = Path(__file__).resolve().parent
root = folder.parents[1]
packages = json.loads((folder / 'packages.json').read_text())
catalog = json.loads((root / 'data/repos.json').read_text())
names = json.loads((folder / 'ids.json').read_text())
repos = {r['name']: r for cat in catalog['categories'] for r in cat['repos']}

for key in ('93', '125', '130', '144', '145', '208'):
    url = (packages[key]['files'][0]['url'] if key in packages
           else repos[names[key]]['homepage'])
    assert url.startswith('https://')
    target = root / f'software/media/qr-{key}.png'
    print(key, url)
    subprocess.run(['pnpm', 'dlx', 'qrcode@1.5.4', '--scale', '8', '--margin', '4',
                    '-e', 'M', '-o', str(target), url], check=True)
