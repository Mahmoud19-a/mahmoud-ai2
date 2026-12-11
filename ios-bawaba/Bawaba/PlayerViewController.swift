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
    private let game: GameMeta
    private var web: WKWebView!
    private let menuButton = UIButton(type: .system)
    private var errors: [String] = []
    private var fadeTimer: Timer?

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
        cfg.setURLSchemeHandler(GameSchemeHandler(root: GameStore.shared.webFolder(game)), forURLScheme: GameSchemeHandler.scheme)
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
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
        dimMenuSoon()
        load()
    }

    private func load() {
        let page = game.startPage.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? "index.html"
        if let u = URL(string: "\(GameSchemeHandler.scheme)://g\(game.id)/\(page)") { web.load(URLRequest(url: u)) }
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
