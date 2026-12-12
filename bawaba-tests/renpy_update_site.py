#!/usr/bin/env python3
"""Makes the files of a Ren'Py update server for a game, with Ren'Py's own update generator (renpy/update/).

This is what a downloader game's updater.start_game_download(url) fetches: updates.json, the file list
rpu/gameonly.files.rpu and the block files rpu/<hash>.rpu. Used to test Bawaba's download of such games.

usage: renpy_update_site.py <renpy source folder> <folder holding game/> <out folder> [max block MB]
"""
import hashlib
import importlib.util
import json
import os
import sys
import types

renpy_src, base, out = (os.path.abspath(p) for p in sys.argv[1:4])
max_mb = int(sys.argv[4]) if len(sys.argv) > 4 else 3


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec)
    sys.modules[name] = m
    spec.loader.exec_module(m)
    return m


# only the update modules, not all of Ren'Py
pkg = types.ModuleType('renpy')
pkg.__path__ = []
sys.modules['renpy'] = pkg
load('renpy.compat', os.path.join(renpy_src, 'renpy/compat/__init__.py'))
upd = types.ModuleType('renpy.update')
upd.__path__ = [os.path.join(renpy_src, 'renpy/update')]
sys.modules['renpy.update'] = upd
common = load('renpy.update.common', os.path.join(renpy_src, 'renpy/update/common.py'))
generate = load('renpy.update.generate', os.path.join(renpy_src, 'renpy/update/generate.py'))

rpu = os.path.join(out, 'rpu')
os.makedirs(rpu, exist_ok=True)
os.chdir(base)
fl = common.FileList()
fl.scan('.')
for f in fl.files:
    f.name = f.name.replace('./', '')
bg = generate.BlockGenerator(rpu, max_rpu_size=max_mb * 1024 * 1024)
bg.generate('gameonly', fl)
with open(os.path.join(rpu, 'gameonly.files.rpu'), 'rb') as f:
    digest = hashlib.sha256(f.read()).hexdigest()
with open(os.path.join(out, 'updates.json'), 'w') as f:
    json.dump({'gameonly': {'version': '1.0', 'pretty_version': '1.0', 'rpu_url': 'rpu/gameonly.files.rpu', 'rpu_digest': digest}}, f)
print('blocks', len(bg.blocks), 'files', len(fl.files))
