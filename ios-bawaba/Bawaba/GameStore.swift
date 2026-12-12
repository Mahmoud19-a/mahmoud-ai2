import UIKit

/// The imported games, one folder each in Application Support/Games.
final class GameStore {
    static let shared = GameStore()
    let root: URL
    private(set) var games: [GameMeta] = []

    private init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        root = base.appendingPathComponent("Games", isDirectory: true)
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        reload()
    }

    func reload() {
        let dirs = (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        let dec = JSONDecoder()
        games = dirs.compactMap { d in (try? Data(contentsOf: d.appendingPathComponent("meta.json"))).flatMap { try? dec.decode(GameMeta.self, from: $0) } }
            .sorted { $0.added > $1.added }
    }

    func folder(_ g: GameMeta) -> URL { root.appendingPathComponent(g.id, isDirectory: true) }
    func webFolder(_ g: GameMeta) -> URL { folder(g).appendingPathComponent("web", isDirectory: true) }

    func icon(_ g: GameMeta) -> UIImage? {
        guard let n = g.icon else { return nil }
        return UIImage(contentsOfFile: folder(g).appendingPathComponent(n).path)
    }

    func save(_ g: GameMeta) {
        let enc = JSONEncoder(); enc.outputFormatting = .prettyPrinted
        try? enc.encode(g).write(to: folder(g).appendingPathComponent("meta.json"))
        reload()
    }

    func delete(_ g: GameMeta) {
        try? FileManager.default.removeItem(at: folder(g))
        reload()
    }

    /// Imports an APK / XAPK / ZIP. Runs on a background queue; the caller reloads the list on the main queue.
    func add(apk url: URL, name: String? = nil, progress: ((Double) -> Void)? = nil) throws -> GameMeta {
        let fallback = url.deletingPathExtension().lastPathComponent
        return try APKImporter.importAPK(at: url, into: root, fallbackName: fallback, preferredName: name, progress: progress)
    }

    /// A web game that is played from its site (an itch.io HTML5 game), kept in the library as a link.
    func addOnline(name: String, url: URL, source: URL?, orientation: String) -> GameMeta {
        let id = String(UUID().uuidString.prefix(8)).lowercased()
        try? FileManager.default.createDirectory(at: root.appendingPathComponent(id, isDirectory: true), withIntermediateDirectories: true)
        let meta = GameMeta(id: id, name: name, package: nil, startPage: "", orientation: orientation, engine: "أونلاين",
                            icon: nil, added: Date(), runtime: nil, url: url.absoluteString, source: source?.absoluteString)
        save(meta)
        return meta
    }

    /// Fetches a picture (an itch.io cover) as the game's icon when it has none.
    func fetchIcon(for g: GameMeta, from url: URL, done: @escaping () -> Void) {
        URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
            guard let self = self, let data = data, let img = UIImage(data: data), let png = img.pngData() else { return }
            DispatchQueue.main.async {
                guard var m = self.games.first(where: { $0.id == g.id }), m.icon == nil else { return }
                try? png.write(to: self.folder(m).appendingPathComponent("icon.png"))
                m.icon = "icon.png"
                self.save(m)
                done()
            }
        }.resume()
    }

    /// Games still waiting for an engine download.
    func needsEngine(_ g: GameMeta) -> String? {
        guard let r = g.runtime, !EngineStore.shared.isInstalled(r) else { return nil }
        return r
    }
}
