import UIKit
import WebKit

/// Browses itch.io inside Bawaba. Files downloaded here (APK, XAPK, ZIP) go straight into the library,
/// and a web game that plays on its page can be kept in the library with one tap.
final class ItchBrowserViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler {
    static let webGames = URL(string: "https://itch.io/games/platform-web")!
    static let androidGames = URL(string: "https://itch.io/games/platform-android")!
    static let godotAndroid = URL(string: "https://itch.io/games/platform-android/made-with-godot")!
    static let home = URL(string: "https://itch.io/")!

    weak var library: LibraryViewController?
    private let startURL: URL
    private var web: WKWebView!
    private let bar = UIProgressView(progressViewStyle: .bar)
    private var backItem: UIBarButtonItem!
    private var forwardItem: UIBarButtonItem!
    private var addItem: UIBarButtonItem!
    private var observations: [NSKeyValueObservation] = []

    // what the itch-detect.js script last saw
    private var pageTitle: String?
    private var pageImage: URL?
    private var pageURL: URL?
    private var webGame: (src: URL, w: Int, h: Int)?
    /// game names by "author.itch.io/game", so a download started from a download page keeps the game's name
    private var titles: [String: (String, URL?)] = [:]

    private struct Pending { let file: URL; let name: String?; let image: URL? }
    private var pending: [WKDownload: Pending] = [:]
    private var hud: UIAlertController?
    private var hudProgress: NSKeyValueObservation?

    init(start: URL = ItchBrowserViewController.webGames) {
        startURL = start
        super.init(nibName: nil, bundle: nil)
        hidesBottomBarWhenPushed = false
    }
    required init?(coder: NSCoder) { fatalError() }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "itch.io"
        navigationItem.largeTitleDisplayMode = .never
        view.backgroundColor = .black

        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default()            // stays signed in to itch.io
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = true
        if #available(iOS 15.4, *) { cfg.preferences.isElementFullscreenEnabled = true }
        cfg.userContentController.add(WeakScriptHandler(self), name: "itch")
        if let u = Bundle.main.url(forResource: "itch-detect", withExtension: "js", subdirectory: "Web"), let js = try? String(contentsOf: u, encoding: .utf8) {
            cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        web = WKWebView(frame: view.bounds, configuration: cfg)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.semanticContentAttribute = .forceLeftToRight
        web.allowsBackForwardNavigationGestures = true
        web.navigationDelegate = self
        web.uiDelegate = self
        if #available(iOS 16.4, *) { web.isInspectable = true }
        view.addSubview(web)

        bar.translatesAutoresizingMaskIntoConstraints = false
        bar.progressTintColor = Theme.accent
        view.addSubview(bar)
        NSLayoutConstraint.activate([
            bar.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            bar.leadingAnchor.constraint(equalTo: view.leadingAnchor), bar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            bar.heightAnchor.constraint(equalToConstant: 2),
        ])

        backItem = UIBarButtonItem(image: UIImage(systemName: "chevron.backward"), style: .plain, target: web, action: #selector(WKWebView.goBack))
        forwardItem = UIBarButtonItem(image: UIImage(systemName: "chevron.forward"), style: .plain, target: web, action: #selector(WKWebView.goForward))
        let reload = UIBarButtonItem(image: UIImage(systemName: "arrow.clockwise"), style: .plain, target: web, action: #selector(WKWebView.reload))
        addItem = UIBarButtonItem(title: "ضيف للمكتبة", image: UIImage(systemName: "plus.app.fill"), primaryAction: UIAction { [weak self] _ in self?.addWebGame() })
        addItem.isEnabled = false
        let flex = UIBarButtonItem(barButtonSystemItem: .flexibleSpace, target: nil, action: nil)
        toolbarItems = [backItem, flex, forwardItem, flex, reload, flex, addItem]

        let go: (String, String, URL) -> UIAction = { [weak self] title, icon, url in
            UIAction(title: title, image: UIImage(systemName: icon)) { _ in self?.web.load(URLRequest(url: url)) }
        }
        let menu = UIMenu(children: [
            go("ألعاب ويب (بتشتغل كلها)", "globe", Self.webGames),
            go("ألعاب أندرويد", "apps.iphone", Self.androidGames),
            go("ألعاب Godot للأندرويد", "gamecontroller", Self.godotAndroid),
            go("الصفحة الرئيسية", "house", Self.home),
            UIAction(title: "افتح بـ Safari", image: UIImage(systemName: "safari")) { [weak self] _ in
                if let u = self?.web.url { UIApplication.shared.open(u) }
            },
        ])
        navigationItem.rightBarButtonItem = UIBarButtonItem(image: UIImage(systemName: "list.bullet"), menu: menu)

        observations = [
            web.observe(\.estimatedProgress) { [weak self] w, _ in
                self?.bar.setProgress(Float(w.estimatedProgress), animated: true)
                self?.bar.isHidden = w.estimatedProgress >= 1
            },
            web.observe(\.canGoBack) { [weak self] w, _ in self?.backItem.isEnabled = w.canGoBack },
            web.observe(\.canGoForward) { [weak self] w, _ in self?.forwardItem.isEnabled = w.canGoForward },
        ]
        backItem.isEnabled = false
        forwardItem.isEnabled = false
        web.load(URLRequest(url: startURL))
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        navigationController?.setNavigationBarHidden(false, animated: animated)
        navigationController?.setToolbarHidden(false, animated: animated)
    }
    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        navigationController?.setToolbarHidden(true, animated: animated)
    }

    func open(_ url: URL) { if isViewLoaded { web.load(URLRequest(url: url)) } }

    // MARK: page info from itch-detect.js

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let body = m.body as? [String: Any] else { return }
        pageURL = (body["url"] as? String).flatMap(URL.init(string:))
        pageTitle = (body["title"] as? String).flatMap { $0.isEmpty ? nil : $0 }
        pageImage = (body["image"] as? String).flatMap(URL.init(string:))
        if let key = gameKey(pageURL), let t = pageTitle, titles[key] == nil || webGameIn(body) { titles[key] = (t, pageImage) }
        if let g = body["game"] as? [String: Any], let s = g["src"] as? String, let src = URL(string: s), ["http", "https"].contains(src.scheme ?? "") {
            webGame = (src, (g["w"] as? Int) ?? 0, (g["h"] as? Int) ?? 0)
        } else {
            webGame = nil
        }
        addItem.isEnabled = webGame != nil
    }

    private func webGameIn(_ body: [String: Any]) -> Bool { body["game"] is [String: Any] }

    private func gameKey(_ url: URL?) -> String? {
        guard let u = url, let host = u.host?.lowercased(), host.hasSuffix(".itch.io"), host != "www.itch.io" else { return nil }
        guard let first = u.pathComponents.dropFirst().first else { return nil }
        return host + "/" + first
    }

    /// Keeps the web game of this page in the library; it plays from itch.io, so it needs the internet.
    private func addWebGame() {
        guard let g = webGame else { return }
        let key = gameKey(pageURL)
        let name = key.flatMap { titles[$0]?.0 } ?? pageTitle ?? "لعبة ويب"
        let image = key.flatMap { titles[$0]?.1 } ?? pageImage
        let orientation = g.w > 0 && g.h > 0 ? (g.w > g.h ? "landscape" : (g.h > g.w ? "portrait" : "any")) : "any"
        let meta = GameStore.shared.addOnline(name: name, url: g.src, source: pageURL, orientation: orientation)
        library?.refresh()
        if let img = image { GameStore.shared.fetchIcon(for: meta, from: img) { [weak self] in self?.library?.refresh() } }
        let a = UIAlertController(title: "انضافت للمكتبة ✓", message: "«\(name)» صارت ببوابة. بتنلعب من itch.io، يعني بدها نت.", preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "تمام", style: .cancel))
        a.addAction(UIAlertAction(title: "العب هلّق", style: .default) { [weak self] _ in self?.present(PlayerViewController(game: meta), animated: true) })
        present(a, animated: true)
    }

    // MARK: navigation and downloads

    private static let gameFiles: Set<String> = ["apk", "xapk", "apks", "apkm"]

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let scheme = url.scheme?.lowercased() else { return decisionHandler(.cancel) }
        if action.shouldPerformDownload || Self.gameFiles.contains(url.pathExtension.lowercased()) { return decisionHandler(.download) }
        if ["http", "https", "about", "blob", "data", "javascript"].contains(scheme) { return decisionHandler(.allow) }
        // mailto:, itms-apps:, intent: and the like leave the browser
        UIApplication.shared.open(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let r = response.response
        let disposition = (r as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition")?.lowercased() ?? ""
        let ext = (r.suggestedFilename.map { ($0 as NSString).pathExtension } ?? r.url?.pathExtension ?? "").lowercased()
        let mime = r.mimeType?.lowercased() ?? ""
        if disposition.contains("attachment") || !response.canShowMIMEType || Self.gameFiles.contains(ext) || ext == "zip"
            || mime.contains("android.package-archive") || mime.contains("zip") || (response.isForMainFrame && mime == "application/octet-stream") {
            return decisionHandler(.download)
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("itch-" + UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let fileName = suggestedFilename.isEmpty ? "game.zip" : suggestedFilename.replacingOccurrences(of: "/", with: "_")
        let key = gameKey(web.url) ?? gameKey(pageURL)
        let known = key.flatMap { titles[$0] }
        pending[download] = Pending(file: dir.appendingPathComponent(fileName), name: known?.0 ?? pageTitle, image: known?.1 ?? pageImage)
        showHUD(for: download, file: fileName)
        completionHandler(dir.appendingPathComponent(fileName))
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let p = pending.removeValue(forKey: download) else { return }
        hideHUD { [weak self] in self?.route(p) }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        let p = pending.removeValue(forKey: download)
        if let f = p?.file { try? FileManager.default.removeItem(at: f.deletingLastPathComponent()) }
        hideHUD { [weak self] in
            let a = UIAlertController(title: "ما كمل التحميل", message: error.localizedDescription, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "تمام", style: .default))
            self?.present(a, animated: true)
        }
    }

    /// A finished download: game files go into the library, anything else gets an explanation.
    private func route(_ p: Pending) {
        let ext = p.file.pathExtension.lowercased()
        let desktop: [String: String] = ["exe": "ويندوز", "msi": "ويندوز", "dmg": "ماك", "pkg": "ماك", "app": "ماك", "x86_64": "لينكس", "deb": "لينكس", "appimage": "لينكس", "sh": "لينكس"]
        if let os = desktop[ext] {
            try? FileManager.default.removeItem(at: p.file.deletingLastPathComponent())
            return explain("هاد ملف للكمبيوتر (\(os))، مش لعبة أندرويد ولا لعبة ويب.\n\nدوّر بصفحة اللعبة على ملف APK أو على نسخة بتنلعب بالمتصفح.")
        }
        if ["rar", "7z", "tar", "gz"].contains(ext) {
            try? FileManager.default.removeItem(at: p.file.deletingLastPathComponent())
            return explain("هاد ملف مضغوط بصيغة \(ext.uppercased())، وبوابة بتفتح بس APK وZIP.")
        }
        library?.importFile(p.file, deleteAfter: true, name: p.name, iconURL: p.image, from: self)
    }

    private func explain(_ text: String) {
        let a = UIAlertController(title: "ما بيفتح هون", message: text, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "تمام", style: .default))
        present(a, animated: true)
    }

    private func showHUD(for download: WKDownload, file: String) {
        let a = UIAlertController(title: "عم نزّل…", message: file + "\n0%", preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "إلغاء", style: .cancel) { [weak self] _ in
            download.cancel { _ in }
            self?.hud = nil
        })
        hud = a
        hudProgress = download.progress.observe(\.fractionCompleted) { [weak a] p, _ in
            let pct = Int(p.fractionCompleted * 100)
            let mb = Double(p.completedUnitCount) / 1_048_576
            DispatchQueue.main.async { a?.message = p.totalUnitCount > 0 ? "\(file)\n\(pct)%" : String(format: "%@\n%.1f MB", file, mb) }
        }
        (presentedViewController ?? self).present(a, animated: true)
    }

    private func hideHUD(_ then: @escaping () -> Void) {
        hudProgress = nil
        guard let h = hud else { return then() }
        hud = nil
        if h.presentingViewController != nil { h.dismiss(animated: true, completion: then) } else { then() }
    }

    // windows opened by the page (download buttons, sign-in) load here
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.targetFrame == nil { webView.load(action.request) }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "تمام", style: .default) { _ in completionHandler() })
        present(a, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "لا", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "آه", style: .default) { _ in completionHandler(true) })
        present(a, animated: true)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        // a navigation turned into a download, or one the user stopped
        if e.code == NSURLErrorCancelled || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        explainLoad(e)
    }

    private func explainLoad(_ e: NSError) {
        let a = UIAlertController(title: "ما فتحت الصفحة", message: e.localizedDescription, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "تمام", style: .default))
        present(a, animated: true)
    }

    deinit { observations.removeAll() }
}

/// Lets the content controller hold the browser without keeping it alive.
final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}
