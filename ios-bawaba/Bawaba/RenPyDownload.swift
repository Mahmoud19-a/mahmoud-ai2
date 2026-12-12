import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Downloads the full game of a Ren'Py "downloader" game.
///
/// Big Ren'Py games for phones ship as a small game that calls updater.start_game_download(url): on first
/// launch Ren'Py fetches the real game from the developer's server and runs it. Ren'Py's web engine cannot
/// run that downloader (it needs threads), so Bawaba does the same work itself, following Ren'Py's update
/// format (renpy/update/): updates.json names "<package>.files.rpu", a zlib-compressed JSON list of files,
/// each made of segments (offset, size, sha256 of the data); the data of the segments is stored, often
/// zlib-compressed, in block files rpu/<hash>.rpu next to updates.json, fetched with HTTP range requests.
/// The files are written into `staging`, then turned into a web build like an APK's game (RenPyPack.convert).
final class RenPyDownloader: NSObject, URLSessionDownloadDelegate {
    struct Segment { let offset: UInt64; let size: Int; let hash: String; let compressed: Int }
    struct Entry { let name: String; let segments: [Segment] }
    struct Plan {
        var files: [Entry] = []
        /// For each block file, the segments to fetch from it (each needed segment once).
        var blocks: [(name: String, segments: [Segment])] = []
        var downloadBytes: Int64 = 0
        var gameBytes: Int64 = 0
    }

    enum Failure: LocalizedError {
        case server(String), digest, segment(String), noSpace(needed: Int64)
        var errorDescription: String? {
            switch self {
            case .server(let s): return "Server: \(s)"
            case .digest: return "The file list does not match its checksum."
            case .segment(let s): return "Damaged data (\(s))."
            case .noSpace: return "Not enough free space."
            }
        }
    }

    let updatesURL: URL
    let staging: URL
    /// (bytes downloaded, bytes to download), on a background queue.
    var onProgress: ((Int64, Int64) -> Void)?

    private var session: URLSession!
    private let done = DispatchSemaphore(value: 0)
    private var file: URL?, failure: Error?, status = 0
    private var counted: Int64 = 0, total: Int64 = 0
    private(set) var cancelled = false

    init(updatesURL: URL, staging: URL) {
        self.updatesURL = updatesURL
        self.staging = staging
        super.init()
        let cfg = URLSessionConfiguration.default
        cfg.timeoutIntervalForRequest = 60
        cfg.requestCachePolicy = .reloadIgnoringLocalCacheData
        session = URLSession(configuration: cfg, delegate: self, delegateQueue: nil)
    }

    func cancel() {
        cancelled = true
        session.invalidateAndCancel()
        done.signal()
    }

    // MARK: plan

    /// Reads updates.json and the file list. Call off the main thread.
    func plan() throws -> Plan {
        let index = try Data(contentsOf: fetch(updatesURL).0)
        guard let json = try JSONSerialization.jsonObject(with: index) as? [String: Any] else { throw Failure.server("updates.json") }
        let names = ["gameonly"] + json.keys.sorted()
        guard let pkgName = names.first(where: { (json[$0] as? [String: Any])?["rpu_url"] is String }),
              let pkg = json[pkgName] as? [String: Any], let rpu = pkg["rpu_url"] as? String,
              let listURL = URL(string: rpu, relativeTo: updatesURL)?.absoluteURL else { throw Failure.server("no rpu package") }
        let raw = try Data(contentsOf: fetch(listURL).0)
        if let want = pkg["rpu_digest"] as? String, let got = Self.sha256(raw), got != want { throw Failure.digest }
        guard raw.count > 2, let list = try JSONSerialization.jsonObject(with: inflateUnknownSize(raw.dropFirst(2))) as? [String: Any] else { throw Failure.server("file list") }

        func entries(_ key: String) -> [Entry] {
            ((list[key] as? [[String: Any]]) ?? []).compactMap { d in
                guard let name = d["name"] as? String else { return nil }
                let segs = ((d["segments"] as? [[String: Any]]) ?? []).compactMap { s -> Segment? in
                    guard let o = (s["offset"] as? NSNumber)?.uint64Value, let n = (s["size"] as? NSNumber)?.intValue, let h = s["hash"] as? String else { return nil }
                    return Segment(offset: o, size: n, hash: h, compressed: (s["compressed"] as? NSNumber)?.intValue ?? 0)
                }
                return Entry(name: name.replacingOccurrences(of: "\\", with: "/"), segments: segs)
            }
        }
        var p = Plan()
        p.files = entries("files").filter { !$0.name.hasPrefix("/") && !$0.name.split(separator: "/").contains("..") }
        var needed = Set<String>()
        for f in p.files { for s in f.segments { needed.insert(s.hash); p.gameBytes += Int64(s.size) } }
        for b in entries("blocks") {
            let segs = b.segments.filter { needed.remove($0.hash) != nil }.sorted { $0.offset < $1.offset }
            guard !segs.isEmpty else { continue }
            p.blocks.append((b.name, segs))
            p.downloadBytes += segs.reduce(Int64(0)) { $0 + Int64($1.size) }
        }
        if let missing = needed.first { throw Failure.segment("no block has \(missing.prefix(12))") }
        return p
    }

    // MARK: download

    /// Downloads every file into `staging`. Blocks already finished (listed in .done) are skipped, so an
    /// interrupted download continues where it stopped. Call off the main thread.
    func run(_ plan: Plan) throws {
        let fm = FileManager.default
        try fm.createDirectory(at: staging, withIntermediateDirectories: true)
        let doneList = staging.appendingPathComponent(".done")
        var finished = Set(((try? String(contentsOf: doneList, encoding: .utf8)) ?? "").split(separator: "\n").map(String.init))

        var targets: [String: [(String, UInt64)]] = [:]
        for f in plan.files {
            let url = staging.appendingPathComponent(f.name)
            try fm.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            if !fm.fileExists(atPath: url.path) { fm.createFile(atPath: url.path, contents: nil) }
            for s in f.segments { targets[s.hash, default: []].append((f.name, s.offset)) }
        }
        total = plan.downloadBytes
        counted = plan.blocks.filter { finished.contains($0.name) }.reduce(Int64(0)) { $0 + $1.segments.reduce(Int64(0)) { $0 + Int64($1.size) } }
        onProgress?(counted, total)
        guard let rpuDir = URL(string: "rpu/", relativeTo: updatesURL)?.absoluteURL else { throw Failure.server("rpu") }

        for block in plan.blocks where !finished.contains(block.name) {
            // neighbouring segments are fetched together
            var runs: [[Segment]] = []
            for s in block.segments {
                if let last = runs.last?.last, last.offset + UInt64(last.size) == s.offset, runs[runs.count - 1].count < 64 { runs[runs.count - 1].append(s) }
                else { runs.append([s]) }
            }
            let url = rpuDir.appendingPathComponent(block.name)
            // a server without range requests sends the whole block file: it is then kept for the block's other runs
            var whole: URL?
            defer { if let w = whole { try? fm.removeItem(at: w) } }
            for run in runs {
                if cancelled { throw CancellationError() }
                let start = run[0].offset, end = run[run.count - 1].offset + UInt64(run[run.count - 1].size) - 1
                let part: URL, shift: UInt64
                if let w = whole { part = w; shift = 0 }
                else {
                    let (got, code) = try fetch(url, range: start...end)
                    part = got
                    if code == 206 { shift = start } else { shift = 0; whole = got }
                }
                defer { if part != whole { try? fm.removeItem(at: part) } }
                guard let fh = try? FileHandle(forReadingFrom: part) else { throw Failure.segment(block.name) }
                defer { fh.closeFile() }
                for s in run {
                    try withPool {
                        fh.seek(toFileOffset: s.offset - shift)
                        var data = fh.readData(ofLength: s.size)
                        guard data.count == s.size else { throw Failure.segment("\(block.name) short") }
                        if s.compressed == 1 { data = try inflateUnknownSize(data.dropFirst(2)) }
                        if let h = Self.sha256(data), h != s.hash { throw Failure.segment("\(block.name) hash") }
                        for (name, offset) in targets[s.hash] ?? [] {
                            guard let out = try? FileHandle(forWritingTo: staging.appendingPathComponent(name)) else { throw Failure.segment(name) }
                            out.seek(toFileOffset: offset)
                            out.write(data)
                            out.closeFile()
                        }
                    }
                }
                counted += Int64(end - start + 1)
                onProgress?(counted, total)
            }
            finished.insert(block.name)
            try (finished.sorted().joined(separator: "\n") + "\n").write(to: doneList, atomically: true, encoding: .utf8)
        }
    }

    /// Turns the downloaded game (staging/game/...) into the game's web folder, replacing the small downloader game.
    static func install(staging: URL, web: URL) throws -> RenPyPack.Result {
        let fm = FileManager.default
        let game = staging.appendingPathComponent("game", isDirectory: true)
        var sources: [RenPyPack.Source] = []
        if let walker = fm.enumerator(at: game, includingPropertiesForKeys: [.isRegularFileKey]) {
            for case let u as URL in walker where (try? u.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true {
                let path = String(u.standardizedFileURL.path.dropFirst(game.standardizedFileURL.path.count + 1))
                if path.hasPrefix("saves/") || path.contains("__pycache__/") { continue }
                sources.append(.onDisk(u, path: path))
            }
        }
        guard sources.contains(where: { $0.path.hasSuffix(".rpyc") || $0.path.hasSuffix(".rpy") || $0.path.hasSuffix(".rpa") }) else {
            throw Failure.server("the download has no game scripts")
        }
        let fresh = web.deletingLastPathComponent().appendingPathComponent("web-full", isDirectory: true)
        try? fm.removeItem(at: fresh)
        let result = try RenPyPack.convert(sources, to: fresh, moveFiles: true)
        try Data("<!DOCTYPE html><meta charset=\"utf-8\"><body style=\"background:#000\"></body>".utf8).write(to: fresh.appendingPathComponent("index.html"))
        try? fm.removeItem(at: web)
        try fm.moveItem(at: fresh, to: web)
        try? fm.removeItem(at: staging)
        return result
    }

    /// Free space on the device, in bytes.
    static func freeSpace(near url: URL) -> Int64? {
        #if os(iOS)
        return (try? url.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]))?.volumeAvailableCapacityForImportantUsage
        #else
        return ((try? FileManager.default.attributesOfFileSystem(forPath: url.path))?[.systemFreeSize] as? NSNumber)?.int64Value
        #endif
    }

    static func sha256(_ d: Data) -> String? {
        #if canImport(CryptoKit)
        return SHA256.hash(data: d).map { String(format: "%02x", $0) }.joined()
        #else
        return nil
        #endif
    }

    // MARK: one request at a time (this object runs on its own background thread)

    private func fetch(_ url: URL, range: ClosedRange<UInt64>? = nil) throws -> (URL, Int) {
        var lastError: Error = Failure.server(url.lastPathComponent)
        for attempt in 0..<4 {
            if cancelled { throw CancellationError() }
            if attempt > 0 { Thread.sleep(forTimeInterval: Double(attempt * 3)) }
            var req = URLRequest(url: url)
            if let r = range { req.setValue("bytes=\(r.lowerBound)-\(r.upperBound)", forHTTPHeaderField: "Range") }
            file = nil; failure = nil; status = 0
            current = counted
            session.downloadTask(with: req).resume()
            done.wait()
            if cancelled { throw CancellationError() }
            if let f = file, status == 200 || status == 206 { return (f, status) }
            if let f = file { try? FileManager.default.removeItem(at: f) }
            lastError = failure ?? Failure.server("HTTP \(status) for \(url.lastPathComponent)")
            if status == 404 || status == 403 { break }
        }
        throw lastError
    }
    private var current: Int64 = 0

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        let keep = staging.appendingPathComponent(".part-" + UUID().uuidString)
        try? FileManager.default.createDirectory(at: staging, withIntermediateDirectories: true)
        if (try? FileManager.default.moveItem(at: location, to: keep)) != nil { file = keep }
        status = (downloadTask.response as? HTTPURLResponse)?.statusCode ?? 0
    }

    func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didWriteData bytesWritten: Int64, totalBytesWritten: Int64, totalBytesExpectedToWrite: Int64) {
        onProgress?(current + totalBytesWritten, total)
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
        failure = error
        done.signal()
    }
}
