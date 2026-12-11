import Foundation

/// What Bawaba keeps about one imported game (Games/<id>/meta.json).
struct GameMeta: Codable, Equatable {
    var id: String
    var name: String
    var package: String?
    var startPage: String        // relative to Games/<id>/web, e.g. "index.html"
    var orientation: String      // "portrait", "landscape" or "any"
    var engine: String
    var icon: String?            // file name inside Games/<id>
    var added: Date
}

enum ImportError: LocalizedError {
    case notHTML5(engine: String)
    case noGame
    var errorDescription: String? {
        switch self {
        case .notHTML5(let e): return "This APK is built with \(e), which runs Android code directly. Bawaba can only play games made with web technology (HTML5)."
        case .noGame: return "There is no game in this file."
        }
    }
}

/// Opens an APK (or an XAPK/APKS bundle), finds the HTML5 game inside and copies it into the library.
enum APKImporter {
    static let labelId: UInt32 = 0x0101_0001, orientationId: UInt32 = 0x0101_001e, nameId: UInt32 = 0x0101_0003

    /// Native engines whose games cannot run here, recognised by their libraries.
    static func nativeEngine(_ names: [String]) -> String? {
        let libs = names.filter { $0.hasPrefix("lib/") }.map { ($0 as NSString).lastPathComponent.lowercased() }
        let checks: [(String, String)] = [("libunity.so", "Unity"), ("libil2cpp.so", "Unity"), ("libgodot_android.so", "Godot"), ("libue4.so", "Unreal Engine"), ("libunreal.so", "Unreal Engine"),
                                          ("libflutter.so", "Flutter"), ("libgdx.so", "libGDX"), ("libmonodroid.so", "Xamarin"), ("libreactnativejni.so", "React Native"), ("libhermes.so", "React Native"),
                                          ("libcocos2djs.so", "Cocos"), ("libcocos.so", "Cocos"), ("libcocos2dcpp.so", "Cocos"), ("libyoyo.so", "GameMaker"), ("libgame.so", "native code"), ("libmain.so", "native code")]
        for (lib, engine) in checks where libs.contains(lib) { return engine }
        if libs.contains(where: { $0.hasPrefix("libcocos") }) { return "Cocos" }
        return nil
    }

    /// The folder and page an HTML5 game starts from, or nil.
    static func findStart(_ zip: ZipArchive) -> (dir: String, page: String)? {
        let names = zip.entries.map(\.name)
        // Cordova keeps its start page in res/xml/config.xml (<content src="...">)
        var cordovaSrc = "index.html"
        if let cfg = zip.entry("res/xml/config.xml"), let d = try? zip.data(cfg),
           let src = parseAXML(d).first(where: { $0.name == "content" })?.attrs["src"]?.string, !src.isEmpty, !src.contains("://") {
            cordovaSrc = src
        }
        if names.contains("assets/www/" + cordovaSrc) { return ("assets/www/", cordovaSrc) }
        for dir in ["assets/www/", "assets/public/", "assets/"] where names.contains(dir + "index.html") { return (dir, "index.html") }
        // otherwise the shallowest index.html under assets/
        let pages = names.filter { $0.hasPrefix("assets/") && $0.lowercased().hasSuffix("/index.html") }
            .sorted { ($0.split(separator: "/").count, $0) < ($1.split(separator: "/").count, $1) }
        if let pg = pages.first { return ((pg as NSString).deletingLastPathComponent + "/", (pg as NSString).lastPathComponent) }
        return nil
    }

    /// The inner APK of an XAPK / APKS / APKM bundle.
    static func innerAPK(_ zip: ZipArchive) -> ZipEntry? {
        let apks = zip.entries.filter { $0.name.lowercased().hasSuffix(".apk") && !$0.name.contains("/") }
        guard !apks.isEmpty else { return nil }
        var pkg: String?
        if let m = zip.entry("manifest.json"), let d = try? zip.data(m), let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] { pkg = j["package_name"] as? String }
        if let p = pkg, let e = apks.first(where: { $0.name == p + ".apk" }) { return e }
        if let e = apks.first(where: { $0.name == "base.apk" }) { return e }
        return apks.filter { !$0.name.hasPrefix("config.") && !$0.name.hasPrefix("split_") }.max { $0.size < $1.size } ?? apks.max { $0.size < $1.size }
    }

    static func densityRank(_ path: String) -> Int {
        let order = ["xxxhdpi", "xxhdpi", "xhdpi", "hdpi", "mdpi", "ldpi"]
        for (i, d) in order.enumerated() where path.contains("-\(d)") { return 10 - i }
        return 1
    }

    static func importAPK(at url: URL, into games: URL, fallbackName: String) throws -> GameMeta {
        var zip = try ZipArchive(url: url)
        var temp: URL?
        defer { if let t = temp { try? FileManager.default.removeItem(at: t) } }
        if zip.entry("AndroidManifest.xml") == nil, let inner = innerAPK(zip) {
            let t = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".apk")
            try zip.extract(inner, to: t)
            temp = t
            zip = try ZipArchive(url: t)
        }
        let names = zip.entries.map(\.name)
        guard let start = findStart(zip) else {
            if let engine = nativeEngine(names) { throw ImportError.notHTML5(engine: engine) }
            if names.contains(where: { $0.hasPrefix("classes") && $0.hasSuffix(".dex") }) { throw ImportError.notHTML5(engine: "Java / Kotlin") }
            throw ImportError.noGame
        }
        // a native engine with a stray web page (a help or licence page) is still a native game
        if let engine = nativeEngine(names), start.dir != "assets/www/", start.dir != "assets/public/" { throw ImportError.notHTML5(engine: engine) }

        // manifest: package, label, orientation of the launcher activity
        var package: String?, label: String?, orientation = "any"
        if let m = zip.entry("AndroidManifest.xml"), let d = try? zip.data(m) {
            let els = parseAXML(d)
            package = els.first(where: { $0.name == "manifest" })?.attrs["package"]?.string
            label = els.first(where: { $0.name == "application" }).flatMap { $0.byId[labelId]?.string ?? $0.attrs["label"]?.string }
            var current: AXMLElement?, launcher: AXMLElement?, first: AXMLElement?
            for e in els {
                if e.name == "activity" || e.name == "activity-alias" { current = e; if first == nil, e.byId[orientationId] != nil || e.attrs["screenOrientation"] != nil { first = e } }
                else if e.name == "action", let c = current, e.depth > c.depth,
                        (e.byId[nameId]?.string ?? e.attrs["name"]?.string) == "android.intent.action.MAIN", launcher == nil { launcher = c }
            }
            if let a = launcher ?? first, let o = (a.byId[orientationId] ?? a.attrs["screenOrientation"])?.int {
                if [0, 6, 8, 11].contains(o) { orientation = "landscape" } else if [1, 7, 9, 12].contains(o) { orientation = "portrait" }
            }
        }

        let id = String(UUID().uuidString.prefix(8)).lowercased()
        let dir = games.appendingPathComponent(id, isDirectory: true)
        let web = dir.appendingPathComponent("web", isDirectory: true)
        try FileManager.default.createDirectory(at: web, withIntermediateDirectories: true)
        do {
            var copied = 0
            for e in zip.entries where e.name.hasPrefix(start.dir) && !e.isDirectory {
                let rel = String(e.name.dropFirst(start.dir.count))
                guard !rel.isEmpty, !rel.split(separator: "/").contains("..") else { continue }
                try zip.extract(e, to: web.appendingPathComponent(rel))
                copied += 1
            }
            guard copied > 0 else { throw ImportError.noGame }

            // icon: the sharpest launcher icon in res/, else one from the game's own files
            var iconName: String?
            let icons = zip.entries.filter { e in
                let n = e.name.lowercased()
                return n.hasPrefix("res/") && (n.hasSuffix(".png") || n.hasSuffix(".webp")) && n.contains("ic_launcher")
                    && !n.contains("foreground") && !n.contains("background") && !n.contains("monochrome")
            }.sorted { (densityRank($0.name), $0.name.contains("round") ? 0 : 1, $0.size) > (densityRank($1.name), $1.name.contains("round") ? 0 : 1, $1.size) }
            if let ic = icons.first {
                let ext = (ic.name as NSString).pathExtension.lowercased()
                try? zip.extract(ic, to: dir.appendingPathComponent("icon." + ext))
                iconName = "icon." + ext
            } else if let ic = zip.entries.filter({ e in
                let n = (e.name as NSString).lastPathComponent.lowercased()
                return e.name.hasPrefix(start.dir) && n.hasPrefix("icon") && (n.hasSuffix(".png") || n.hasSuffix(".jpg"))
            }).max(by: { $0.size < $1.size }) {
                let ext = (ic.name as NSString).pathExtension.lowercased()
                try? zip.extract(ic, to: dir.appendingPathComponent("icon." + ext))
                iconName = "icon." + ext
            }

            // name: the app label, else the page title, else the package, else the file name
            var title: String?
            if let html = try? String(contentsOf: web.appendingPathComponent(start.page), encoding: .utf8),
               let r = html.range(of: "<title[^>]*>([^<]{1,80})</title>", options: [.regularExpression, .caseInsensitive]) {
                title = String(html[r]).replacingOccurrences(of: "<[^>]+>", with: "", options: .regularExpression)
                    .replacingOccurrences(of: "&amp;", with: "&").replacingOccurrences(of: "&#39;", with: "'").replacingOccurrences(of: "&quot;", with: "\"")
                    .trimmingCharacters(in: .whitespacesAndNewlines)
            }
            let pkgName = package.flatMap { $0.split(separator: ".").last.map { String($0).capitalized } }
            let name = [label, title, pkgName, fallbackName].compactMap { $0 }.first { !$0.isEmpty && !$0.hasPrefix("@") } ?? fallbackName
            let engine = names.contains("\(start.dir)cordova.js") ? "Cordova" : (zip.entry("assets/capacitor.config.json") != nil ? "Capacitor" : "HTML5")
            let meta = GameMeta(id: id, name: name, package: package, startPage: start.page, orientation: orientation, engine: engine, icon: iconName, added: Date())
            let enc = JSONEncoder(); enc.outputFormatting = .prettyPrinted
            try enc.encode(meta).write(to: dir.appendingPathComponent("meta.json"))
            return meta
        } catch {
            try? FileManager.default.removeItem(at: dir)
            throw error
        }
    }
}
