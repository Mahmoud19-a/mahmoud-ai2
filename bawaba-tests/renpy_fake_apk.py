#!/usr/bin/env python3
"""Builds a test APK laid out the way Ren'Py's Android packager (RAPT) lays out a game, from a Ren'Py game folder.

Not a working Android app: it only carries what Bawaba reads.
  assets/x-game/...      the game files, every path part prefixed with "x-" (as RAPT does)
  images/ packed into an RPA-3.0 archive (as most released games do), to test unpacking
  assets/private.mp3     a tar.gz with the Python version folder Bawaba uses to tell Ren'Py 7 from 8
  lib/arm64-v8a/librenpython.so   empty, so the APK is recognised as Ren'Py

usage: renpy_fake_apk.py --major 8 --proto 5 game_dir out.apk
"""
import argparse
import io
import os
import pickle
import tarfile
import zipfile
import zlib

ap = argparse.ArgumentParser()
ap.add_argument('--major', type=int, default=8)
ap.add_argument('--proto', type=int, default=pickle.HIGHEST_PROTOCOL)
ap.add_argument('game')
ap.add_argument('out')
a = ap.parse_args()


def xname(rel):
    return '/'.join('x-' + p for p in rel.split('/'))


def rpa(files, proto):
    key = 0x42424242
    f = io.BytesIO()
    f.write(b'RPA-3.0 XXXXXXXXXXXXXXXX XXXXXXXX\n')
    index = {}
    for name, data in files:
        f.write(b'Made with Ren\'Py.')
        offset = f.tell()
        f.write(data)
        index[name] = [(offset ^ key, len(data) ^ key, b'')]
    indexoff = f.tell()
    f.write(zlib.compress(pickle.dumps(index, proto)))
    f.seek(0)
    f.write(b'RPA-3.0 %016x %08x\n' % (indexoff, key))
    return f.getvalue()


files = []
for root, dirs, names in os.walk(a.game):
    dirs[:] = [d for d in dirs if d not in ('saves', 'cache', '__pycache__')]
    for n in names:
        p = os.path.join(root, n)
        files.append((os.path.relpath(p, a.game).replace(os.sep, '/'), p))
files.sort()

packed = [(rel, open(p, 'rb').read()) for rel, p in files if rel.startswith('images/')]
loose = [(rel, p) for rel, p in files if not rel.startswith('images/')]

tar = io.BytesIO()
with tarfile.open(fileobj=tar, mode='w:gz') as t:
    py = 'python2.7' if a.major == 7 else 'python3.12'
    for name, body in (('main.py', b'# test\n'), ('lib/%s/site.py' % py, b'# test\n')):
        ti = tarfile.TarInfo(name)
        ti.size = len(body)
        t.addfile(ti, io.BytesIO(body))

store = ('.png', '.jpg', '.jpeg', '.webp', '.ogg', '.mp3', '.opus', '.rpa')
with zipfile.ZipFile(a.out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('classes.dex', b'dex\n035\0')
    z.writestr('lib/arm64-v8a/librenpython.so', b'')
    z.writestr('assets/private.mp3', tar.getvalue(), zipfile.ZIP_STORED)
    for rel, p in loose:
        z.write(p, 'assets/x-game/' + xname(rel), zipfile.ZIP_STORED if rel.lower().endswith(store) else zipfile.ZIP_DEFLATED)
    if packed:
        z.writestr('assets/x-game/' + xname('images.rpa'), rpa(packed, a.proto), zipfile.ZIP_DEFLATED)
    icon = os.path.join(a.game, 'gui', 'window_icon.png')
    if os.path.exists(icon):
        z.write(icon, 'res/mipmap-xxxhdpi-v4/icon.png', zipfile.ZIP_STORED)
print('wrote %s: %d loose files, %d files in images.rpa, %d bytes' % (a.out, len(loose), len(packed), os.path.getsize(a.out)))
