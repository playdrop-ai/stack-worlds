"""Bundle validated sets and their rendered previews. Python 3.10 or later."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def make(layouts: Path, previews: Path, archive: Path):
    tools = Path(__file__).resolve().parent
    repo = tools.parents[1]
    entries = json.loads((layouts / 'index.json').read_text())
    stills = json.loads((previews / 'proof.json').read_text())
    files = {n: repo / n for n in ('ART-LICENSE.md', 'LICENSE')}
    files['README.md'] = tools / 'README.md'
    files['index.json'] = layouts / 'index.json'
    grid = any(r.get('grid') for r in entries)
    edition = entries[0].get('edition', 'frontier' if grid else 'arcade')
    assert edition in ('forge', 'atlas', 'frontier', 'arcade')
    assert all(entry.get('edition', 'frontier' if grid else 'arcade') == edition for entry in entries)
    count = json.loads((tools / (edition + '.json')).read_text())['designs'] if grid else 689
    assert len(stills) == sum(r['kind'] != 'icon' for r in entries)
    assert len({s for r in entries for s in r['ids']}) == sum(len(r['ids']) for r in entries) == count
    for entry in entries:
        key = entry['key']
        assert key.replace('-', '').isalnum()
        fname = key + ('.png' if entry['kind'] == 'icon' else '.glb')
        assert fname == entry['filename']
        primary = layouts / fname
        assert sha256(primary.read_bytes()).hexdigest() == entry['sha']
        files[fname] = primary
        if entry['kind'] != 'icon':
            receipt, = [r for r in stills if r['key'] == key]
            shot = previews / (key + '.png')
            assert receipt['sha'] == sha256(shot.read_bytes()).hexdigest()
            assert receipt['model'] == entry['sha']
            assert receipt['source'] == entry['clips']
            files['previews/' + key + '.png'] = shot
    assert len(files) == 4 + len(entries) + len(stills)
    manifest = []
    with ZipFile(archive, 'x') as z:
        def write(name, data):
            item = ZipInfo(name, (2026, 12, {"forge": 18, "atlas": 17}.get(edition, 16), 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            z.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=7)
        for name, path in sorted(files.items()):
            assert not path.is_symlink() and path.is_file()
            data = path.read_bytes()
            write(name, data)
            manifest.append(sha256(data).hexdigest() + '  ' + name + '\n')
        write('SHA256SUMS', ''.join(manifest).encode())
    with ZipFile(archive) as z:
        assert z.testzip() is None
        for name, path in files.items():
            assert z.read(name) == path.read_bytes()
    print(archive.name, len(files) + 1, 'entries', archive.stat().st_size, 'bytes')


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('Run without -O to enable all checks.')
    parser = ArgumentParser(description=__doc__)
    for field in ('layouts', 'previews', 'archive'):
        parser.add_argument(field, type=Path)
    make(**vars(parser.parse_args()))
