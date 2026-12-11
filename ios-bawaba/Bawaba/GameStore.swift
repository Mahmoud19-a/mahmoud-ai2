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

    func add(apk url: URL) throws -> GameMeta {
        let name = url.deletingPathExtension().lastPathComponent
        // runs on a background queue; the caller reloads the list on the main queue
        return try APKImporter.importAPK(at: url, into: root, fallbackName: name)
    }
}
