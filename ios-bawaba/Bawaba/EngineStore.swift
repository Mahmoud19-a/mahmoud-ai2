import Foundation

/// Game engines Bawaba downloads once and shares between games (Application Support/Engines/<name>/).
/// The engines ship inside the app (Engines/*.zip, added by the IPA workflow) and are unpacked the first
/// time a game needs one; without that copy they are downloaded. They come from this project's "bawaba-engines" release: Godot's official web export templates,
/// unchanged (.github/workflows/bawaba-godot.yml), and Ren'Py's web engine (.github/workflows/bawaba-renpy.yml).
final class EngineStore {
    static let shared = EngineStore()
    static let releaseURL = "https://github.com/Mahmoud19-a/mahmoud-ai2/releases/download/bawaba-engines/"
    let root: URL
    private var running: [String: [(Error?) -> Void]] = [:]
    private var observations: [String: NSKeyValueObservation] = [:]

    private init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        root = base.appendingPathComponent("Engines", isDirectory: true)
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    func folder(_ name: String) -> URL { root.appendingPathComponent(name, isDirectory: true) }

    func isInstalled(_ name: String) -> Bool {
        let f = folder(name)
        let files = name.hasPrefix("renpy-") ? ["bawaba.html", "VERSION.txt"] : ["godot.wasm", "godot.js"]
        return files.allSatisfy { FileManager.default.fileExists(atPath: f.appendingPathComponent($0).path) }
    }

    /// The engine's zip shipped inside the app (Engines/<name>.zip), so games play without internet.
    func bundledZip(_ name: String) -> URL? { Bundle.main.url(forResource: name, withExtension: "zip", subdirectory: "Engines") }

    /// Unpacks an engine, from the copy inside the app or else from the internet.
    /// `progress` gets 0...1 on the main queue; `done` is called on the main queue.
    func install(_ name: String, progress: @escaping (Double) -> Void, done: @escaping (Error?) -> Void) {
        if isInstalled(name) { return done(nil) }
        if running[name] != nil { running[name]?.append(done); return }
        running[name] = [done]
        if let local = bundledZip(name) {
            DispatchQueue.global(qos: .userInitiated).async {
                var failure: Error?
                do { try self.unpack(local, as: name) { f in DispatchQueue.main.async { progress(f) } } } catch { failure = error }
                DispatchQueue.main.async { self.finish(name, failure ?? (self.isInstalled(name) ? nil : URLError(.cannotDecodeContentData))) }
            }
            return
        }
        guard let url = URL(string: Self.releaseURL + name + ".zip") else { return finish(name, URLError(.badURL)) }
        let task = URLSession.shared.downloadTask(with: url) { [weak self] tmp, response, error in
            guard let self = self else { return }
            var failure: Error? = error
            if failure == nil, let http = response as? HTTPURLResponse, http.statusCode != 200 { failure = URLError(.fileDoesNotExist) }
            if failure == nil, let tmp = tmp {
                do { try self.unpack(tmp, as: name) } catch { failure = error }
            }
            DispatchQueue.main.async { self.finish(name, failure ?? (self.isInstalled(name) ? nil : URLError(.cannotDecodeContentData))) }
        }
        observations[name] = task.progress.observe(\.fractionCompleted) { p, _ in
            let f = p.fractionCompleted
            DispatchQueue.main.async { progress(f) }
        }
        task.resume()
    }

    private func unpack(_ zipFile: URL, as name: String, progress: ((Double) -> Void)? = nil) throws {
        let staging = root.appendingPathComponent(name + ".part", isDirectory: true)
        try? FileManager.default.removeItem(at: staging)
        let zip = try ZipArchive(url: zipFile)
        let files = zip.entries.filter { !$0.isDirectory && !$0.name.contains("..") }
        let total = max(1, files.reduce(UInt64(0)) { $0 + $1.size })
        var done: UInt64 = 0
        for e in files {
            try zip.extract(e, to: staging.appendingPathComponent(e.name))
            done += e.size
            progress?(Double(done) / Double(total))
        }
        try? FileManager.default.removeItem(at: folder(name))
        try FileManager.default.moveItem(at: staging, to: folder(name))
    }

    private func finish(_ name: String, _ error: Error?) {
        observations[name] = nil
        let waiting = running.removeValue(forKey: name) ?? []
        waiting.forEach { $0(error) }
    }
}
