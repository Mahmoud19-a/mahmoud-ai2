# Prototype: rebuild a Godot .pck from an Android APK's assets/ folder.
import sys, struct, zipfile, os
apk, out, major, minor = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
z = zipfile.ZipFile(apk)
skip = {"assets/_cl_", "assets/assets.sparsepck"}
items = [(i, "res://" + i.filename[len("assets/"):]) for i in z.infolist()
         if i.filename.startswith("assets/") and not i.filename.endswith("/") and i.filename not in skip and not i.filename.startswith("assets/dexopt/")]
def pad4(b): return b + b"\0" * ((4 - len(b) % 4) % 4)
hdr = struct.pack("<IIIII", 0x43504447, 1 if major == 3 else 2, major, minor, 0)
if major >= 4: hdr_extra = struct.pack("<IQ", 0, 0)   # flags, file_base (patched below)
else: hdr_extra = b""
reserved = b"\0" * 64
dir_len = 0
for i, p in items:
    dir_len += 4 + len(pad4(p.encode())) + 8 + 8 + 16 + (4 if major >= 4 else 0)
base = len(hdr) + len(hdr_extra) + len(reserved) + 4 + dir_len
base += (16 - base % 16) % 16
with open(out, "wb") as f:
    f.write(hdr)
    if major >= 4: f.write(struct.pack("<IQ", 0, base))
    f.write(reserved); f.write(struct.pack("<I", len(items)))
    ofs = 0; offs = []
    for i, p in items:
        offs.append(ofs); ofs += i.file_size; ofs += (16 - ofs % 16) % 16
    for (i, p), o in zip(items, offs):
        pb = pad4(p.encode())
        f.write(struct.pack("<I", len(pb)) + pb)
        f.write(struct.pack("<QQ", (o if major >= 4 else base + o), i.file_size) + b"\0" * 16)
        if major >= 4: f.write(struct.pack("<I", 0))
    assert f.tell() <= base
    f.write(b"\0" * (base - f.tell()))
    for (i, p), o in zip(items, offs):
        assert f.tell() == base + o
        d = z.read(i); f.write(d); f.write(b"\0" * ((16 - len(d) % 16) % 16))
print(out, len(items), "files")
