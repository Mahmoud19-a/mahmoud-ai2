import UIKit
import AVFoundation

enum Theme {
    static let accent = UIColor(red: 0.49, green: 0.36, blue: 1.0, alpha: 1)      // #7D5CFF
    static let card = UIColor(white: 1, alpha: 0.06)
}

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    private var library: LibraryViewController?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        UIView.appearance().semanticContentAttribute = .forceRightToLeft
        let lib = LibraryViewController()
        library = lib
        let nav = UINavigationController(rootViewController: lib)
        nav.navigationBar.prefersLargeTitles = true
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.overrideUserInterfaceStyle = .dark
        window.tintColor = Theme.accent
        window.rootViewController = nav
        window.makeKeyAndVisible()
        self.window = window
        if let url = launchOptions?[.url] as? URL { DispatchQueue.main.async { lib.importFile(url) } }
        return true
    }

    /// "Open in Bawaba" from Files, Safari or another app
    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        library?.importFile(url)
        return true
    }

    func application(_ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask { .allButUpsideDown }
}
