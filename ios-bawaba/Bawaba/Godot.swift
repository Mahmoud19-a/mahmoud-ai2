import Foundation

/// Godot games. Godot's Android export stores the project's files in the APK as assets/<path>
/// (res://x becomes assets/x). Bawaba packs those files back into a .pck and runs it with Godot's own
/// single-threaded web engine of the same version, downloaded once (see EngineStore).
enum GodotPack {
    /// Engines on the "bawaba-engines" release (built by .github/workflows/bawaba-godot.yml).
    static let hosted: [(major: Int, minor: Int)] = [(3, 6), (4, 3), (4, 4), (4, 5), (4, 6), (4, 7), (4, 8)]

    static func isGodot(_ names: [String]) -> Bool {
        names.contains("assets/project.binary") || names.contains { $0.hasPrefix("lib/") && $0.hasSuffix("/libgodot_android.so") }
    }

    /// Godot C# (.NET) games need the .NET runtime, which Godot's web engine does not have.
    static func usesCSharp(_ names: [String]) -> Bool {
        names.contains { n in
            let l = n.lowercased()
            return l.hasSuffix("/libmonosgen-2.0.so") || l.hasSuffix("/libsystem.native.so") || l.hasSuffix("/libmono-native.so")
                || (l.hasPrefix("assets/") && (l.hasSuffix(".dll") || l.contains("/mono/")))
        }
    }

    /// The engine for a game made with Godot major.minor. Compiled GDScript only loads in the minor version
    /// that wrote it, so the same minor is used when there is one; 4.0 to 4.2 export scripts as text and run
    /// on 4.3; every 3.x game runs on 3.6.
    static func runtime(major: Int, minor: Int?) -> (name: String, major: Int, minor: Int) {
        let newest = hosted.last!
        var pick = newest
        if major == 3 {
            pick = hosted.first { $0.major == 3 }!
        } else if major == 4, let m = minor {
            if let exact = hosted.first(where: { $0.major == 4 && $0.minor == m }) { pick = exact }
            else if m < 3 { pick = (4, 3) }
        }
        return ("godot-\(pick.major).\(pick.minor)", pick.major, pick.minor)
    }

    /// "4.8.stable" from <meta-data android:name="org.godotengine.editor.version"> in the manifest.
    static func version(fromManifest els: [AXMLElement]) -> (Int, Int)? {
        for e in els where e.name == "meta-data" {
            let name = e.attrs["name"]?.string ?? e.byId[0x0101_0003]?.string
            guard name == "org.godotengine.editor.version", let v = e.attrs["value"]?.string ?? e.byId[0x0101_0024]?.string else { continue }
            if let p = parseVersion(v) { return p }
        }
        return nil
    }

    static func parseVersion(_ s: String) -> (Int, Int)? {
        let parts = s.split(separator: ".")
        guard parts.count >= 2, let a = Int(parts[0]), let b = Int(parts[1].prefix { $0.isNumber }) else { return nil }
        return (a, b)
    }

    /// String and string-list values of project.binary (the exported project.godot):
    /// "ECFG", count, then per setting: key length, key, value length, value (Godot's Variant encoding).
    static func projectSettings(_ d: Data) -> [String: [String]] {
        let x = Bytes(d)
        guard x.count > 8, x.slice(0, 4) == Array("ECFG".utf8) else { return [:] }
        var out: [String: [String]] = [:]
        var p = 8
        func str(_ o: Int) -> (String, Int)? {
            let n = Int(x.u32(o))
            guard n >= 0, o + 4 + n <= x.count else { return nil }
            return (String(decoding: x.slice(o + 4, n), as: UTF8.self), o + 4 + n + (4 - n % 4) % 4)
        }
        for _ in 0..<min(Int(x.u32(4)), 100_000) {
            let kl = Int(x.u32(p))
            guard p + 4 + kl + 4 <= x.count else { break }
            let key = String(decoding: x.slice(p + 4, kl), as: UTF8.self)
            p += 4 + kl
            let vl = Int(x.u32(p))
            let v = p + 4
            guard v + vl <= x.count else { break }
            let type = x.u32(v) & 0xFFFF
            if type == 4, let r = str(v + 4) { out[key] = [r.0] }
            if type == 34 || type == 23 {   // PackedStringArray (Godot 4) / PoolStringArray (Godot 3)
                var list: [String] = [], q = v + 8
                for _ in 0..<min(Int(x.u32(v + 4)), 64) { guard let r = str(q) else { break }; list.append(r.0); q = r.1 }
                out[key] = list
            }
            if type == 2 { out[key] = [String(Int32(bitPattern: x.u32(v + 4)))] }
            p = v + vl
        }
        return out
    }

    /// Godot 4 projects list the editor version first in application/config/features ("4.8", "Mobile").
    static func version(fromSettings s: [String: [String]]) -> (Int, Int)? {
        for f in s["application/config/features"] ?? [] { if let v = parseVersion(f), v.0 >= 3 { return v } }
        return nil
    }

    /// The project files inside the APK, as (entry, res:// path). Android-only extras are left out.
    static func projectFiles(_ zip: ZipArchive) -> [(ZipEntry, String)] {
        zip.entries.compactMap { e in
            guard e.name.hasPrefix("assets/"), !e.isDirectory else { return nil }
            let rel = String(e.name.dropFirst(7))
            guard !rel.isEmpty, rel != "_cl_", rel != "assets.sparsepck", !rel.hasPrefix("dexopt/"), !rel.split(separator: "/").contains("..") else { return nil }
            return (e, "res://" + rel)
        }
    }

    /// Writes a .pck: format 1 for Godot 3, format 2 for Godot 4 (read by every 4.x engine),
    /// the directory first and then the file data, each file aligned to 16 bytes.
    static func writePCK(_ files: [(ZipEntry, String)], from zip: ZipArchive, to url: URL, major: Int, minor: Int) throws {
        func le32(_ v: UInt32) -> [UInt8] { withUnsafeBytes(of: v.littleEndian) { Array($0) } }
        func le64(_ v: UInt64) -> [UInt8] { withUnsafeBytes(of: v.littleEndian) { Array($0) } }
        func padded(_ s: String) -> [UInt8] { var b = Array(s.utf8); while b.count % 4 != 0 { b.append(0) }; return b }
        let v4 = major >= 4
        let headerSize = 20 + (v4 ? 12 : 0) + 64 + 4
        let dirSize = files.reduce(0) { $0 + 4 + padded($1.1).count + 8 + 8 + 16 + (v4 ? 4 : 0) }
        var base = UInt64(headerSize + dirSize)
        base += (16 - base % 16) % 16
        var offsets: [UInt64] = [], o: UInt64 = 0
        for (e, _) in files { offsets.append(o); o += e.size; o += (16 - o % 16) % 16 }

        var head: [UInt8] = []
        head += le32(0x4350_4447) + le32(v4 ? 2 : 1) + le32(UInt32(major)) + le32(UInt32(minor)) + le32(0)
        if v4 { head += le32(0) + le64(base) }        // flags, file base (absolute)
        head += [UInt8](repeating: 0, count: 64)       // reserved
        head += le32(UInt32(files.count))
        for ((e, path), off) in Swift.zip(files, offsets) {
            let p = padded(path)
            head += le32(UInt32(p.count)) + p
            head += le64(v4 ? off : base + off) + le64(e.size) + [UInt8](repeating: 0, count: 16)   // md5 is not checked
            if v4 { head += le32(0) }
        }
        head += [UInt8](repeating: 0, count: Int(base) - head.count)

        FileManager.default.createFile(atPath: url.path, contents: nil)
        guard let out = try? FileHandle(forWritingTo: url) else { throw ZipError.corrupt("cannot write \(url.lastPathComponent)") }
        defer { out.closeFile() }
        out.write(Data(head))
        for (e, _) in files {
            let d = try zip.data(e)
            guard UInt64(d.count) == e.size else { throw ZipError.corrupt("size of \(e.name)") }
            out.write(d)
            let pad = (16 - d.count % 16) % 16
            if pad > 0 { out.write(Data(count: pad)) }
        }
    }

    /// The page that starts the engine with the game's .pck.
    static func loaderHTML(title: String, runtime: String, packSize: UInt64) -> String {
        let safeTitle = title.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
        return """
        <!DOCTYPE html>
        <html><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
        <title>\(safeTitle)</title>
        <style>
        html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#000;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
        #canvas{display:block;position:absolute;left:0;top:0;width:100%;height:100%;outline:none}
        #bw-st{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#000;color:#ddd;font:16px -apple-system,system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
        #bw-bar{width:62%;max-width:280px;height:6px;border-radius:3px;background:#2a2a2a;overflow:hidden}
        #bw-fill{height:100%;width:0;background:#7d5cff;transition:width .2s}
        </style></head>
        <body>
        <canvas id="canvas" tabindex="0"></canvas>
        <div id="bw-st"><div id="bw-msg" dir="rtl">عم تفتح اللعبة…</div><div id="bw-bar"><div id="bw-fill"></div></div></div>
        <script src="/__engine/\(runtime)/godot.js"></script>
        <script>
        (function () {
          var st = document.getElementById('bw-st'), fill = document.getElementById('bw-fill'), msg = document.getElementById('bw-msg');
          function report(text) {
            try { window.webkit.messageHandlers.bawaba.postMessage({ type: 'error', message: String(text), source: 'godot', line: 0 }); } catch (e) {}
          }
          function fail(e) {
            var t = (e && e.message) ? e.message : String(e);
            msg.textContent = 'ما زبطت اللعبة: ' + t;
            fill.parentNode.style.display = 'none';
            st.style.display = 'flex';
            report(t);
          }
          if (typeof Engine === 'undefined') { fail('Godot engine missing'); return; }
          var engine = new Engine({
            executable: '/__engine/\(runtime)/godot',
            mainPack: 'game.pck',
            canvasResizePolicy: 2,
            focusCanvas: true,
            args: [],
            fileSizes: { 'game.pck': \(packSize) },
            onPrint: function () { console.log(Array.prototype.join.call(arguments, ' ')); },
            onPrintError: function () { var t = Array.prototype.join.call(arguments, ' '); console.error(t); if (/error/i.test(t)) report(t); }
          });
          engine.startGame({
            onProgress: function (cur, total) { if (total > 0) fill.style.width = Math.min(100, Math.round(cur * 100 / total)) + '%'; }
          }).then(function () { st.style.display = 'none'; }, fail);
        })();
        </script>
        </body></html>
        """
    }

    /// Major and minor version written in a .pck header, or nil.
    static func pckVersion(_ url: URL) -> (Int, Int)? {
        guard let h = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { h.closeFile() }
        let b = Bytes(h.readData(ofLength: 16))
        guard b.u32(0) == 0x4350_4447 else { return nil }
        return (Int(b.u32(8)), Int(b.u32(12)))
    }
}
