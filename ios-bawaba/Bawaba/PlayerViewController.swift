import UIKit
import WebKit

/// Avoids a retain cycle between the web view's content controller and the player.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}

/// Plays one game full screen.
final class PlayerViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private var game: GameMeta
    private var downloader: RenPyDownloader?
    private var web: WKWebView!
    private let menuButton = UIButton(type: .system)
    private var errors: [String] = []
    private var fadeTimer: Timer?
    private let overlay = UIStackView()
    private let overlayLabel = UILabel()
    private let overlayBar = UIProgressView(progressViewStyle: .bar)
    private var onlineHost: String? { game.url.flatMap { URL(string: $0)?.host?.lowercased() } }

    init(game: GameMeta) {
        self.game = game
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .fullScreen
    }
    required init?(coder: NSCoder) { fatalError() }

    override func loadView() {
        view = UIView()
        view.backgroundColor = .black
        view.semanticContentAttribute = .forceLeftToRight
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(GameSchemeHandler(root: GameStore.shared.webFolder(game), engines: EngineStore.shared.root), forURLScheme: GameSchemeHandler.scheme)
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
        if #available(iOS 15.4, *) { cfg.preferences.isElementFullscreenEnabled = true }
        cfg.userContentController.add(WeakHandler(self), name: "bawaba")
        if let u = Bundle.main.url(forResource: "bawaba-shim", withExtension: "js", subdirectory: "Web"), let js = try? String(contentsOf: u, encoding: .utf8) {
            cfg.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        web = WKWebView(frame: view.bounds, configuration: cfg)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.backgroundColor = .black
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        web.uiDelegate = self
        if #available(iOS 16.4, *) { web.isInspectable = true }
        view.addSubview(web)

        // small round button: close, restart, problems
        menuButton.translatesAutoresizingMaskIntoConstraints = false
        menuButton.setImage(UIImage(systemName: "ellipsis", withConfiguration: UIImage.SymbolConfiguration(pointSize: 15, weight: .bold)), for: .normal)
        menuButton.tintColor = .white
        menuButton.backgroundColor = UIColor(white: 0, alpha: 0.45)
        menuButton.layer.cornerRadius = 18
        menuButton.showsMenuAsPrimaryAction = true
        menuButton.menu = makeMenu()
        view.addSubview(menuButton)
        NSLayoutConstraint.activate([
            menuButton.widthAnchor.constraint(equalToConstant: 36), menuButton.heightAnchor.constraint(equalToConstant: 36),
            menuButton.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 10),
            menuButton.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 8),
        ])
        buildOverlay()
        dimMenuSoon()
        load()
    }

    private func load() {
        if let online = game.url, let u = URL(string: online) { web.load(URLRequest(url: u)); return }
        if game.contentURL == nil, game.contentReady != true, game.downloadChecked != true, game.runtime?.hasPrefix("renpy-") == true {
            // a game added with an older Bawaba: look once whether it is a downloader game
            game.downloadChecked = true
            game.contentURL = RenPyPack.findDownloadURL(gameZip: GameStore.shared.webFolder(game).appendingPathComponent("game.zip"))
            GameStore.shared.save(game)
        }
        if let address = game.contentURL, game.contentReady != true { return offerGameDownload(address) }
        if let engine = GameStore.shared.needsEngine(game) { return downloadEngine(engine) }
        if let rt = game.runtime, rt.hasPrefix("renpy-") {
            // Ren'Py games start from the engine's own page (bawaba.html), which loads the game's game.zip
            let page = EngineStore.shared.folder(rt).appendingPathComponent("bawaba.html")
            if let d = try? Data(contentsOf: page) { try? d.write(to: GameStore.shared.webFolder(game).appendingPathComponent("index.html"), options: .atomic) }
        }
        let page = game.startPage.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? "index.html"
        if let u = URL(string: "\(GameSchemeHandler.scheme)://g\(game.id)/\(page)") { web.load(URLRequest(url: u)) }
    }

    // MARK: engine download (once per engine version)

    private func buildOverlay() {
        overlayLabel.textColor = .white
        overlayLabel.font = .systemFont(ofSize: 16, weight: .medium)
        overlayLabel.numberOfLines = 0
        overlayLabel.textAlignment = .center
        overlayBar.trackTintColor = UIColor(white: 1, alpha: 0.15)
        overlayBar.progressTintColor = Theme.accent
        overlay.axis = .vertical
        overlay.spacing = 16
        overlay.alignment = .fill
        overlay.isHidden = true
        overlay.translatesAutoresizingMaskIntoConstraints = false
        [overlayLabel, overlayBar].forEach { overlay.addArrangedSubview($0) }
        view.insertSubview(overlay, belowSubview: menuButton)
        NSLayoutConstraint.activate([
            overlay.centerXAnchor.constraint(equalTo: view.centerXAnchor), overlay.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            overlay.widthAnchor.constraint(equalToConstant: 270), overlayBar.heightAnchor.constraint(equalToConstant: 6),
        ])
    }

    private func downloadEngine(_ name: String) {
        let pretty = name.replacingOccurrences(of: "godot-", with: "Godot ").replacingOccurrences(of: "renpy-", with: "Ren'Py ")
        overlay.isHidden = false
        overlayBar.isHidden = false
        overlayBar.progress = 0
        overlayLabel.text = EngineStore.shared.bundledZip(name) != nil
            ? "عم جهّز محرّك \(pretty)…\nمرة وحدة بس، وما بدها نت."
            : "عم نزّل محرّك \(pretty)…\nمرة وحدة بس، وبعدين بتشتغل اللعبة بدون نت."
        EngineStore.shared.install(name, progress: { [weak self] f in
            self?.overlayBar.setProgress(Float(f), animated: true)
        }, done: { [weak self] error in
            guard let self = self else { return }
            if let error = error {
                self.overlayBar.isHidden = true
                self.overlayLabel.text = "ما قدرت نزّل محرّك \(pretty).\nتأكد من النت وجرّب كمان مرة.\n\n(\(error.localizedDescription))"
                let again = UIAlertController(title: "ما نزل المحرّك", message: "بدها نت أول مرة بس.", preferredStyle: .alert)
                again.addAction(UIAlertAction(title: "سكّر", style: .cancel) { _ in self.dismiss(animated: true) })
                again.addAction(UIAlertAction(title: "جرّب كمان مرة", style: .default) { _ in self.downloadEngine(name) })
                self.present(again, animated: true)
            } else {
                self.overlay.isHidden = true
                self.load()
            }
        })
    }

    private func makeMenu() -> UIMenu {
        let close = UIAction(title: "سكّر اللعبة", image: UIImage(systemName: "xmark")) { [weak self] _ in self?.dismiss(animated: true) }
        let reload = UIAction(title: "ابدأ من جديد", image: UIImage(systemName: "arrow.clockwise")) { [weak self] _ in self?.errors.removeAll(); self?.load() }
        let problems = UIAction(title: "مشاكل اللعبة", image: UIImage(systemName: "exclamationmark.triangle")) { [weak self] _ in self?.showErrors() }
        return UIMenu(title: game.name, children: [close, reload, problems])
    }

    private func dimMenuSoon() {
        menuButton.alpha = 0.9
        fadeTimer?.invalidate()
        fadeTimer = Timer.scheduledTimer(withTimeInterval: 3, repeats: false) { [weak self] _ in UIView.animate(withDuration: 0.4) { self?.menuButton.alpha = 0.35 } }
    }

    private func showErrors() {
        let text = errors.isEmpty ? "ما في أخطاء لهلّق." : errors.suffix(8).joined(separator: "\n\n")
        let a = UIAlertController(title: "مشاكل اللعبة", message: text, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "تمام", style: .default))
        present(a, animated: true)
    }

    // orientation from the APK's manifest
    private var mask: UIInterfaceOrientationMask {
        switch game.orientation { case "landscape": return .landscape; case "portrait": return .portrait; default: return .allButUpsideDown }
    }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { mask }
    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { game.orientation == "landscape" ? .landscapeRight : .portrait }
    override var shouldAutorotate: Bool { true }
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        UIApplication.shared.isIdleTimerDisabled = true
        if #available(iOS 16.0, *) {
            setNeedsUpdateOfSupportedInterfaceOrientations()
            view.window?.windowScene?.requestGeometryUpdate(UIWindowScene.GeometryPreferences.iOS(interfaceOrientations: mask)) { _ in }
        }
    }
    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        UIApplication.shared.isIdleTimerDisabled = false
        downloader?.cancel()
        downloader = nil
    }

    // MARK: Ren'Py downloader games: the full game comes from the developer's server (see RenPyDownloader)

    private static func gb(_ bytes: Int64) -> String { String(format: "%.1f", Double(bytes) / 1_073_741_824) }

    private func showProgress(_ text: String, _ fraction: Float?) {
        overlay.isHidden = false
        overlayLabel.text = text
        overlayBar.isHidden = fraction == nil
        if let f = fraction { overlayBar.setProgress(f, animated: true) }
    }

    /// Games whose downloaded files are being put in place (this goes on if the player is closed meanwhile).
    private static var installing = Set<String>()

    private func offerGameDownload(_ address: String) {
        guard let url = URL(string: address) else { return }
        if Self.installing.contains(game.id) {
            showProgress("عم جهّز اللعبة…\nدقيقة أو دقيقتين.", nil)
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
                guard let self = self, self.view.window != nil else { return }
                if let saved = GameStore.shared.games.first(where: { $0.id == self.game.id }) { self.game = saved }
                if self.game.contentReady == true { self.overlay.isHidden = true }
                self.load()
            }
            return
        }
        let d = RenPyDownloader(updatesURL: url, staging: GameStore.shared.folder(game).appendingPathComponent("download", isDirectory: true))
        downloader = d
        showProgress("عم شوف قديش حجم اللعبة…", nil)
        DispatchQueue.global(qos: .userInitiated).async {
            let result = Result { try d.plan() }
            DispatchQueue.main.async { [weak self] in
                guard let self = self, !d.cancelled else { return }
                switch result {
                case .success(let plan): self.confirmGameDownload(plan, d)
                case .failure(let e): self.gameDownloadFailed(e, address)
                }
            }
        }
    }

    private func confirmGameDownload(_ plan: RenPyDownloader.Plan, _ d: RenPyDownloader) {
        // archives are unpacked after the download, so the biggest one needs room twice for a moment
        let biggestArchive = plan.files.filter { $0.name.lowercased().hasSuffix(".rpa") }
            .map { $0.segments.reduce(Int64(0)) { $0 + Int64($1.size) } }.max() ?? 0
        let needed = plan.gameBytes + max(biggestArchive, plan.gameBytes / 5) + 300_000_000
        let free = RenPyDownloader.freeSpace(near: GameStore.shared.root) ?? .max
        var msg = "هاي اللعبة بتنزّل باقي ملفاتها من موقع صاحبها، وبتنحفظ على جوالك.\n\n"
            + "حجم التنزيل: \(Self.gb(plan.downloadBytes)) جيجا\nبتاخد من مساحة جوالك: حوالي \(Self.gb(plan.gameBytes)) جيجا\n\n"
            + "الأفضل تكون على واي فاي، وخلّي بوابة مفتوحة لحتى يخلص. إذا انقطع، بيكمّل من محل ما وقف."
        if free < needed { msg += "\n\n⚠️ المساحة الفاضية عندك \(Self.gb(free)) جيجا، وبدها حوالي \(Self.gb(needed)). فضّي مساحة أول." }
        // used by the simulator test (launch argument -bawabaAutoConfirm YES)
        if UserDefaults.standard.bool(forKey: "bawabaAutoConfirm") { return runGameDownload(plan, d) }
        let a = UIAlertController(title: "نزّل اللعبة كاملة؟", message: msg, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "مش هلّق", style: .cancel) { [weak self] _ in self?.dismiss(animated: true) })
        a.addAction(UIAlertAction(title: "نزّل", style: .default) { [weak self] _ in self?.runGameDownload(plan, d) })
        present(a, animated: true)
    }

    private func runGameDownload(_ plan: RenPyDownloader.Plan, _ d: RenPyDownloader) {
        showProgress("عم نزّل ملفات اللعبة…", 0)
        var lastUpdate = Date.distantPast
        d.onProgress = { [weak self] got, total in
            guard Date().timeIntervalSince(lastUpdate) > 0.3 || got >= total else { return }
            lastUpdate = Date()
            DispatchQueue.main.async {
                let shown = min(got, total)
                self?.showProgress("عم نزّل ملفات اللعبة…\n\(Self.gb(shown)) من \(Self.gb(total)) جيجا", total > 0 ? Float(Double(shown) / Double(total)) : 0)
            }
        }
        let web = GameStore.shared.webFolder(game), meta = game
        // a little extra time if the phone is locked or the user switches app mid-download
        var bg = UIBackgroundTaskIdentifier.invalid
        bg = UIApplication.shared.beginBackgroundTask(withName: "game-download") { UIApplication.shared.endBackgroundTask(bg); bg = .invalid }
        DispatchQueue.global(qos: .userInitiated).async {
            defer { DispatchQueue.main.async { if bg != .invalid { UIApplication.shared.endBackgroundTask(bg); bg = .invalid } } }
            var result: Result<RenPyPack.Result, Error> = Result { try d.run(plan) }.map { _ in RenPyPack.Result() }
            if case .success = result {
                DispatchQueue.main.sync { _ = Self.installing.insert(meta.id) }
                DispatchQueue.main.async { [weak self] in self?.showProgress("عم جهّز اللعبة…\nدقيقة أو دقيقتين.", nil) }
                result = Result { try RenPyDownloader.install(staging: d.staging, web: web) }
            }
            DispatchQueue.main.async { [weak self] in
                Self.installing.remove(meta.id)
                if case .success = result {
                    // saved even if the player was closed meanwhile: the full game is in place now
                    var ready = self?.game ?? meta
                    ready.contentReady = true
                    GameStore.shared.save(ready)
                    self?.game = ready
                }
                guard let self = self, !d.cancelled else { return }
                switch result {
                case .success:
                    self.overlay.isHidden = true
                    self.downloader = nil
                    self.load()
                case .failure(let e): self.gameDownloadFailed(e, self.game.contentURL ?? "")
                }
            }
        }
    }

    private func gameDownloadFailed(_ error: Error, _ address: String) {
        overlayBar.isHidden = true
        var text = error.localizedDescription
        if case RenPyDownloader.Failure.noSpace = error { text = "ما في مساحة كفاية على الجوال." }
        overlayLabel.text = "ما كمل تنزيل اللعبة."
        let a = UIAlertController(title: "ما كمل التنزيل", message: "تأكد من النت ومن المساحة، وجرّب كمان مرة. بيكمّل من محل ما وقف.\n\n(\(text))", preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "سكّر", style: .cancel) { [weak self] _ in self?.dismiss(animated: true) })
        a.addAction(UIAlertAction(title: "جرّب كمان مرة", style: .default) { [weak self] _ in self?.offerGameDownload(address) })
        present(a, animated: true)
    }

    // messages from the injected script
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let body = m.body as? [String: Any], let type = body["type"] as? String else { return }
        if type == "exit" { dismiss(animated: true) }
        if type == "error" {
            let msg = (body["message"] as? String) ?? "?"
            let src = ((body["source"] as? String) ?? "").components(separatedBy: "/").last ?? ""
            let line = (body["line"] as? Int) ?? 0
            errors.append(src.isEmpty ? msg : "\(msg)\n(\(src):\(line))")
            if errors.count > 40 { errors.removeFirst() }
        }
    }

    // links that leave the game open in Safari
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let scheme = url.scheme?.lowercased() else { return decisionHandler(.cancel) }
        if [GameSchemeHandler.scheme, "about", "blob", "data", "javascript"].contains(scheme) { return decisionHandler(.allow) }
        // an online game moves freely inside its own site and in its frames
        if let host = onlineHost, ["http", "https"].contains(scheme) {
            let h = url.host?.lowercased() ?? ""
            if !(action.targetFrame?.isMainFrame ?? true) || h == host || h.hasSuffix(".itch.zone") || h.hasSuffix("itch.io") { return decisionHandler(.allow) }
        }
        if action.targetFrame?.isMainFrame ?? true, ["http", "https", "mailto", "tel", "market", "itms-apps"].contains(scheme) {
            var target = url
            if scheme == "market", let q = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "id" })?.value,
               let play = URL(string: "https://play.google.com/store/apps/details?id=\(q)") { target = play }
            UIApplication.shared.open(target)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = action.request.url, ["http", "https"].contains(u.scheme?.lowercased() ?? "") { UIApplication.shared.open(u) }
        return nil
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        errors.append("Load: \(error.localizedDescription)")
    }

    // alert / confirm / prompt from the game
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
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "إلغاء", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "تمام", style: .default) { [weak a] _ in completionHandler(a?.textFields?.first?.text) })
        present(a, animated: true)
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) { super.touchesBegan(touches, with: event); dimMenuSoon() }
    deinit { fadeTimer?.invalidate() }
}
