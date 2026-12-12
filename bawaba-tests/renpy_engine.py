#!/usr/bin/env python3
"""Packs Ren'Py's web engine, taken from a web build made with the Ren'Py SDK, into the zip Bawaba downloads.

The zip holds:
  the engine files of the web build (renpy.js, renpy.wasm, renpy.data, renpy-pre.js, ...), unchanged;
  base.zip     the engine's own part of game.zip (main.py and the renpy/ package), stored uncompressed;
               bawaba.html writes it into the engine's file system before the game starts;
  bawaba.html  the build's index.html with the engine files loaded from /__engine/<name>/, so one engine
               serves every game: each game folder only has its own game.zip and its streamed images/music.

usage: renpy_engine.py --name renpy-8.6 --version 8.6.2 --license LICENSE.txt webout out.zip
"""
import argparse
import io
import os
import re
import sys
import zipfile

ap = argparse.ArgumentParser()
ap.add_argument('--name', required=True)
ap.add_argument('--version', required=True)
ap.add_argument('--license')
ap.add_argument('webout')
ap.add_argument('out')
a = ap.parse_args()

ENG = '/__engine/%s/' % a.name
SKIP = {'game.zip', 'index.html', 'index.html.symbols', 'service-worker.js', 'manifest.json', 'hash.txt',
        'files.txt', 'renpy-version.txt', 'web-icon.png', 'wavedash.toml'}
runtime = sorted(f for f in os.listdir(a.webout) if os.path.isfile(os.path.join(a.webout, f)) and f not in SKIP)
print('engine files:', runtime)

# the engine's part of game.zip
game = zipfile.ZipFile(os.path.join(a.webout, 'game.zip'))
base = io.BytesIO()
nbase = 0
with zipfile.ZipFile(base, 'w', zipfile.ZIP_STORED) as bz:
    for zi in game.infolist():
        n = zi.filename
        if n.startswith('game/') or n.startswith('_placeholders/') or n.endswith('/'):
            continue
        bz.writestr(zipfile.ZipInfo(n, zi.date_time), game.read(zi))
        nbase += 1
print('base.zip: %d files, %d bytes' % (nbase, base.tell()))

# Python 2 (Ren'Py 7) recompiles a module when its .py file's time differs from the time stored in its
# .pyo/.pyc, and a zip keeps times only to two seconds: the loader sets each .py file's exact time.
import json
import struct
mtimes = {}
names = set(game.namelist())
for n in names:
    if n.startswith('game/') or not n.endswith('.py'):
        continue
    for c in (n + 'o', n + 'c'):
        if c in names:
            head = game.read(c)[:16]
            if len(head) >= 8 and head[2:4] == b'\r\n':
                magic = struct.unpack('<H', head[:2])[0]
                t = struct.unpack('<I', head[4:8] if magic < 3000 else head[8:12])[0]
                if t:
                    mtimes[n] = t
            break
print('exact times for %d .py files' % len(mtimes))

# Writes base.zip (stored entries) into the file system, as a run dependency before main() starts.
# Module.locateFile makes the engine load renpy.wasm / renpy.data (and Ren'Py 7's *.data) from the engine folder.
LOADER = r"""
(function () {
  var ENG = '__ENG__', MT = __MTIMES__;
  var M = window.Module = window.Module || {};
  M.locateFile = function (p) { return ENG + p; };
  if (!__BASE__) return;
  M.preRun = M.preRun || [];
  M.preRun.unshift(function () {
    var F = M.FS || window.FS;
    M.addRunDependency('bawabaBase');
    fetch(ENG + 'base.zip').then(function (r) {
      if (!r.ok) throw new Error('base.zip ' + r.status);
      return r.arrayBuffer();
    }).then(function (buf) {
      var u8 = new Uint8Array(buf), dv = new DataView(buf), dec = new TextDecoder();
      var e = u8.length - 22;
      while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
      if (e < 0) throw new Error('base.zip is not a zip');
      var n = dv.getUint16(e + 10, true), off = dv.getUint32(e + 16, true), made = {};
      for (var i = 0; i < n; i++) {
        var size = dv.getUint32(off + 20, true), nl = dv.getUint16(off + 28, true),
            xl = dv.getUint16(off + 30, true), cl = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
        var name = dec.decode(u8.subarray(off + 46, off + 46 + nl));
        off += 46 + nl + xl + cl;
        if (name.slice(-1) === '/') continue;
        var start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
        var dir = name.lastIndexOf('/') > 0 ? '/' + name.slice(0, name.lastIndexOf('/')) : '';
        if (dir && !made[dir]) { F.mkdirTree(dir); made[dir] = 1; }
        F.writeFile('/' + name, u8.slice(start, start + size));
        if (MT[name]) { try { F.utime('/' + name, MT[name] * 1000, MT[name] * 1000); } catch (err) { /* keep going */ } }
      }
      M.removeRunDependency('bawabaBase');
    }).catch(function (err) {
      (M.printErr || console.error)('Bawaba: ' + err);
      alert('Bawaba: ' + err);
    });
  });
})();
"""

html = open(os.path.join(a.webout, 'index.html'), encoding='utf-8').read()
for f in runtime:
    html = re.sub(r'''((?:src|href)\s*=\s*["'])(?:\./)?%s(["'])''' % re.escape(f), lambda m, f=f: m.group(1) + ENG + f + m.group(2), html)
html = re.sub(r'<link[^>]*rel=["\'](?:manifest|icon|apple-touch-icon)["\'][^>]*>\s*', '', html)
html = html.replace('navigator.serviceWorker', 'window.__bawabaNoSW')
m = re.search(r'<script[^>]*src=["\']%s(?:renpy\.js|[\w.-]+-data\.js)["\']' % re.escape(ENG), html)
if not m:
    print(html[-3000:])
    sys.exit('the engine <script> tag was not found in index.html')
inject = '<script>' + LOADER.replace('__ENG__', ENG).replace('__BASE__', 'true' if nbase else 'false').replace('__MTIMES__', json.dumps(mtimes, separators=(',', ':'), sort_keys=True)) + '</script>\n'
html = html[:m.start()] + inject + html[m.start():]
for line in html.splitlines():
    if ENG in line and '<' in line:
        print('  ' + line.strip()[:160])

with zipfile.ZipFile(a.out, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in runtime:
        p = os.path.join(a.webout, f)
        if f == 'renpy-pre.js':
            z.writestr(f, open(p, encoding='utf-8').read().replace('navigator.serviceWorker', 'window.__bawabaNoSW'))
        else:
            z.write(p, f)
    if nbase:
        z.writestr('base.zip', base.getvalue())
    z.writestr('bawaba.html', html)
    z.writestr('VERSION.txt', "Ren'Py %s\n" % a.version)
    if a.license and os.path.exists(a.license):
        z.write(a.license, 'LICENSE.txt')
    z.writestr('README.txt',
               "Ren'Py's web engine (https://www.renpy.org), taken unchanged from a web build made with the Ren'Py %s SDK.\n"
               "Ren'Py is MIT licensed and includes LGPL libraries; see LICENSE.txt.\n"
               "base.zip is the engine's own Python part of a web build's game.zip. bawaba.html is the build's index.html\n"
               "with the engine files loaded from %s so Bawaba can share one engine between games.\n" % (a.version, ENG))
print('wrote', a.out, os.path.getsize(a.out), 'bytes')
