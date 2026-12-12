import Foundation
#if canImport(Compression)
import Compression
#endif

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
    var runtime: String?         // an engine Bawaba downloads once, e.g. "godot-4.8" (see EngineStore)
    var url: String?             // online games: the page to load instead of local files
    var source: String?          // where the game came from (its itch.io page)
    var contentURL: String?      // Ren'Py downloader games: the updates.json the full game is downloaded from
    var contentReady: Bool?      // the full game has been downloaded
    var downloadChecked: Bool?   // Ren'Py: already looked for a downloader address
}

enum ImportError: LocalizedError {
    case notHTML5(engine: String)
    case desktop(String)
    case encrypted
    case godotCSharp
    case noGame
    case noSpace(needed: Int64, free: Int64)
    case notDownloaded
    var errorDescription: String? {
        switch self {
        case .notHTML5(let e): return "This APK is built with \(e), which runs Android code directly."
        case .desktop(let s): return "This is a \(s) build, not a web or Android game."
        case .encrypted: return "The game's files are encrypted."
        case .godotCSharp: return "This Godot game uses C#, which Godot's web engine cannot run."
        case .noGame: return "There is no game in this file."
        case .noSpace: return "Not enough free space."
        case .notDownloaded: return "Some files are still in iCloud."
        }
    }
}

/// Opens an APK (or an XAPK/APKS bundle, or a plain ZIP of a web game), finds the game inside and copies it into the library.
enum APKImporter {
    static let labelId: UInt32 = 0x0101_0001, orientationId: UInt32 = 0x0101_001e, nameId: UInt32 = 0x0101_0003

    /// Native engines whose games cannot run here, recognised by their libraries.
    static func nativeEngine(_ names: [String]) -> String? {
        let libs = names.filter { $0.hasPrefix("lib/") }.map { ($0 as NSString).lastPathComponent.lowercased() }
        let checks: [(String, String)] = [("libunity.so", "Unity"), ("libil2cpp.so", "Unity"), ("libue4.so", "Unreal Engine"), ("libunreal.so", "Unreal Engine"),
                                          ("libflutter.so", "Flutter"), ("libgdx.so", "libGDX"), ("libmonodroid.so", "Xamarin"), ("libreactnativejni.so", "React Native"), ("libhermes.so", "React Native"),
                                          ("libcocos2djs.so", "Cocos"), ("libcocos.so", "Cocos"), ("libcocos2dcpp.so", "Cocos"), ("libyoyo.so", "GameMaker"), ("liblove.so", "LÖVE"),
                                          ("libdefold.so", "Defold"), ("libgame.so", "native code"), ("libmain.so", "native code")]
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

    /// The inner APK of an XAPK / APKS / APKM bundle; with `anywhere`, also an APK inside a folder of a ZIP.
    static func innerAPK(_ zip: ZipArchive, anywhere: Bool = false) -> ZipEntry? {
        let all = zip.entries.filter { $0.name.lowercased().hasSuffix(".apk") && !$0.name.hasPrefix("__MACOSX/") }
        let apks = all.filter { !$0.name.contains("/") }
        guard !apks.isEmpty else { return anywhere ? all.max { $0.size < $1.size } : nil }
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

    // MARK: manifest

    struct Manifest {
        var package: String?
        var label: String?
        var orientation = "any"
        var elements: [AXMLElement] = []
    }

    static func readManifest(_ zip: ZipArchive) -> Manifest {
        var m = Manifest()
        guard let e = zip.entry("AndroidManifest.xml"), let d = try? zip.data(e) else { return m }
        let els = parseAXML(d)
        m.elements = els
        m.package = els.first(where: { $0.name == "manifest" })?.attrs["package"]?.string
        m.label = els.first(where: { $0.name == "application" }).flatMap { $0.byId[labelId]?.string ?? $0.attrs["label"]?.string }
        var current: AXMLElement?, launcher: AXMLElement?, first: AXMLElement?
        for e in els {
            if e.name == "activity" || e.name == "activity-alias" { current = e; if first == nil, e.byId[orientationId] != nil || e.attrs["screenOrientation"] != nil { first = e } }
            else if e.name == "action", let c = current, e.depth > c.depth,
                    (e.byId[nameId]?.string ?? e.attrs["name"]?.string) == "android.intent.action.MAIN", launcher == nil { launcher = c }
        }
        if let a = launcher ?? first, let o = (a.byId[orientationId] ?? a.attrs["screenOrientation"])?.int {
            if [0, 6, 8, 11].contains(o) { m.orientation = "landscape" } else if [1, 7, 9, 12].contains(o) { m.orientation = "portrait" }
        }
        return m
    }

    // MARK: import

    static func importAPK(at url: URL, into games: URL, fallbackName: String, preferredName: String? = nil, progress: ((Double) -> Void)? = nil) throws -> GameMeta {
        if (try? url.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true {
            return try importFolder(at: url, into: games, fallbackName: fallbackName, preferredName: preferredName, progress: progress)
        }
        var zip = try ZipArchive(url: url)
        var temp: URL?
        defer { if let t = temp { try? FileManager.default.removeItem(at: t) } }
        // an XAPK-style bundle, or a ZIP with no web page that carries an APK in a folder
        let hasPage = zip.entries.contains { let l = $0.name.lowercased(); return (l.hasSuffix(".html") || l.hasSuffix(".htm")) && !l.hasPrefix("__macosx/") }
        if zip.entry("AndroidManifest.xml") == nil, let inner = innerAPK(zip) ?? (hasPage ? nil : innerAPK(zip, anywhere: true)) {
            let t = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".apk")
            try zip.extract(inner, to: t)
            temp = t
            zip = try ZipArchive(url: t)
        }
        let names = zip.entries.map(\.name)
        if RenPyPack.isRenPy(names) {
            return try importRenPy(zip, manifest: readManifest(zip), into: games, fallbackName: fallbackName, preferredName: preferredName, progress: progress)
        }
        // the computer version of a Ren'Py game (Windows / Mac / Linux ZIP): its game folder plays the same way
        if zip.entry("AndroidManifest.xml") == nil, let root = RenPyPack.desktopRoot(names) {
            let files = RenPyPack.gameFiles(zip, root: root)
            return try importRenPyGame(files.map { RenPyPack.Source.inZip(zip, $0) }, major: RenPyPack.desktopMajor(names),
                                       names: [preferredName], laterNames: [RenPyPack.cleanName(String(root.split(separator: "/").first ?? "")), RenPyPack.cleanName(fallbackName)],
                                       orientation: "landscape", package: nil, icon: nil, into: games, fallbackName: fallbackName, progress: progress)
        }
        if zip.entry("AndroidManifest.xml") == nil {
            return try importWebZip(zip, into: games, fallbackName: fallbackName, preferredName: preferredName)
        }
        let manifest = readManifest(zip)
        if GodotPack.isGodot(names) {
            return try importGodot(zip, manifest: manifest, into: games, fallbackName: fallbackName, preferredName: preferredName)
        }
        guard let start = findStart(zip) else {
            if let engine = nativeEngine(names) { throw ImportError.notHTML5(engine: engine) }
            if names.contains(where: { $0.hasPrefix("classes") && $0.hasSuffix(".dex") }) { throw ImportError.notHTML5(engine: "Java / Kotlin") }
            throw ImportError.noGame
        }
        // a native engine with a stray web page (a help or licence page) is still a native game
        if let engine = nativeEngine(names), start.dir != "assets/www/", start.dir != "assets/public/" { throw ImportError.notHTML5(engine: engine) }

        let (id, dir, web) = try newFolder(in: games)
        do {
            try copyTree(zip, prefix: start.dir, to: web)
            let iconName = saveIcon(zip, webPrefix: start.dir, to: dir)
            let title = htmlTitle(web.appendingPathComponent(start.page))
            let pkgName = manifest.package.flatMap { $0.split(separator: ".").last.map { String($0).capitalized } }
            let name = firstName([preferredName, manifest.label, title, pkgName], fallback: fallbackName)
            let engine = names.contains("\(start.dir)cordova.js") ? "Cordova" : (zip.entry("assets/capacitor.config.json") != nil ? "Capacitor" : "HTML5")
            let meta = GameMeta(id: id, name: name, package: manifest.package, startPage: start.page, orientation: manifest.orientation, engine: engine, icon: iconName, added: Date())
            try writeMeta(meta, in: dir)
            return meta
        } catch {
            try? FileManager.default.removeItem(at: dir)
            throw error
        }
    }

    /// A Godot APK: its project files are packed into game.pck for Godot's web engine.
    static func importGodot(_ zip: ZipArchive, manifest: APKImporter.Manifest, into games: URL, fallbackName: String, preferredName: String?) throws -> GameMeta {
        let names = zip.entries.map(\.name)
        if GodotPack.usesCSharp(names) { throw ImportError.godotCSharp }
        guard let pb = zip.entry("assets/project.binary") else {
            // an encrypted directory hides every file name; without a project the game data lives elsewhere (an expansion file)
            if zip.entry("assets/assets.sparsepck") != nil { throw ImportError.encrypted }
            throw ImportError.noGame
        }
        if names.contains(where: { $0.hasPrefix("assets/") && $0.hasSuffix(".gde") }) { throw ImportError.encrypted }
        if let s = zip.entries.first(where: { $0.name.hasPrefix("assets/") && ($0.name.hasSuffix(".gdc") || $0.name.hasSuffix(".gd")) }),
           let d = try? zip.data(s), d.count >= 4, Array(d.prefix(4)) == Array("GDEC".utf8) { throw ImportError.encrypted }

        let settings = GodotPack.projectSettings((try? zip.data(pb)) ?? Data())
        var version = GodotPack.version(fromManifest: manifest.elements) ?? GodotPack.version(fromSettings: settings)
        if version == nil { version = names.contains(where: { $0.hasPrefix("assets/.godot/") }) ? (4, 99) : (3, 6) }
        let rt = GodotPack.runtime(major: version!.0, minor: version!.1 == 99 ? nil : version!.1)

        var orientation = manifest.orientation
        if orientation == "any", let o = settings["display/window/handheld/orientation"]?.first {
            if ["0", "2", "4", "landscape", "reverse_landscape", "sensor_landscape"].contains(o) { orientation = "landscape" }
            else if ["1", "3", "5", "portrait", "reverse_portrait", "sensor_portrait"].contains(o) { orientation = "portrait" }
        }

        let (id, dir, web) = try newFolder(in: games)
        do {
            let files = GodotPack.projectFiles(zip)
            guard !files.isEmpty else { throw ImportError.noGame }
            let pck = web.appendingPathComponent("game.pck")
            try GodotPack.writePCK(files, from: zip, to: pck, major: rt.major, minor: rt.minor)
            let size = ((try? FileManager.default.attributesOfItem(atPath: pck.path)[.size]) as? NSNumber)?.uint64Value ?? 0
            let pkgName = manifest.package.flatMap { $0.split(separator: ".").last.map { String($0).capitalized } }
            let name = firstName([preferredName, manifest.label, settings["application/config/name"]?.first, pkgName], fallback: fallbackName)
            try GodotPack.loaderHTML(title: name, runtime: rt.name, packSize: size).write(to: web.appendingPathComponent("index.html"), atomically: true, encoding: .utf8)
            let iconName = saveIcon(zip, webPrefix: nil, to: dir)
            let label = version!.1 == 99 ? "Godot \(version!.0)" : "Godot \(version!.0).\(version!.1)"
            let meta = GameMeta(id: id, name: name, package: manifest.package, startPage: "index.html", orientation: orientation,
                                engine: label, icon: iconName, added: Date(), runtime: rt.name)
            try writeMeta(meta, in: dir)
            return meta
        } catch {
            try? FileManager.default.removeItem(at: dir)
            throw error
        }
    }

    /// A Ren'Py APK: its game folder is turned into a web build for Ren'Py's web engine (see RenPyPack).
    static func importRenPy(_ zip: ZipArchive, manifest: Manifest, into games: URL, fallbackName: String, preferredName: String?, progress: ((Double) -> Void)? = nil) throws -> GameMeta {
        let files = RenPyPack.gameFiles(zip)
        let pkgName = manifest.package.flatMap { $0.split(separator: ".").last.map { String($0).capitalized } }
        return try importRenPyGame(files.map { RenPyPack.Source.inZip(zip, $0) }, major: RenPyPack.major(zip, files: files),
                                   names: [preferredName, manifest.label], laterNames: [pkgName],
                                   orientation: manifest.orientation == "portrait" ? "portrait" : "landscape", package: manifest.package,
                                   icon: { saveIcon(zip, webPrefix: nil, to: $0) }, into: games, fallbackName: fallbackName, progress: progress)
    }

    /// A Ren'Py game folder (from an APK, a computer version or a folder on the phone) made into a web build.
    /// `names` are tried before the name in options.rpy, `laterNames` after it.
    static func importRenPyGame(_ sources: [RenPyPack.Source], major: Int, names: [String?], laterNames: [String?] = [], orientation: String,
                                package: String?, icon: ((URL) -> String?)?, into games: URL, fallbackName: String,
                                progress: ((Double) -> Void)?) throws -> GameMeta {
        // no scripts: the game lives in an expansion file that is not in this APK
        guard sources.contains(where: { let l = $0.path.lowercased(); return l.hasSuffix(".rpyc") || l.hasSuffix(".rpy") || l.hasSuffix(".rpa") }) else { throw ImportError.noGame }
        let needed = RenPyPack.spaceNeeded(sources)
        if let free = RenPyDownloader.freeSpace(near: games), free < needed { throw ImportError.noSpace(needed: needed, free: free) }
        let (id, dir, web) = try newFolder(in: games)
        do {
            let r = try RenPyPack.convert(sources, to: web, moveFiles: false, progress: progress)
            // replaced by the engine's page (bawaba.html) each time the game is opened
            try Data("<!DOCTYPE html><meta charset=\"utf-8\"><body style=\"background:#000\"></body>".utf8).write(to: web.appendingPathComponent("index.html"))
            let name = firstName(names + [r.name] + laterNames, fallback: fallbackName)
            var iconName = icon?(dir)
            if iconName == nil, let d = r.icon, (try? d.write(to: dir.appendingPathComponent("icon.png"))) != nil { iconName = "icon.png" }
            var meta = GameMeta(id: id, name: name, package: package, startPage: "index.html", orientation: orientation,
                                engine: "Ren'Py \(major)", icon: iconName, added: Date(), runtime: RenPyPack.runtime(major: major))
            meta.contentURL = r.downloadURL
            meta.downloadChecked = true
            try writeMeta(meta, in: dir)
            return meta
        } catch {
            try? FileManager.default.removeItem(at: dir)
            throw error
        }
    }

    /// A folder picked in the Files app: an unzipped Ren'Py game (computer version or its game folder) or a web game.
    static func importFolder(at url: URL, into games: URL, fallbackName: String, preferredName: String?, progress: ((Double) -> Void)?) throws -> GameMeta {
        let fm = FileManager.default
        let base = url.standardizedFileURL.path
        var files: [(url: URL, path: String)] = []
        var inCloud = false
        if let walker = fm.enumerator(at: url, includingPropertiesForKeys: [.isRegularFileKey]) {
            for case let u as URL in walker {
                let last = u.lastPathComponent
                if last.hasPrefix(".") { if last.hasSuffix(".icloud") { inCloud = true }; continue }
                guard (try? u.resourceValues(forKeys: [.isRegularFileKey]))?.isRegularFile == true else { continue }
                files.append((u, String(u.standardizedFileURL.path.dropFirst(base.count + 1))))
            }
        }
        let names = files.map(\.path)
        let folderName = url.lastPathComponent
        if let root = RenPyPack.desktopRoot(names) ?? (names.contains(where: { $0.hasSuffix(".rpa") || $0.hasSuffix(".rpyc") }) ? "" : nil) {
            if inCloud { throw ImportError.notDownloaded }
            let sources = files.filter { $0.path.hasPrefix(root) }.compactMap { f -> RenPyPack.Source? in
                let rel = String(f.path.dropFirst(root.count))
                return RenPyPack.isGamePath(rel, desktop: true) ? .onDisk(f.url, path: rel) : nil
            }
            // a folder called "game": the name comes from the folder around it
            let top = root.isEmpty ? (folderName == "game" ? url.deletingLastPathComponent().lastPathComponent : folderName) : String(root.split(separator: "/").first ?? "")
            return try importRenPyGame(sources, major: RenPyPack.desktopMajor(names.map { root.isEmpty ? "game/" + $0 : $0 }),
                                       names: [preferredName], laterNames: [RenPyPack.cleanName(top == "game" ? folderName : top)],
                                       orientation: "landscape", package: nil, icon: nil, into: games, fallbackName: folderName, progress: progress)
        }
        // a web game: the shallowest index.html
        func depth(_ p: String) -> Int { p.split(separator: "/").count }
        guard let page = names.filter({ ($0 as NSString).lastPathComponent.lowercased() == "index.html" }).min(by: { depth($0) < depth($1) }) else {
            throw inCloud ? ImportError.notDownloaded : ImportError.noGame
        }
        if inCloud { throw ImportError.notDownloaded }
        let prefix = page.contains("/") ? (page as NSString).deletingLastPathComponent + "/" : ""
        let (id, dir, web) = try newFolder(in: games)
        do {
            for f in files where f.path.hasPrefix(prefix) {
                let dest = web.appendingPathComponent(String(f.path.dropFirst(prefix.count)))
                try fm.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
                try fm.copyItem(at: f.url, to: dest)
            }
            let start = String(page.dropFirst(prefix.count))
            let name = firstName([preferredName, htmlTitle(web.appendingPathComponent(start)), RenPyPack.cleanName(folderName)], fallback: folderName)
            let meta = GameMeta(id: id, name: name, package: nil, startPage: start, orientation: "any", engine: "HTML5", icon: nil, added: Date())
            try writeMeta(meta, in: dir)
            return meta
        } catch {
            try? fm.removeItem(at: dir)
            throw error
        }
    }

    /// A ZIP without an Android manifest: a web game as downloaded from itch.io (index.html and its files).
    static func importWebZip(_ zip: ZipArchive, into games: URL, fallbackName: String, preferredName: String?) throws -> GameMeta {
        let names = zip.entries.map(\.name).filter { n in
            !n.hasPrefix("__MACOSX/") && !(n as NSString).lastPathComponent.hasPrefix("._") && !n.hasSuffix("/")
        }
        func depthOrder(_ a: String, _ b: String) -> Bool { (a.split(separator: "/").count, a.count, a) < (b.split(separator: "/").count, b.count, b) }
        let pages = names.filter { ($0 as NSString).lastPathComponent.lowercased() == "index.html" }.sorted(by: depthOrder)
        let other = names.filter { let l = $0.lowercased(); return l.hasSuffix(".html") || l.hasSuffix(".htm") }.sorted(by: depthOrder)
        guard let page = pages.first ?? other.first else {
            let low = names.map { $0.lowercased() }
            if low.contains(where: { $0.hasSuffix(".exe") }) { throw ImportError.desktop("Windows") }
            if low.contains(where: { $0.contains(".app/contents/") }) { throw ImportError.desktop("macOS") }
            if low.contains(where: { $0.hasSuffix(".x86_64") || $0.hasSuffix(".x86") || $0.hasSuffix(".sh") || $0.hasSuffix(".appimage") }) { throw ImportError.desktop("Linux") }
            throw ImportError.noGame
        }
        let prefix = page.contains("/") ? (page as NSString).deletingLastPathComponent + "/" : ""
        let startPage = String(page.dropFirst(prefix.count))
        let html = zip.entry(page).flatMap { try? zip.data($0) }.map { String(decoding: $0, as: UTF8.self) } ?? ""
        let inDir = names.filter { $0.hasPrefix(prefix) && !$0.dropFirst(prefix.count).contains("/") }

        // Godot web exports that need threads (SharedArrayBuffer) are rerun on the single-threaded engine.
        let pcks = inDir.filter { $0.lowercased().hasSuffix(".pck") }
        let godot = !pcks.isEmpty && (html.contains("GODOT_CONFIG") || html.contains("new Engine("))
        let threads = html.contains("GODOT_THREADS_ENABLED = true") || html.contains("\"ensureCrossOriginIsolationHeaders\":true")
            || inDir.contains { $0.hasSuffix(".worker.js") && !$0.hasSuffix(".service.worker.js") }
        let extensions = html.range(of: "\"gdextensionLibs\":\\[\"", options: .regularExpression) != nil || html.range(of: "\"gdnativeLibs\":\\[\"", options: .regularExpression) != nil

        let (id, dir, web) = try newFolder(in: games)
        do {
            var meta: GameMeta
            let title = htmlTitleText(html)
            let name = firstName([preferredName, title], fallback: fallbackName)
            if godot && threads && !extensions, let pckName = pcks.first, let entry = zip.entry(pckName) {
                let pck = web.appendingPathComponent("game.pck")
                try zip.extract(entry, to: pck)
                guard let v = GodotPack.pckVersion(pck) else { throw ImportError.encrypted }
                let rt = GodotPack.runtime(major: v.0, minor: v.1)
                if rt.major < v.0 || (rt.major == v.0 && rt.minor < v.1) {
                    // newer than every hosted engine: say it is ours, the engine refuses newer packs outright
                    if let h = try? FileHandle(forWritingTo: pck) {
                        h.seek(toFileOffset: 8)
                        h.write(Data(withUnsafeBytes(of: UInt32(rt.major).littleEndian) { Array($0) } + withUnsafeBytes(of: UInt32(rt.minor).littleEndian) { Array($0) }))
                        h.closeFile()
                    }
                }
                let size = ((try? FileManager.default.attributesOfItem(atPath: pck.path)[.size]) as? NSNumber)?.uint64Value ?? 0
                try GodotPack.loaderHTML(title: name, runtime: rt.name, packSize: size).write(to: web.appendingPathComponent("index.html"), atomically: true, encoding: .utf8)
                meta = GameMeta(id: id, name: name, package: nil, startPage: "index.html", orientation: "any", engine: "Godot \(v.0).\(v.1)", icon: nil, added: Date(), runtime: rt.name)
            } else {
                try copyTree(zip, prefix: prefix, to: web, skipping: { $0.hasPrefix("__MACOSX/") || ($0 as NSString).lastPathComponent.hasPrefix("._") })
                unpackCompressed(in: web)
                let engine: String
                if godot { engine = "Godot (Web)" }
                else if html.contains("UnityLoader") || html.contains("createUnityInstance") { engine = "Unity (Web)" }
                else if html.contains("c3runtime") || html.contains("Construct 3") { engine = "Construct" }
                else if html.lowercased().contains("phaser") { engine = "Phaser" }
                else if html.contains("gdjs") { engine = "GDevelop" }
                else if html.contains("rpg_core") || html.contains("rmmz_core") { engine = "RPG Maker" }
                else { engine = "HTML5" }
                meta = GameMeta(id: id, name: name, package: nil, startPage: startPage, orientation: "any", engine: engine, icon: nil, added: Date())
            }
            // an icon from the game's own files, if it has one
            if let ic = zip.entries.filter({ e in
                let n = (e.name as NSString).lastPathComponent.lowercased()
                return e.name.hasPrefix(prefix) && e.size > 500 && e.size < 2_000_000
                    && ["icon", "favicon", "logo", "apple-touch-icon"].contains(where: { n.hasPrefix($0) }) && (n.hasSuffix(".png") || n.hasSuffix(".jpg") || n.hasSuffix(".webp"))
            }).max(by: { $0.size < $1.size }) {
                let ext = (ic.name as NSString).pathExtension.lowercased()
                if (try? zip.extract(ic, to: dir.appendingPathComponent("icon." + ext))) != nil { meta.icon = "icon." + ext }
            }
            try writeMeta(meta, in: dir)
            return meta
        } catch {
            try? FileManager.default.removeItem(at: dir)
            throw error
        }
    }

    // MARK: helpers

    static func newFolder(in games: URL) throws -> (String, URL, URL) {
        let id = String(UUID().uuidString.prefix(8)).lowercased()
        let dir = games.appendingPathComponent(id, isDirectory: true)
        let web = dir.appendingPathComponent("web", isDirectory: true)
        try FileManager.default.createDirectory(at: web, withIntermediateDirectories: true)
        return (id, dir, web)
    }

    static func writeMeta(_ meta: GameMeta, in dir: URL) throws {
        let enc = JSONEncoder(); enc.outputFormatting = .prettyPrinted
        try enc.encode(meta).write(to: dir.appendingPathComponent("meta.json"))
    }

    static func copyTree(_ zip: ZipArchive, prefix: String, to web: URL, skipping skip: (String) -> Bool = { _ in false }) throws {
        var copied = 0
        for e in zip.entries where e.name.hasPrefix(prefix) && !e.isDirectory && !skip(e.name) {
            let rel = String(e.name.dropFirst(prefix.count))
            guard !rel.isEmpty, !rel.split(separator: "/").contains("..") else { continue }
            try zip.extract(e, to: web.appendingPathComponent(rel))
            copied += 1
        }
        guard copied > 0 else { throw ImportError.noGame }
    }

    static func firstName(_ candidates: [String?], fallback: String) -> String {
        candidates.compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }.first { !$0.isEmpty && !$0.hasPrefix("@") } ?? fallback
    }

    static func htmlTitle(_ url: URL) -> String? {
        (try? String(contentsOf: url, encoding: .utf8)).flatMap(htmlTitleText)
    }

    static func htmlTitleText(_ html: String) -> String? {
        guard let r = html.range(of: "<title[^>]*>([^<]{1,80})</title>", options: [.regularExpression, .caseInsensitive]) else { return nil }
        var t = String(html[r]).replacingOccurrences(of: "<[^>]+>", with: "", options: .regularExpression)
            .replacingOccurrences(of: "&amp;", with: "&").replacingOccurrences(of: "&#39;", with: "'").replacingOccurrences(of: "&quot;", with: "\"")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        if t.hasPrefix("Unity WebGL Player | ") { t = String(t.dropFirst(21)) }
        return t.isEmpty || t.lowercased() == "index" ? nil : t
    }

    /// The sharpest launcher icon in res/ (ic_launcher, or Godot's mipmap/icon), else one from the game's own files.
    static func saveIcon(_ zip: ZipArchive, webPrefix: String?, to dir: URL) -> String? {
        let icons = zip.entries.filter { e in
            let n = e.name.lowercased(), file = (n as NSString).lastPathComponent
            let launcher = n.contains("ic_launcher") || (n.hasPrefix("res/mipmap") && (file == "icon.png" || file == "icon.webp"))
            return n.hasPrefix("res/") && (n.hasSuffix(".png") || n.hasSuffix(".webp")) && launcher
                && !n.contains("foreground") && !n.contains("background") && !n.contains("monochrome")
        }.sorted { (densityRank($0.name), $0.name.contains("round") ? 0 : 1, $0.size) > (densityRank($1.name), $1.name.contains("round") ? 0 : 1, $1.size) }
        var pick = icons.first
        if pick == nil, let p = webPrefix {
            pick = zip.entries.filter { e in
                let n = (e.name as NSString).lastPathComponent.lowercased()
                return e.name.hasPrefix(p) && n.hasPrefix("icon") && (n.hasSuffix(".png") || n.hasSuffix(".jpg"))
            }.max { $0.size < $1.size }
        }
        guard let ic = pick else { return nil }
        let ext = (ic.name as NSString).pathExtension.lowercased()
        guard (try? zip.extract(ic, to: dir.appendingPathComponent("icon." + ext))) != nil else { return nil }
        return "icon." + ext
    }

    /// Web builds (Unity WebGL and others) often ship .gz / .br files that a web server would send with
    /// Content-Encoding. Bawaba has no such server, so they are unpacked in place, keeping their names;
    /// their loaders then receive what a correctly configured server would have delivered.
    static func unpackCompressed(in web: URL) {
        guard let walker = FileManager.default.enumerator(at: web, includingPropertiesForKeys: nil) else { return }
        for case let f as URL in walker {
            let ext = f.pathExtension.lowercased()
            guard ext == "gz" || ext == "br", let d = try? Data(contentsOf: f) else { continue }
            if let plain = ext == "gz" ? gunzip(d) : brotliDecode(d) { try? plain.write(to: f, options: .atomic) }
        }
    }

    static func gunzip(_ d: Data) -> Data? {
        let b = Bytes(d)
        guard b.count > 18, b.u8(0) == 0x1f, b.u8(1) == 0x8b, b.u8(2) == 8 else { return nil }
        let flags = b.u8(3)
        var p = 10
        if flags & 4 != 0 { p += 2 + Int(b.u16(p)) }
        if flags & 8 != 0 { while p < b.count && b.u8(p) != 0 { p += 1 }; p += 1 }
        if flags & 16 != 0 { while p < b.count && b.u8(p) != 0 { p += 1 }; p += 1 }
        if flags & 2 != 0 { p += 2 }
        let size = Int(b.u32(b.count - 4))
        guard p < b.count - 8, size > 0 else { return nil }
        return try? inflateRaw(d.subdata(in: p..<(d.count - 8)), size: size)
    }

    static func brotliDecode(_ d: Data) -> Data? {
        #if canImport(Compression)
        let s = UnsafeMutablePointer<compression_stream>.allocate(capacity: 1)
        defer { s.deallocate() }
        guard compression_stream_init(s, COMPRESSION_STREAM_DECODE, compression_algorithm(rawValue: 0xB02)) == COMPRESSION_STATUS_OK else { return nil }
        defer { compression_stream_destroy(s) }
        let cap = 1 << 20
        let buf = UnsafeMutablePointer<UInt8>.allocate(capacity: cap)
        defer { buf.deallocate() }
        var out = Data()
        var status = COMPRESSION_STATUS_OK
        d.withUnsafeBytes { (src: UnsafeRawBufferPointer) in
            guard let base = src.bindMemory(to: UInt8.self).baseAddress else { status = COMPRESSION_STATUS_ERROR; return }
            s.pointee.src_ptr = base
            s.pointee.src_size = d.count
            repeat {
                s.pointee.dst_ptr = buf
                s.pointee.dst_size = cap
                status = compression_stream_process(s, Int32(COMPRESSION_STREAM_FINALIZE.rawValue))
                out.append(buf, count: cap - s.pointee.dst_size)
            } while status == COMPRESSION_STATUS_OK && out.count < 1_500_000_000
        }
        return status == COMPRESSION_STATUS_END ? out : nil
        #else
        return nil
        #endif
    }
}
