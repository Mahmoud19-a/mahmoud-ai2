import Foundation

/// Ren'Py games from Android APKs, played with Ren'Py's own web engine.
///
/// Ren'Py's Android packager keeps the game's folder in assets/x-game/ ("x-" in front of every part of every
/// path). Bawaba turns it into what Ren'Py's web build makes:
///   web/game.zip        scripts, fonts, interface images and sounds (the engine unpacks it into memory)
///   web/game/...        the other images, music, voices and videos, which the engine downloads only when the
///                       game shows or plays them (Ren'Py's "progressive download"), listed in
///                       game/renpyweb_remote_files.txt with a tiny stand-in image for each picture.
/// Files inside .rpa archives are unpacked the same way, so big games do not have to fit in memory at once.
/// The engine itself (renpy-8.6 or renpy-7.8) is downloaded once by EngineStore; its bawaba.html becomes the
/// game's index.html when the game is opened.
enum RenPyPack {
    static func isRenPy(_ names: [String]) -> Bool {
        names.contains { $0.hasPrefix("assets/x-game/") }
            || names.contains { $0.hasPrefix("lib/") && $0.hasSuffix("/librenpython.so") }
    }

    static func runtime(major: Int) -> String { major == 7 ? "renpy-7.8" : "renpy-8.6" }

    /// A Ren'Py game for computers (Windows, Mac, Linux), or a copy of its folder: the path of its game/ folder,
    /// e.g. "Game-1.0-pc/game/" or "Game.app/Contents/Resources/autorun/game/". The game's files are the same on
    /// every system, so it plays like the Android version.
    static func desktopRoot(_ names: [String]) -> String? {
        var best: String?
        for n in names {
            let low = n.lowercased()
            guard low.hasSuffix(".rpa") || low.hasSuffix(".rpyc") || low.hasSuffix(".rpy"), !low.hasPrefix("__macosx/") else { continue }
            let parts = n.split(separator: "/", omittingEmptySubsequences: false)
            // the first folder called "game" on the way (Ren'Py's own files in renpy/common have none)
            guard let i = parts.firstIndex(where: { $0 == "game" }), i < parts.count - 1 else { continue }
            let root = parts[...i].joined(separator: "/") + "/"
            if best == nil || root.count < best!.count { best = root }
        }
        return best
    }

    /// Whether a path inside the game folder is part of the game (not saves or caches made on someone's computer).
    static func isGamePath(_ r: String, desktop: Bool = false) -> Bool {
        !r.isEmpty && !r.split(separator: "/").contains("..") && !r.hasPrefix("saves/") && !r.contains("__pycache__/")
            && !(desktop && r.hasPrefix("cache/")) && !(r as NSString).lastPathComponent.hasPrefix("._")
    }

    /// The game's files and their paths inside the game folder.
    static func gameFiles(_ zip: ZipArchive, root: String? = nil) -> [(entry: ZipEntry, path: String)] {
        var out: [(ZipEntry, String)] = []
        for e in zip.entries where !e.isDirectory {
            var rel: String?
            if let root = root {
                if e.name.hasPrefix(root) { rel = String(e.name.dropFirst(root.count)) }
            } else if e.name.hasPrefix("assets/x-game/") {
                // strip the "x-" RAPT puts in front of every path part
                rel = e.name.dropFirst("assets/x-game/".count).split(separator: "/", omittingEmptySubsequences: false)
                    .map { $0.hasPrefix("x-") ? String($0.dropFirst(2)) : String($0) }.joined(separator: "/")
            } else if e.name.hasPrefix("assets/game/") {
                rel = String(e.name.dropFirst("assets/game/".count))     // split asset packs keep plain names
            }
            guard let r = rel, isGamePath(r, desktop: root != nil) else { continue }
            out.append((e, r))
        }
        return out
    }

    /// 7 or 8 for a computer version, from the names of its Python folders.
    static func desktopMajor(_ names: [String]) -> Int {
        let low = names.map { $0.lowercased() }
        if low.contains(where: { $0.contains("/py3-") || $0.hasPrefix("py3-") || $0.contains("lib/python3") }) { return 8 }
        if low.contains(where: { $0.contains("/py2-") || $0.hasPrefix("py2-") || $0.contains("lib/python2") || $0.contains("lib/pythonlib2")
            || $0.contains("lib/windows-i686/") || $0.contains("lib/linux-x86_64/") || $0.contains("lib/darwin-x86_64/")
            || ($0.contains("renpy/") && $0.hasSuffix(".pyo")) }) { return 7 }
        if low.contains(where: { $0.contains("game/cache/bytecode-3") }) { return 8 }
        if low.contains(where: { $0.hasSuffix("game/cache/bytecode.rpyb") }) { return 7 }
        return 8
    }

    /// A readable name from a folder or file name like "Game-0.8.5-pc" or "Game.app".
    static func cleanName(_ s: String) -> String? {
        var base = (s as NSString).deletingPathExtension
        if base.isEmpty { base = s }
        var words: [String] = []
        for w in base.split(whereSeparator: { $0 == "-" || $0 == "_" || $0 == " " }).map(String.init) {
            let l = w.lowercased()
            if ["pc", "mac", "linux", "win", "windows", "market", "all", "android", "dists", "dist"].contains(l) || w.first?.isNumber == true
                || ((l.hasPrefix("v") || l.hasPrefix("ch")) && w.dropFirst(l.hasPrefix("ch") ? 2 : 1).first.map { $0.isNumber || $0 == "." } == true) { break }
            words.append(w)
        }
        let name = words.joined(separator: " ")
        return name.isEmpty ? nil : name
    }

    /// 7 for Ren'Py 7 (Python 2) games, 8 for Ren'Py 8 (Python 3).
    static func major(_ zip: ZipArchive, files: [(entry: ZipEntry, path: String)]) -> Int {
        let libs = zip.entries.map(\.name).filter { $0.hasPrefix("lib/") }
        if libs.contains(where: { $0.contains("libpython2.") }) { return 7 }
        if libs.contains(where: { $0.contains("libpython3.") }) { return 8 }
        if let e = zip.entry("assets/private.mp3"), e.size < 300_000_000, let d = try? zip.data(e) {
            let tar = APKImporter.gunzip(d) ?? d
            if let m = majorFromTar(tar) { return m }
        }
        let paths = files.map(\.path)
        if paths.contains(where: { $0.hasPrefix("cache/bytecode-") }) { return 8 }
        if paths.contains("cache/bytecode.rpyb") { return 7 }
        return 8
    }

    /// Reads the names (and renpy/vc_version.py) in the tar Ren'Py's packager stores as private.mp3.
    static func majorFromTar(_ t: Data) -> Int? {
        let b = Bytes(t)
        var p = 0, py2 = false, py3 = false
        func str(_ o: Int, _ n: Int) -> String {
            let s = b.slice(o, n)
            return String(decoding: s.prefix { $0 != 0 }, as: UTF8.self)
        }
        while p + 512 <= b.count {
            let name0 = str(p, 100)
            if name0.isEmpty { break }
            let prefix = b.slice(p + 257, 5) == Array("ustar".utf8) ? str(p + 345, 155) : ""
            let name = prefix.isEmpty ? name0 : prefix + "/" + name0
            let size = Int(str(p + 124, 12).trimmingCharacters(in: CharacterSet(charactersIn: " \0")), radix: 8) ?? 0
            if name.contains("python2.") || name.hasSuffix(".pyo") { py2 = true }
            if name.contains("python3.") || name.contains("__pycache__") || name.contains(".cpython-3") { py3 = true }
            if name.hasSuffix("renpy/vc_version.py"), size < 10_000 {
                let text = String(decoding: b.slice(p + 512, size), as: UTF8.self)
                if let r = text.range(of: #"version\s*=\s*u?['"]([0-9]+)\."#, options: .regularExpression) {
                    let digits = text[r].filter(\.isNumber)
                    if let first = digits.first, let m = Int(String(first)) { return m }
                }
            }
            p += 512 + (size + 511) / 512 * 512
        }
        if py2 != py3 { return py2 ? 7 : 8 }
        return nil
    }

    /// The game's name from options.rpy (`define config.name = _("...")`).
    static func configName(_ text: String) -> String? {
        guard let r = text.range(of: #"config\.name\s*=\s*_?\(?\s*u?("[^"\n]+"|'[^'\n]+')"#, options: .regularExpression) else { return nil }
        let m = String(text[r])
        guard let q = m.firstIndex(where: { $0 == "\"" || $0 == "'" }) else { return nil }
        let name = m[m.index(after: q)...].dropLast()
        return name.isEmpty ? nil : String(name)
    }

    // MARK: conversion

    static let imageTypes: Set<String> = ["png", "jpg", "jpeg", "webp"]
    static let audioTypes: Set<String> = ["ogg", "opus", "mp3", "wav", "mp2"]
    static let videoTypes: Set<String> = ["webm", "ogv", "mp4", "mkv", "avi", "m4v"]

    struct Result {
        var name: String?, icon: Data?, zipped = 0, streamed = 0, archives = 0
        /// A "downloader" game (updater.start_game_download): the address of its updates.json.
        var downloadURL: String?
    }

    /// One file of the game: inside the APK, or on disk (a downloaded game, a game folder).
    struct Source {
        let path: String
        let size: Int64
        let data: () throws -> Data
        let file: URL?
        let extract: (URL) throws -> Void

        static func inZip(_ zip: ZipArchive, _ f: (entry: ZipEntry, path: String)) -> Source {
            Source(path: f.path, size: Int64(f.entry.size), data: { try zip.data(f.entry) }, file: nil, extract: { try zip.extract(f.entry, to: $0) })
        }
        static func onDisk(_ url: URL, path: String) -> Source {
            let size = ((try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize).map(Int64.init) ?? 0
            return Source(path: path, size: size, data: { try Data(contentsOf: url, options: .mappedIfSafe) }, file: url, extract: { _ in })
        }
    }

    /// Room the converted game needs: its files, plus the biggest archive (unpacked from a copy), plus a margin.
    static func spaceNeeded(_ sources: [Source]) -> Int64 {
        let total = sources.reduce(Int64(0)) { $0 + $1.size }
        let archive = sources.filter { $0.path.lowercased().hasSuffix(".rpa") }.map(\.size).max() ?? 0
        return total + archive + 200_000_000
    }

    static func convert(_ zip: ZipArchive, files: [(entry: ZipEntry, path: String)], to web: URL, progress: ((Double) -> Void)? = nil) throws -> Result {
        try convert(files.map { Source.inZip(zip, $0) }, to: web, moveFiles: false, progress: progress)
    }

    /// Writes game.zip and the streamed files into `web`. With `moveFiles`, files on disk are moved, not copied.
    static func convert(_ sources: [Source], to web: URL, moveFiles: Bool, progress: ((Double) -> Void)? = nil) throws -> Result {
        var result = Result()
        let fm = FileManager.default
        let total = max(1, sources.reduce(Int64(0)) { $0 + $1.size })
        var done: Int64 = 0, lastShown = -1.0
        func report(_ n: Int64) {
            done += n
            let f = min(1, Double(done) / Double(total))
            if f - lastShown >= 0.005 { lastShown = f; progress?(f) }
        }
        try fm.createDirectory(at: web, withIntermediateDirectories: true)
        let writer = try ZipWriter(url: web.appendingPathComponent("game.zip"))
        var remote: [(String, String)] = []
        var written = Set<String>()
        let loose = Set(sources.map { $0.path.lowercased() })
        var downloader = false, urls: [String] = []

        func put(_ path: String, _ data: Data, from file: URL? = nil) throws {
            let low = path.lowercased()
            guard written.insert(low).inserted else { return }
            if low == "options.rpy", result.name == nil { result.name = configName(String(decoding: data, as: UTF8.self)) }
            if low == "gui/window_icon.png" { result.icon = data }
            if low.hasSuffix(".rpy") || low.hasSuffix(".rpyc") {
                let text = low.hasSuffix(".rpy") ? String(decoding: data, as: UTF8.self) : rpycText(data)
                if text.contains("start_game_download") { downloader = true }
                urls += updateURLs(text)
            }
            let ext = (low as NSString).pathExtension
            let parts = low.split(separator: "/").map(String.init)
            var kind: String?
            if imageTypes.contains(ext), parts.first != "gui", let s = imageSize(data) { kind = "image \(s.0),\(s.1)" }
            else if audioTypes.contains(ext), parts.dropLast().contains(where: { ["voice", "voices"].contains($0) }) { kind = "voice -" }
            else if audioTypes.contains(ext) { kind = "music -" }   // read from the phone when played, not kept in memory
            else if videoTypes.contains(ext) { kind = "video -" }
            if let k = kind {
                let dest = web.appendingPathComponent("game").appendingPathComponent(path)
                try fm.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
                try? fm.removeItem(at: dest)
                if let f = file { if moveFiles { try fm.moveItem(at: f, to: dest) } else { try fm.copyItem(at: f, to: dest) } }
                else { try data.write(to: dest) }
                if k.hasPrefix("image") { try writer.add("_placeholders/" + path, placeholderPNG) }
                remote.append((path, k))
                result.streamed += 1
            } else {
                try writer.add("game/" + path, data)
                result.zipped += 1
                if moveFiles, let f = file { try? fm.removeItem(at: f) }
            }
        }

        for src in sources {
            if src.path.lowercased().hasSuffix(".rpa") {
                let before = done
                defer { done = before; report(src.size) }
                // unpack the archive; files also present outside it win, as in Ren'Py
                var archive = src.file
                var tmp: URL?
                if archive == nil {
                    let t = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".rpa")
                    try src.extract(t)
                    archive = t; tmp = t
                }
                defer { if let t = tmp { try? fm.removeItem(at: t) } }
                if let a = archive, let ok = try? unpackRPA(a, skip: loose, each: { try put($0, $1); report(Int64($1.count)) }), ok {
                    result.archives += 1
                    if moveFiles, let f = src.file { try? fm.removeItem(at: f) }
                    continue
                }
                try put(src.path, Data(contentsOf: archive!, options: .mappedIfSafe), from: src.file)   // a format we do not know: the engine reads it as is
                continue
            }
            try withPool { try put(src.path, src.data(), from: src.file) }
            report(src.size)
        }
        if downloader { result.downloadURL = urls.first { $0.hasSuffix("updates.json") } ?? urls.first { $0.hasSuffix(".json") } ?? urls.first }
        // the engine saves each streamed file into game/<its folder>, which must already exist
        var folders = Set<String>()
        for (path, _) in remote {
            var parts = path.split(separator: "/").dropLast()
            while !parts.isEmpty { folders.insert(parts.joined(separator: "/")); parts = parts.dropLast() }
        }
        for f in folders.sorted() { try writer.add("game/" + f + "/", Data()) }
        let list = remote.sorted { $0.0 < $1.0 }.map { "\($0.0)\n\($0.1)\n" }.joined()
        try writer.add("game/renpyweb_remote_files.txt", Data(list.utf8))
        try writer.finish()
        return result
    }

    /// The decompressed script data of a .rpyc file (slot 1), as text, to look for strings in it.
    static func rpycText(_ d: Data) -> String {
        let b = Bytes(d.prefix(1024))
        let header = Array("RENPY RPC2".utf8)
        var raw: Data?
        if b.slice(0, header.count) == header {
            var p = header.count
            while p + 12 <= b.count {
                let slot = b.u32(p), start = Int(b.u32(p + 4)), length = Int(b.u32(p + 8))
                if slot == 0 { break }
                if slot == 1, start + length <= d.count { raw = d.subdata(in: (d.startIndex + start)..<(d.startIndex + start + length)); break }
                p += 12
            }
        } else {
            raw = d
        }
        guard let r = raw, r.count > 2, let plain = try? inflateUnknownSize(r.dropFirst(2)) else { return "" }
        return String(data: plain, encoding: .isoLatin1) ?? ""
    }

    /// Web addresses of JSON files in a script (the updates.json of a downloader game).
    static func updateURLs(_ text: String) -> [String] {
        guard text.contains("http") else { return [] }
        // a link ending in .json first; any other link (the address of updates.json without the name) after
        let ns = text as NSString
        func find(_ pattern: String) -> [String] {
            (try? NSRegularExpression(pattern: pattern))?.matches(in: text, range: NSRange(location: 0, length: ns.length)).map { ns.substring(with: $0.range) } ?? []
        }
        let json = find(#"https?://[A-Za-z0-9._~:/?#@!$&*+,;=%-]+\.json"#)
        let other = find(#"https?://[A-Za-z0-9._~:/?#@!$&*+,;=%-]+"#).filter { !json.contains($0) && !$0.contains("renpy.org") }
        return json + other.sorted { ($0.contains("update") ? 0 : 1) < ($1.contains("update") ? 0 : 1) }
    }

    /// The update address of a downloader game already converted (game.zip), for games added before Bawaba looked for it.
    static func findDownloadURL(gameZip: URL) -> String? {
        guard let zip = try? ZipArchive(url: gameZip) else { return nil }
        var downloader = false, urls: [String] = []
        for e in zip.entries where e.name.hasPrefix("game/") && (e.name.hasSuffix(".rpy") || e.name.hasSuffix(".rpyc")) && e.size < 60_000_000 {
            guard let d = try? zip.data(e) else { continue }
            let text = e.name.hasSuffix(".rpy") ? String(decoding: d, as: UTF8.self) : rpycText(d)
            if text.contains("start_game_download") { downloader = true }
            urls += updateURLs(text)
        }
        return downloader ? (urls.first { $0.hasSuffix(".json") } ?? urls.first) : nil
    }

    /// A 1×1 transparent PNG: the stand-in Ren'Py shows (stretched) until a streamed image has arrived.
    static let placeholderPNG = Data([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00, 0x0B, 0x49, 0x44, 0x41, 0x54, 0x78, 0xDA, 0x63, 0x60, 0x00, 0x02, 0x00, 0x00, 0x05, 0x00, 0x01, 0xE9, 0xFA, 0xDC, 0xD8, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82])

    /// Width and height of a PNG, JPEG or WebP image, from its header.
    static func imageSize(_ d: Data) -> (Int, Int)? {
        let b = Bytes(d.prefix(1 << 20))
        func be16(_ o: Int) -> Int { Int(b.u8(o)) << 8 | Int(b.u8(o + 1)) }
        func be32(_ o: Int) -> Int { be16(o) << 16 | be16(o + 2) }
        var size: (Int, Int)?
        if b.u32(0) == 0x474E_5089 { size = (be32(16), be32(20)) }
        else if b.u8(0) == 0xFF, b.u8(1) == 0xD8 {
            var p = 2
            while p + 9 < b.count {
                guard b.u8(p) == 0xFF else { p += 1; continue }
                let m = b.u8(p + 1)
                if m == 0xFF { p += 1; continue }
                if m == 0xD8 || m == 0x01 || (0xD0...0xD7).contains(m) { p += 2; continue }
                if (0xC0...0xCF).contains(m), m != 0xC4, m != 0xC8, m != 0xCC { size = (be16(p + 7), be16(p + 5)); break }
                p += 2 + be16(p + 2)
            }
        } else if b.slice(0, 4) == Array("RIFF".utf8), b.slice(8, 4) == Array("WEBP".utf8) {
            let chunk = String(decoding: b.slice(12, 4), as: UTF8.self)
            if chunk == "VP8 " { size = (Int(b.u16(26)) & 0x3FFF, Int(b.u16(28)) & 0x3FFF) }
            else if chunk == "VP8L" {
                let v = b.u32(21)
                size = (Int(v & 0x3FFF) + 1, Int((v >> 14) & 0x3FFF) + 1)
            } else if chunk == "VP8X" {
                size = ((Int(b.u8(24)) | Int(b.u8(25)) << 8 | Int(b.u8(26)) << 16) + 1, (Int(b.u8(27)) | Int(b.u8(28)) << 8 | Int(b.u8(29)) << 16) + 1)
            }
        }
        guard let s = size, s.0 > 0, s.1 > 0, s.0 < 100_000, s.1 < 100_000 else { return nil }
        return s
    }

    // MARK: .rpa archives

    /// Calls `each` with every file of a Ren'Py archive (RPA-3.0 / RPA-2.0). Returns false for other formats.
    static func unpackRPA(_ url: URL, skip: Set<String>, each: (String, Data) throws -> Void) throws -> Bool {
        guard let fh = try? FileHandle(forReadingFrom: url) else { return false }
        defer { fh.closeFile() }
        let head = String(decoding: fh.readData(ofLength: 64).prefix { $0 != 0x0A }, as: UTF8.self).split(separator: " ")
        guard head.count >= 2, let indexOffset = UInt64(head[1], radix: 16) else { return false }
        var key: UInt64 = 0
        if head[0] == "RPA-3.0" { guard head.count >= 3, let k = UInt64(head[2], radix: 16) else { return false }; key = k }
        else if head[0] != "RPA-2.0" { return false }
        fh.seek(toFileOffset: indexOffset)
        let packed = fh.readDataToEndOfFile()
        guard packed.count > 6 else { return false }
        let index = try Unpickler.load(try inflateUnknownSize(packed.dropFirst(2)))    // zlib stream: skip its 2-byte header
        guard case .dict(let d) = index else { return false }
        var items: [(String, UInt64, Int, Data)] = []
        for (k, v) in d.items {
            guard let rawName = k.string, case .list(let l) = v, let first = l.items.first, case .tuple(let t) = first, t.count >= 2,
                  let off = t[0].int, let len = t[1].int else { return false }
            let name = rawName.replacingOccurrences(of: "\\", with: "/")
            let o = UInt64(truncatingIfNeeded: off) ^ key, n = Int(UInt64(truncatingIfNeeded: len) ^ key)
            guard n >= 0, n < 2_000_000_000 else { return false }
            items.append((name, o, n, t.count > 2 ? (t[2].bytes ?? Data()) : Data()))
        }
        for (name, o, n, prefix) in items.sorted(by: { $0.1 < $1.1 }) {
            guard !name.isEmpty, !name.hasPrefix("/"), !name.split(separator: "/").contains(".."), !skip.contains(name.lowercased()) else { continue }
            fh.seek(toFileOffset: o)
            let body = fh.readData(ofLength: max(0, n - prefix.count))
            try each(name, prefix + body)
        }
        return true
    }

    /// Just enough of Python's pickle format to read an archive index (a dict of lists of tuples).
    enum Unpickler {
        final class Box<T> { var items: [T] = [] }
        indirect enum Value {
            case none, bool(Bool), int(Int64), string(String), bytes(Data), tuple([Value]), list(Box<Value>), dict(Box<(Value, Value)>), global(String), mark, other
            var string: String? {
                switch self { case .string(let s): return s; case .bytes(let d): return String(data: d, encoding: .utf8) ?? String(data: d, encoding: .isoLatin1); default: return nil }
            }
            var int: Int64? { if case .int(let i) = self { return i }; return nil }
            var bytes: Data? {
                switch self { case .bytes(let d): return d; case .string(let s): return s.data(using: .isoLatin1) ?? Data(s.utf8); case .none: return Data(); default: return nil }
            }
        }
        struct Bad: Error {}

        static func load(_ data: Data) throws -> Value {
            let b = [UInt8](data)
            var p = 0
            var stack: [Value] = []
            var memo: [Int: Value] = [:]
            func need(_ n: Int) throws { if p + n > b.count { throw Bad() } }
            func u8() throws -> Int { try need(1); defer { p += 1 }; return Int(b[p]) }
            func le(_ n: Int) throws -> UInt64 { try need(n); var v: UInt64 = 0; for i in 0..<n { v |= UInt64(b[p + i]) << (8 * UInt64(i)) }; p += n; return v }
            func raw(_ n: Int) throws -> Data { guard n >= 0 else { throw Bad() }; try need(n); defer { p += n }; return Data(b[p..<(p + n)]) }
            func line() throws -> String { guard let e = b[p...].firstIndex(of: 0x0A) else { throw Bad() }; defer { p = e + 1 }; return String(decoding: b[p..<e], as: UTF8.self) }
            func pop() throws -> Value { guard let v = stack.popLast() else { throw Bad() }; return v }
            func popMark() throws -> [Value] {
                guard let m = stack.lastIndex(where: { if case .mark = $0 { return true }; return false }) else { throw Bad() }
                let items = Array(stack[(m + 1)...]); stack.removeSubrange(m...); return items
            }
            func setItems(_ items: [Value]) throws {
                guard case .dict(let d) = stack.last ?? .none, items.count % 2 == 0 else { throw Bad() }
                for i in stride(from: 0, to: items.count, by: 2) { d.items.append((items[i], items[i + 1])) }
            }
            func append(_ items: [Value]) throws {
                guard case .list(let l) = stack.last ?? .none else { throw Bad() }
                l.items.append(contentsOf: items)
            }
            while true {
                let op = try u8()
                switch op {
                case 0x80: p += 1                                       // PROTO
                case 0x95: p += 8                                       // FRAME
                case 0x2E: return try pop()                             // STOP
                case 0x7D: stack.append(.dict(Box()))                   // EMPTY_DICT
                case 0x5D: stack.append(.list(Box()))                   // EMPTY_LIST
                case 0x29: stack.append(.tuple([]))                     // EMPTY_TUPLE
                case 0x28: stack.append(.mark)                          // MARK
                case 0x4E: stack.append(.none)                          // NONE
                case 0x88: stack.append(.bool(true))
                case 0x89: stack.append(.bool(false))
                case 0x4A: stack.append(.int(Int64(Int32(truncatingIfNeeded: try le(4)))))   // BININT
                case 0x4B: stack.append(.int(Int64(try u8())))          // BININT1
                case 0x4D: stack.append(.int(Int64(try le(2))))         // BININT2
                case 0x8A, 0x8B:                                        // LONG1, LONG4
                    let n = op == 0x8A ? try u8() : Int(try le(4))
                    guard n <= 8 else { throw Bad() }
                    var v = n == 0 ? 0 : try le(n)
                    if n > 0, n < 8, v & (1 << (UInt64(n) * 8 - 1)) != 0 { v |= ~((1 << (UInt64(n) * 8)) - 1) }
                    stack.append(.int(Int64(bitPattern: v)))
                case 0x49:                                              // INT (text)
                    let s = try line()
                    stack.append(s == "01" ? .bool(true) : s == "00" ? .bool(false) : .int(Int64(s) ?? 0))
                case 0x4C: stack.append(.int(Int64(try line().dropLast()) ?? 0))   // LONG (text)
                case 0x58: stack.append(.string(String(decoding: try raw(Int(try le(4))), as: UTF8.self)))   // BINUNICODE
                case 0x8C: stack.append(.string(String(decoding: try raw(try u8()), as: UTF8.self)))         // SHORT_BINUNICODE
                case 0x8D: stack.append(.string(String(decoding: try raw(Int(try le(8))), as: UTF8.self)))   // BINUNICODE8
                case 0x54, 0x42: stack.append(.bytes(try raw(Int(try le(4)))))                               // BINSTRING, BINBYTES
                case 0x55, 0x43: stack.append(.bytes(try raw(try u8())))                                     // SHORT_BINSTRING, SHORT_BINBYTES
                case 0x8E, 0x96: stack.append(.bytes(try raw(Int(try le(8)))))                               // BINBYTES8, BYTEARRAY8
                case 0x85: stack.append(.tuple([try pop()]))
                case 0x86: let b2 = try pop(), a = try pop(); stack.append(.tuple([a, b2]))
                case 0x87: let c = try pop(), b2 = try pop(), a = try pop(); stack.append(.tuple([a, b2, c]))
                case 0x74: stack.append(.tuple(try popMark()))          // TUPLE
                case 0x6C: let l = Box<Value>(); l.items = try popMark(); stack.append(.list(l))   // LIST
                case 0x64: let items = try popMark(); stack.append(.dict(Box())); try setItems(items)   // DICT
                case 0x61: try append([try pop()])                      // APPEND
                case 0x65: try append(try popMark())                    // APPENDS
                case 0x73: let v = try pop(), k = try pop(); try setItems([k, v])   // SETITEM
                case 0x75: try setItems(try popMark())                  // SETITEMS
                case 0x71: memo[try u8()] = stack.last                  // BINPUT
                case 0x72: memo[Int(try le(4))] = stack.last            // LONG_BINPUT
                case 0x94: memo[memo.count] = stack.last                // MEMOIZE
                case 0x70: memo[Int(try line()) ?? -1] = stack.last     // PUT
                case 0x68: guard let v = memo[try u8()] else { throw Bad() }; stack.append(v)          // BINGET
                case 0x6A: guard let v = memo[Int(try le(4))] else { throw Bad() }; stack.append(v)    // LONG_BINGET
                case 0x67: guard let v = memo[Int(try line()) ?? -1] else { throw Bad() }; stack.append(v)
                case 0x63: let m = try line(), n = try line(); stack.append(.global(m + "." + n))     // GLOBAL
                case 0x93: let n = try pop(), m = try pop(); stack.append(.global((m.string ?? "") + "." + (n.string ?? "")))
                case 0x52:                                              // REDUCE: bytes written by Python 3 with protocol 2
                    let args = try pop(), fn = try pop()
                    guard case .global(let g) = fn, case .tuple(let a) = args else { stack.append(.other); break }
                    if g.hasSuffix(".encode"), let s = a.first?.string { stack.append(.bytes(s.data(using: .isoLatin1) ?? Data(s.utf8))) }
                    else if g.hasSuffix(".bytes") { stack.append(.bytes(a.first?.bytes ?? Data())) }
                    else { stack.append(.other) }
                default: throw Bad()
                }
            }
        }
    }
}

/// Frees memory between big files (images of a large game are read one after another).
func withPool<T>(_ body: () throws -> T) rethrows -> T {
    #if canImport(ObjectiveC)
    return try autoreleasepool(invoking: body)
    #else
    return try body()
    #endif
}

/// Writes a ZIP with stored (uncompressed) files, as the engine's Python unpacks game.zip itself.
final class ZipWriter {
    private let handle: FileHandle
    private var offset: UInt64 = 0
    private var central = Data()
    private var count = 0

    init(url: URL) throws {
        FileManager.default.createFile(atPath: url.path, contents: nil)
        handle = try FileHandle(forWritingTo: url)
    }
    deinit { handle.closeFile() }

    private static func le(_ d: inout Data, _ v: UInt32, _ n: Int) { for i in 0..<n { d.append(UInt8(truncatingIfNeeded: v >> (8 * UInt32(i)))) } }

    func add(_ name: String, _ data: Data) throws {
        let n = Data(name.utf8)
        guard offset + UInt64(data.count) + 1024 < 0xFFFF_0000, count < 65_000 else { throw ZipError.unsupported("game.zip over 4 GB or 65,000 files") }
        let crc = CRC32.checksum(data), size = UInt32(data.count)
        let time: UInt32 = 0, date: UInt32 = (44 << 9) | (1 << 5) | 1      // 2024-01-01
        var h = Data()
        Self.le(&h, 0x0403_4B50, 4); Self.le(&h, 20, 2); Self.le(&h, 0x0800, 2); Self.le(&h, 0, 2)
        Self.le(&h, time, 2); Self.le(&h, date, 2); Self.le(&h, crc, 4); Self.le(&h, size, 4); Self.le(&h, size, 4)
        Self.le(&h, UInt32(n.count), 2); Self.le(&h, 0, 2); h.append(n)
        var c = Data()
        Self.le(&c, 0x0201_4B50, 4); Self.le(&c, 20, 2); Self.le(&c, 20, 2); Self.le(&c, 0x0800, 2); Self.le(&c, 0, 2)
        Self.le(&c, time, 2); Self.le(&c, date, 2); Self.le(&c, crc, 4); Self.le(&c, size, 4); Self.le(&c, size, 4)
        Self.le(&c, UInt32(n.count), 2); Self.le(&c, 0, 2); Self.le(&c, 0, 2); Self.le(&c, 0, 2); Self.le(&c, 0, 2)
        Self.le(&c, 0, 4); Self.le(&c, UInt32(offset), 4); c.append(n)
        handle.write(h); handle.write(data)
        offset += UInt64(h.count + data.count)
        central.append(c)
        count += 1
    }

    func finish() throws {
        handle.write(central)
        var e = Data()
        Self.le(&e, 0x0605_4B50, 4); Self.le(&e, 0, 2); Self.le(&e, 0, 2); Self.le(&e, UInt32(count), 2); Self.le(&e, UInt32(count), 2)
        Self.le(&e, UInt32(central.count), 4); Self.le(&e, UInt32(offset), 4); Self.le(&e, 0, 2)
        handle.write(e)
        handle.closeFile()
    }
}

enum CRC32 {
    static let table: [UInt32] = (0..<256).map { i -> UInt32 in
        var c = UInt32(i)
        for _ in 0..<8 { c = c & 1 != 0 ? 0xEDB8_8320 ^ (c >> 1) : c >> 1 }
        return c
    }
    static func checksum(_ d: Data) -> UInt32 {
        var c: UInt32 = 0xFFFF_FFFF
        d.withUnsafeBytes { (p: UnsafeRawBufferPointer) in
            table.withUnsafeBufferPointer { t in
                for byte in p { c = t[Int((c ^ UInt32(byte)) & 0xFF)] ^ (c >> 8) }
            }
        }
        return c ^ 0xFFFF_FFFF
    }
}
