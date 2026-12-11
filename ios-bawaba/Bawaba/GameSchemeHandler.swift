import WebKit

/// Serves a game's files to the web view at bawaba://g<id>/..., like a small local web server.
/// The game's cordova.js is swapped for Bawaba's stand-in (see Web/cordova-shim.js), and
/// /__engine/<name>/... serves a shared engine (see EngineStore).
final class GameSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "bawaba"
    private let root: URL
    private let engines: URL
    private let cordovaShim: Data
    private var stopped = Set<ObjectIdentifier>()
    private let queue = DispatchQueue(label: "bawaba.files", qos: .userInitiated, attributes: .concurrent)

    init(root: URL, engines: URL) {
        self.root = root.standardizedFileURL
        self.engines = engines.standardizedFileURL
        let shim = Bundle.main.url(forResource: "cordova-shim", withExtension: "js", subdirectory: "Web")
        cordovaShim = shim.flatMap { try? Data(contentsOf: $0) } ?? Data()
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path.hasSuffix("/") { path += "index.html" }
        let name = (path as NSString).lastPathComponent
        if name == "cordova.js" { return send(task, url: url, data: cordovaShim, mime: "text/javascript", status: 200, range: nil) }
        if name == "cordova_plugins.js" { return send(task, url: url, data: Data("/* Bawaba: no native plugins */".utf8), mime: "text/javascript", status: 200, range: nil) }
        let rel = String(path.drop(while: { $0 == "/" }))
        let base = rel.hasPrefix("__engine/") ? engines : root
        let file = base.appendingPathComponent(rel.hasPrefix("__engine/") ? String(rel.dropFirst(9)) : rel).standardizedFileURL
        let rangeHeader = task.request.value(forHTTPHeaderField: "Range")
        queue.async { [weak self] in
            guard let self = self else { return }
            guard file.path.hasPrefix(base.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
                DispatchQueue.main.async { self.send(task, url: url, data: Data("Not found".utf8), mime: "text/plain", status: 404, range: nil) }
                return
            }
            var body = data, status = 200, contentRange: String?
            if let r = rangeHeader, let rg = Self.parseRange(r, size: data.count) {
                body = data.subdata(in: rg.0..<(rg.1 + 1)); status = 206; contentRange = "bytes \(rg.0)-\(rg.1)/\(data.count)"
            }
            // game.js.gz / game.wasm.br were unpacked at import: they are sent as what they contain
            var ext = file.pathExtension.lowercased()
            if ext == "gz" || ext == "br" { ext = file.deletingPathExtension().pathExtension }
            DispatchQueue.main.async { self.send(task, url: url, data: body, mime: Self.mime(for: ext), status: status, range: contentRange) }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { stopped.insert(ObjectIdentifier(task)) }

    private func send(_ task: WKURLSchemeTask, url: URL, data: Data, mime: String, status: Int, range: String?) {
        let id = ObjectIdentifier(task)
        if stopped.remove(id) != nil { return }
        var headers = ["Content-Type": mime, "Content-Length": String(data.count), "Access-Control-Allow-Origin": "*", "Accept-Ranges": "bytes", "Cache-Control": "no-cache"]
        if let r = range { headers["Content-Range"] = r }
        let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!
        task.didReceive(response)
        // big files (a game's .pck, an engine's .wasm) go in pieces so the whole file is never copied at once
        let chunk = 4 << 20
        if data.count <= chunk { task.didReceive(data) } else {
            var o = 0
            while o < data.count { let e = min(o + chunk, data.count); task.didReceive(data.subdata(in: o..<e)); o = e }
        }
        task.didFinish()
    }

    static func parseRange(_ header: String, size: Int) -> (Int, Int)? {
        guard size > 0, header.hasPrefix("bytes=") else { return nil }
        let spec = header.dropFirst(6).split(separator: ",").first.map(String.init) ?? ""
        let parts = spec.split(separator: "-", omittingEmptySubsequences: false).map { String($0).trimmingCharacters(in: .whitespaces) }
        guard parts.count == 2 else { return nil }
        if parts[0].isEmpty, let n = Int(parts[1]), n > 0 { return (max(0, size - n), size - 1) }
        guard let a = Int(parts[0]), a < size else { return nil }
        let b = Int(parts[1]).map { min($0, size - 1) } ?? size - 1
        return a <= b ? (a, b) : nil
    }

    static func mime(for ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "map": return "application/json"
        case "xml": return "application/xml"
        case "txt", "atlas", "fnt", "csv": return "text/plain; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "gif": return "image/gif"
        case "webp": return "image/webp"
        case "svg": return "image/svg+xml"
        case "ico": return "image/x-icon"
        case "mp3": return "audio/mpeg"
        case "ogg", "oga": return "audio/ogg"
        case "wav": return "audio/wav"
        case "m4a", "aac": return "audio/mp4"
        case "mp4", "m4v": return "video/mp4"
        case "webm": return "video/webm"
        case "woff": return "font/woff"
        case "woff2": return "font/woff2"
        case "ttf": return "font/ttf"
        case "otf": return "font/otf"
        case "wasm": return "application/wasm"
        case "data", "pck", "mem", "symbols": return "application/octet-stream"
        default: return "application/octet-stream"
        }
    }
}
