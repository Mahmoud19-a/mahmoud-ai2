import UIKit
import PhotosUI
import UniformTypeIdentifiers

/// One game on the home screen: its icon and its name under it, like an app on a phone's home screen.
private final class GameCell: UICollectionViewCell {
    let icon = UIImageView()
    let name = UILabel()
    override init(frame: CGRect) {
        super.init(frame: frame)
        icon.contentMode = .scaleAspectFill
        icon.clipsToBounds = true
        icon.layer.cornerRadius = 16
        icon.layer.cornerCurve = .continuous
        icon.backgroundColor = UIColor(white: 1, alpha: 0.16)
        name.font = .systemFont(ofSize: 12, weight: .medium)
        name.textColor = .white
        name.textAlignment = .center
        name.numberOfLines = 2
        name.layer.shadowColor = UIColor.black.cgColor
        name.layer.shadowOpacity = 0.7
        name.layer.shadowRadius = 2
        name.layer.shadowOffset = CGSize(width: 0, height: 1)
        [icon, name].forEach { $0.translatesAutoresizingMaskIntoConstraints = false; contentView.addSubview($0) }
        NSLayoutConstraint.activate([
            icon.topAnchor.constraint(equalTo: contentView.topAnchor, constant: 4),
            icon.centerXAnchor.constraint(equalTo: contentView.centerXAnchor),
            icon.widthAnchor.constraint(equalToConstant: 60), icon.heightAnchor.constraint(equalToConstant: 60),
            name.topAnchor.constraint(equalTo: icon.bottomAnchor, constant: 6),
            name.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: 2),
            name.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -2),
        ])
    }
    required init?(coder: NSCoder) { fatalError() }
    override var isHighlighted: Bool {
        didSet { UIView.animate(withDuration: 0.15) { self.icon.transform = self.isHighlighted ? CGAffineTransform(scaleX: 0.9, y: 0.9) : .identity } }
    }
}

/// The clock and date at the top of the home screen.
private final class ClockHeader: UICollectionReusableView {
    private let time = UILabel(), date = UILabel()
    private var timer: Timer?
    private let timeFormat: DateFormatter = { let f = DateFormatter(); f.locale = Locale(identifier: "ar"); f.setLocalizedDateFormatFromTemplate("jmm"); return f }()
    private let dateFormat: DateFormatter = { let f = DateFormatter(); f.locale = Locale(identifier: "ar"); f.setLocalizedDateFormatFromTemplate("EEEEdMMMM"); return f }()

    override init(frame: CGRect) {
        super.init(frame: frame)
        time.font = .systemFont(ofSize: 66, weight: .thin)
        date.font = .systemFont(ofSize: 17, weight: .medium)
        for l in [time, date] {
            l.textColor = .white
            l.textAlignment = .center
            l.layer.shadowColor = UIColor.black.cgColor
            l.layer.shadowOpacity = 0.45
            l.layer.shadowRadius = 4
            l.layer.shadowOffset = .zero
        }
        let stack = UIStackView(arrangedSubviews: [time, date])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 0
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([stack.centerXAnchor.constraint(equalTo: centerXAnchor), stack.centerYAnchor.constraint(equalTo: centerYAnchor, constant: -4)])
        tick()
    }
    required init?(coder: NSCoder) { fatalError() }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        timer?.invalidate()
        guard window != nil else { return }
        tick()
        timer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in self?.tick() }
    }
    private func tick() {
        let now = Date()
        time.text = timeFormat.string(from: now)
        date.text = dateFormat.string(from: now)
    }
}

/// The home screen: a wallpaper, a clock, the games as app icons, and a dock with add, itch.io, wallpaper and help.
final class LibraryViewController: UIViewController, UICollectionViewDataSource, UICollectionViewDelegateFlowLayout,
                                   UIDocumentPickerDelegate, PHPickerViewControllerDelegate {
    private let store = GameStore.shared
    private let wallpaper = UIImageView()
    private let layout = UICollectionViewFlowLayout()
    private lazy var collectionView = UICollectionView(frame: .zero, collectionViewLayout: layout)
    private let dock = UIVisualEffectView(effect: UIBlurEffect(style: .systemUltraThinMaterialDark))
    private let empty = UIStackView()
    private var busy: UIAlertController?
    private var demoURL: URL? { Bundle.main.url(forResource: "StarCatch", withExtension: "apk", subdirectory: "Demo") }
    private var godotDemoURL: URL? { Bundle.main.url(forResource: "GodotDemo", withExtension: "apk", subdirectory: "Demo") }
    private var wallpaperFile: URL { store.root.deletingLastPathComponent().appendingPathComponent("wallpaper.jpg") }
    private static let dockHeight: CGFloat = 88

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "بوابة"
        view.backgroundColor = .black

        wallpaper.contentMode = .scaleAspectFill
        wallpaper.clipsToBounds = true
        let shade = UIView()
        shade.backgroundColor = UIColor(white: 0, alpha: 0.15)
        layout.minimumLineSpacing = 14
        layout.minimumInteritemSpacing = 0
        layout.sectionInset = UIEdgeInsets(top: 6, left: 10, bottom: 20, right: 10)
        collectionView.backgroundColor = .clear
        collectionView.alwaysBounceVertical = true
        collectionView.showsVerticalScrollIndicator = false
        collectionView.register(GameCell.self, forCellWithReuseIdentifier: "g")
        collectionView.register(ClockHeader.self, forSupplementaryViewOfKind: UICollectionView.elementKindSectionHeader, withReuseIdentifier: "clock")
        collectionView.dataSource = self
        collectionView.delegate = self
        collectionView.contentInset.bottom = Self.dockHeight + 16
        [wallpaper, shade, collectionView].forEach { $0.translatesAutoresizingMaskIntoConstraints = false; view.addSubview($0) }
        NSLayoutConstraint.activate([
            wallpaper.topAnchor.constraint(equalTo: view.topAnchor), wallpaper.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            wallpaper.leadingAnchor.constraint(equalTo: view.leadingAnchor), wallpaper.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            shade.topAnchor.constraint(equalTo: view.topAnchor), shade.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            shade.leadingAnchor.constraint(equalTo: view.leadingAnchor), shade.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            collectionView.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            collectionView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            collectionView.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            collectionView.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
        ])
        buildDock()
        buildEmptyState()
        loadWallpaper()
        refresh()
        NotificationCenter.default.addObserver(self, selector: #selector(scanInbox), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        navigationController?.setNavigationBarHidden(true, animated: animated)
        navigationController?.setToolbarHidden(true, animated: animated)
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        // 4 icons a row on a phone held upright, more when there is room
        let width = collectionView.bounds.width - layout.sectionInset.left - layout.sectionInset.right
        guard width > 0 else { return }
        let columns = max(4, Int(width / 92))
        let size = CGSize(width: floor(width / CGFloat(columns)), height: 96)
        if layout.itemSize != size { layout.itemSize = size; layout.invalidateLayout() }
        let header = CGSize(width: collectionView.bounds.width, height: view.bounds.height > view.bounds.width ? 170 : 120)
        if layout.headerReferenceSize != header { layout.headerReferenceSize = header; layout.invalidateLayout() }
    }

    // MARK: dock

    private func dockButton(_ title: String, _ symbol: String, color: UIColor, action: UIAction? = nil, menu: UIMenu? = nil) -> UIButton {
        let b = UIButton(type: .custom)
        let square = UIView()
        square.backgroundColor = color
        square.layer.cornerRadius = 14
        square.layer.cornerCurve = .continuous
        square.isUserInteractionEnabled = false
        let img = UIImageView(image: UIImage(systemName: symbol, withConfiguration: UIImage.SymbolConfiguration(pointSize: 21, weight: .semibold)))
        img.tintColor = .white
        img.contentMode = .center
        let label = UILabel()
        label.text = title
        label.font = .systemFont(ofSize: 11, weight: .medium)
        label.textColor = .white
        label.textAlignment = .center
        [square, img, label].forEach { $0.translatesAutoresizingMaskIntoConstraints = false; $0.isUserInteractionEnabled = false; b.addSubview($0) }
        NSLayoutConstraint.activate([
            square.topAnchor.constraint(equalTo: b.topAnchor), square.centerXAnchor.constraint(equalTo: b.centerXAnchor),
            square.widthAnchor.constraint(equalToConstant: 50), square.heightAnchor.constraint(equalToConstant: 50),
            img.centerXAnchor.constraint(equalTo: square.centerXAnchor), img.centerYAnchor.constraint(equalTo: square.centerYAnchor),
            label.topAnchor.constraint(equalTo: square.bottomAnchor, constant: 4),
            label.leadingAnchor.constraint(equalTo: b.leadingAnchor), label.trailingAnchor.constraint(equalTo: b.trailingAnchor),
        ])
        if let a = action { b.addAction(a, for: .touchUpInside) }
        if let m = menu { b.menu = m; b.showsMenuAsPrimaryAction = true }
        b.accessibilityLabel = title
        return b
    }

    private func buildDock() {
        // a tap opens the files; a long press also offers a whole folder (a game unzipped in the Files app)
        let add = dockButton("ضيف لعبة", "plus", color: Theme.accent, action: UIAction { [weak self] _ in self?.pick(folder: false) })
        add.menu = UIMenu(title: "ضيف لعبة", children: [
            UIAction(title: "ملف APK أو ZIP", image: UIImage(systemName: "doc.zipper")) { [weak self] _ in self?.pick(folder: false) },
            UIAction(title: "مجلد لعبة (فكّيتها من ZIP)", image: UIImage(systemName: "folder")) { [weak self] _ in self?.pick(folder: true) },
        ])
        add.showsMenuAsPrimaryAction = false
        let itch = dockButton("itch.io", "globe", color: UIColor(red: 0.98, green: 0.36, blue: 0.36, alpha: 1), action: UIAction { [weak self] _ in self?.openItch(at: nil) })
        let paper = dockButton("الخلفية", "photo", color: UIColor(red: 0.16, green: 0.62, blue: 0.86, alpha: 1), menu: UIMenu(title: "خلفية الشاشة", children: [
            UIAction(title: "اختار صورة", image: UIImage(systemName: "photo.on.rectangle")) { [weak self] _ in self?.pickWallpaper() },
            UIAction(title: "الخلفية الأصلية", image: UIImage(systemName: "arrow.uturn.backward")) { [weak self] _ in
                guard let self = self else { return }
                try? FileManager.default.removeItem(at: self.wallpaperFile)
                self.loadWallpaper()
            },
        ]))
        let help = dockButton("مساعدة", "questionmark", color: UIColor(white: 0.35, alpha: 1), action: UIAction { [weak self] _ in self?.help() })
        let row = UIStackView(arrangedSubviews: [add, itch, paper, help])
        row.distribution = .fillEqually
        row.translatesAutoresizingMaskIntoConstraints = false
        dock.layer.cornerRadius = 28
        dock.layer.cornerCurve = .continuous
        dock.clipsToBounds = true
        dock.translatesAutoresizingMaskIntoConstraints = false
        dock.contentView.addSubview(row)
        view.addSubview(dock)
        NSLayoutConstraint.activate([
            dock.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -6),
            dock.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            dock.widthAnchor.constraint(lessThanOrEqualTo: view.safeAreaLayoutGuide.widthAnchor, constant: -24),
            dock.widthAnchor.constraint(lessThanOrEqualToConstant: 460),
            dock.heightAnchor.constraint(equalToConstant: Self.dockHeight),
            row.topAnchor.constraint(equalTo: dock.contentView.topAnchor, constant: 10),
            row.bottomAnchor.constraint(equalTo: dock.contentView.bottomAnchor, constant: -6),
            row.leadingAnchor.constraint(equalTo: dock.contentView.leadingAnchor, constant: 8),
            row.trailingAnchor.constraint(equalTo: dock.contentView.trailingAnchor, constant: -8),
        ])
        let wide = dock.widthAnchor.constraint(equalTo: view.safeAreaLayoutGuide.widthAnchor, constant: -24)
        wide.priority = .defaultHigh
        wide.isActive = true
    }

    private func buildEmptyState() {
        let t = UILabel(); t.text = "ما في ألعاب لهلّق"; t.font = .systemFont(ofSize: 22, weight: .bold); t.textColor = .white
        let s = UILabel()
        s.text = "اكبس «ضيف لعبة» تحت، اختار ملف APK أو ZIP (بتطلع ✓) واكبس «Open». أو تصفّح ألعاب itch.io.\nبوابة بتشغّل ألعاب الويب (HTML5) وGodot وRen'Py."
        s.textColor = UIColor(white: 1, alpha: 0.85); s.numberOfLines = 0; s.textAlignment = .center; s.font = .systemFont(ofSize: 15)
        var c = UIButton.Configuration.filled(); c.title = "جرّب الألعاب التجريبية"; c.cornerStyle = .capsule
        c.baseBackgroundColor = UIColor(white: 1, alpha: 0.2)
        let demo = UIButton(configuration: c, primaryAction: UIAction { [weak self] _ in self?.help() })
        demo.isHidden = demoURL == nil
        [t, s, demo].forEach { empty.addArrangedSubview($0) }
        for l in [t, s] { l.layer.shadowColor = UIColor.black.cgColor; l.layer.shadowOpacity = 0.5; l.layer.shadowRadius = 3; l.layer.shadowOffset = .zero }
        empty.axis = .vertical; empty.alignment = .center; empty.spacing = 12
        empty.setCustomSpacing(20, after: s)
        empty.translatesAutoresizingMaskIntoConstraints = false
        view.insertSubview(empty, belowSubview: dock)
        NSLayoutConstraint.activate([
            empty.centerXAnchor.constraint(equalTo: view.centerXAnchor), empty.centerYAnchor.constraint(equalTo: view.centerYAnchor, constant: 50),
            empty.widthAnchor.constraint(lessThanOrEqualToConstant: 310),
        ])
    }

    func refresh() {
        collectionView.reloadData()
        empty.isHidden = !store.games.isEmpty
    }

    // MARK: wallpaper

    private func loadWallpaper() {
        if let img = UIImage(contentsOfFile: wallpaperFile.path) { wallpaper.image = img; return }
        wallpaper.image = Self.defaultWallpaper(CGSize(width: 600, height: 1300))
    }

    /// A soft purple and blue gradient with a few glows.
    static func defaultWallpaper(_ size: CGSize) -> UIImage {
        UIGraphicsImageRenderer(size: size).image { ctx in
            let cg = ctx.cgContext
            let space = CGColorSpaceCreateDeviceRGB()
            let colors = [UIColor(red: 0.13, green: 0.07, blue: 0.33, alpha: 1).cgColor,
                          UIColor(red: 0.30, green: 0.15, blue: 0.55, alpha: 1).cgColor,
                          UIColor(red: 0.05, green: 0.20, blue: 0.32, alpha: 1).cgColor] as CFArray
            if let g = CGGradient(colorsSpace: space, colors: colors, locations: [0, 0.5, 1]) {
                cg.drawLinearGradient(g, start: .zero, end: CGPoint(x: size.width * 0.4, y: size.height), options: [])
            }
            let glows: [(CGFloat, CGFloat, CGFloat, UIColor)] = [
                (0.85, 0.18, 0.55, UIColor(red: 0.95, green: 0.35, blue: 0.75, alpha: 0.45)),
                (0.10, 0.55, 0.60, UIColor(red: 0.35, green: 0.55, blue: 1.00, alpha: 0.40)),
                (0.70, 0.88, 0.50, UIColor(red: 0.20, green: 0.85, blue: 0.80, alpha: 0.30)),
            ]
            for (x, y, r, c) in glows {
                let center = CGPoint(x: size.width * x, y: size.height * y)
                if let g = CGGradient(colorsSpace: space, colors: [c.cgColor, c.withAlphaComponent(0).cgColor] as CFArray, locations: [0, 1]) {
                    cg.drawRadialGradient(g, startCenter: center, startRadius: 0, endCenter: center, endRadius: size.width * r, options: [])
                }
            }
        }
    }

    private func pickWallpaper() {
        var cfg = PHPickerConfiguration()
        cfg.filter = .images
        cfg.selectionLimit = 1
        let p = PHPickerViewController(configuration: cfg)
        p.delegate = self
        present(p, animated: true)
    }

    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let item = results.first?.itemProvider, item.canLoadObject(ofClass: UIImage.self) else { return }
        item.loadObject(ofClass: UIImage.self) { [weak self] obj, _ in
            guard let self = self, let img = obj as? UIImage else { return }
            // kept at about screen size
            let scale = min(1, 2400 / max(img.size.width, img.size.height))
            let size = CGSize(width: img.size.width * scale, height: img.size.height * scale)
            let small = UIGraphicsImageRenderer(size: size).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
            try? small.jpegData(compressionQuality: 0.85)?.write(to: self.wallpaperFile, options: .atomic)
            DispatchQueue.main.async { self.loadWallpaper() }
        }
    }

    // MARK: itch.io

    @objc func openItchTapped() { openItch(at: nil) }

    func openItch(at url: URL?) {
        if let b = navigationController?.viewControllers.last as? ItchBrowserViewController {
            if let u = url { b.open(u) }
            return
        }
        let b = ItchBrowserViewController(start: url ?? ItchBrowserViewController.webGames)
        b.library = self
        navigationController?.pushViewController(b, animated: true)
    }

    /// Where alerts and the player are shown from: the screen on top (the library or the itch.io browser).
    private var host: UIViewController {
        var vc: UIViewController = navigationController?.topViewController ?? self
        while let p = vc.presentedViewController, !p.isBeingDismissed { vc = p }
        return vc
    }

    // MARK: importing

    private func pick(folder: Bool) {
        var types: [UTType] = [.zip, .data]
        for ext in ["apk", "xapk", "apks", "apkm"] { if let t = UTType(filenameExtension: ext) { types.insert(t, at: 0) } }
        // opened where they are, not copied first: big games would need twice the room
        let p = UIDocumentPickerViewController(forOpeningContentTypes: folder ? [.folder] : types, asCopy: false)
        p.delegate = self
        // files get a check mark and the Open button, as people know it from the Files app
        p.allowsMultipleSelection = !folder
        present(p, animated: true) {
            guard folder else { return }
            // the folder picker cannot pick files: say so, as it shows them like the others
            let tip = UIAlertController(title: "اختار مجلد", message: "فوت عالمجلد اللي فكّيت فيه اللعبة واكبس «Open». لتختار ملف APK أو ZIP، اكبس «ضيف لعبة» كبسة وحدة.", preferredStyle: .alert)
            tip.addAction(UIAlertAction(title: "تمام", style: .default))
            p.present(tip, animated: true)
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        // after the picker has gone, so the "opening" window shows on the home screen
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) { urls.forEach { self.importFile($0) } }
    }

    /// APK files dropped into the app's folder through the Files app
    @objc private func scanInbox() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let files = (try? FileManager.default.contentsOfDirectory(at: docs, includingPropertiesForKeys: nil)) ?? []
        for f in files where ["apk", "xapk", "apks", "apkm", "zip"].contains(f.pathExtension.lowercased()) { importFile(f, deleteAfter: true) }
    }

    /// Imports a file or a folder and plays it. `name` and `iconURL` come from the itch.io page it was downloaded from.
    func importFile(_ url: URL, deleteAfter: Bool = false, name: String? = nil, iconURL: URL? = nil, from source: UIViewController? = nil) {
        guard isViewLoaded else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self.importFile(url, deleteAfter: deleteAfter, name: name, iconURL: iconURL) }; return }
        showBusy()
        UIApplication.shared.isIdleTimerDisabled = true
        let scoped = url.startAccessingSecurityScopedResource()
        let progress: (Double) -> Void = { [weak self] f in
            DispatchQueue.main.async { self?.busy?.title = "عم جهّز اللعبة… \(Int(f * 100))٪" }
        }
        DispatchQueue.global(qos: .userInitiated).async {
            // a file in iCloud is downloaded first; the import reads it where it is
            var result: Result<GameMeta, Error>?
            var coordError: NSError?
            NSFileCoordinator().coordinate(readingItemAt: url, options: [.withoutChanges], error: &coordError) { readable in
                result = Result { try self.store.add(apk: readable, name: name, progress: progress) }
            }
            let outcome = result ?? .failure(coordError ?? ImportError.noGame)
            if scoped { url.stopAccessingSecurityScopedResource() }
            if deleteAfter || url.path.contains("/Inbox/") {
                try? FileManager.default.removeItem(at: url)
                if url.deletingLastPathComponent().lastPathComponent.hasPrefix("itch-") { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
            }
            DispatchQueue.main.async {
                UIApplication.shared.isIdleTimerDisabled = false
                self.hideBusy {
                    self.store.reload()
                    self.refresh()
                    switch outcome {
                    case .success(let g):
                        if g.icon == nil, let icon = iconURL { self.store.fetchIcon(for: g, from: icon) { [weak self] in self?.refresh() } }
                        self.play(g)
                    case .failure(let e): self.explain(e, file: url.lastPathComponent, name: name)
                    }
                }
            }
        }
    }

    private func showBusy() {
        if busy != nil { return }
        let a = UIAlertController(title: "عم افتح اللعبة…", message: "\n\n", preferredStyle: .alert)
        let spin = UIActivityIndicatorView(style: .large)
        spin.translatesAutoresizingMaskIntoConstraints = false
        spin.startAnimating()
        a.view.addSubview(spin)
        NSLayoutConstraint.activate([spin.centerXAnchor.constraint(equalTo: a.view.centerXAnchor), spin.bottomAnchor.constraint(equalTo: a.view.bottomAnchor, constant: -22)])
        busy = a
        host.present(a, animated: true)
    }
    private func hideBusy(_ then: @escaping () -> Void) {
        guard let b = busy else { return then() }
        busy = nil
        // a window that never appeared cannot be closed: go on at once
        guard b.presentingViewController != nil else { return then() }
        b.dismiss(animated: true, completion: then)
    }

    private static func gb(_ bytes: Int64) -> String { String(format: "%.1f", Double(bytes) / 1_073_741_824) }

    private func explain(_ error: Error, file: String, name: String? = nil) {
        let msg: String
        var searchWeb = false
        switch error {
        case ImportError.notHTML5(let engine):
            msg = "هاي اللعبة مبنية بـ \(engine)، يعني فيها كود أندرويد بيشتغل مباشرة عالجهاز، وهاد ما بيشتغل عالآيفون.\n\nبوابة بتشغّل ألعاب الويب (HTML5) وألعاب Godot وRen'Py.\n\nنصيحة: كتير ألعاب عـitch.io إلها نسخة بتنلعب بالمتصفح، ودوّر عليها."
            searchWeb = true
        case ImportError.godotCSharp:
            msg = "هاي لعبة Godot مكتوبة بلغة C#، ومحرّك Godot للويب ما بيشغّل C#. ألعاب Godot العادية (GDScript) بتشتغل."
            searchWeb = true
        case ImportError.encrypted:
            msg = "ملفات هاي اللعبة مشفّرة من صاحبها، فما بقدر افتحها."
        case ImportError.desktop(let os):
            msg = "هاد ملف للكمبيوتر (\(os))، ومش لعبة Ren'Py ولا لعبة ويب.\n\nنسخ الكمبيوتر من ألعاب Ren'Py بتشتغل هون، بس هاد الملف مش منها."
            searchWeb = true
        case ImportError.noGame:
            msg = "ما لقيت لعبة جوّا هالملف."
        case ImportError.noSpace(let needed, let free):
            msg = "ما في مساحة كفاية على جوالك.\n\nاللعبة بدها حوالي \(Self.gb(needed)) جيجا، والفاضي \(Self.gb(free)) جيجا.\n\nفضّي مساحة وجرّب كمان مرة. وبعد ما تنضاف اللعبة، فيك تمحي الملف الأصلي من تطبيق الملفات."
        case ImportError.notDownloaded:
            msg = "في ملفات من هاي اللعبة لسا على iCloud ومش على الجوال.\n\nبتطبيق الملفات، اضغط مطوّل عالمجلد واختار «تنزيل الآن»، وبعدين ضيفه كمان مرة."
        case is ZipError:
            msg = "الملف مش APK ولا ZIP، أو إنه خربان. جرّب تنزّله من جديد."
        default:
            msg = error.localizedDescription
        }
        let a = UIAlertController(title: "ما بتشتغل: \(name ?? file)", message: msg, preferredStyle: .alert)
        if searchWeb {
            let q = (name ?? (file as NSString).deletingPathExtension).addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
            a.addAction(UIAlertAction(title: "دوّر على نسخة ويب", style: .default) { [weak self] _ in
                self?.openItch(at: URL(string: "https://itch.io/search?q=\(q)"))
            })
        }
        a.addAction(UIAlertAction(title: "تمام", style: .cancel))
        host.present(a, animated: true)
    }

    @objc private func help() {
        let text = """
        بوابة بتفتح ملفات APK وZIP ومجلدات الألعاب، وبتشغّل الألعاب اللي جوّاها، بدون أندرويد.

        ✅ بتشتغل: ألعاب الويب (HTML5): Construct، Phaser، GDevelop، RPG Maker MV/MZ، Cordova. وألعاب Godot 3 و4، وألعاب Ren'Py 7 و8 (الروايات المرئية): نسخة الأندرويد أو نسخة الكمبيوتر (Windows / Mac / Linux). المحرّكات جوّا التطبيق، فالألعاب بتشتغل بدون نت.
        ❌ ما بتشتغل: Unity وUnreal وGameMaker وFlutter، وتطبيقات Java/Kotlin، وألعاب Godot المكتوبة بـ C#.

        ➕ «ضيف لعبة»: اكبس عالملف (APK أو ZIP) لتطلع ✓ وبعدين «Open». لمجلد لعبة فكّيتها بتطبيق الملفات: اضغط مطوّل على «ضيف لعبة». أو من تطبيق الملفات: «مشاركة» ثم بوابة. الملف الأصلي بيضل محلّه، وبعد ما تنضاف اللعبة فيك تمحيه لتوفّر مساحة.
        🌐 itch.io: أي APK أو ZIP بتنزّله من هناك بيدخل لحاله.
        🖼️ «الخلفية»: حط أي صورة من صورك خلفية.

        جوّا اللعبة: الزر الصغير فوق بيسكّر اللعبة أو بيبلّشها من جديد. اضغط مطوّل على أيقونة لعبة لتغيّر اسمها أو تمحيها.
        """
        let a = UIAlertController(title: "شو بتشغّل بوابة؟", message: text, preferredStyle: .alert)
        if let u = demoURL { a.addAction(UIAlertAction(title: "جرّب لعبة ويب تجريبية", style: .default) { [weak self] _ in self?.importFile(u) }) }
        if let u = godotDemoURL { a.addAction(UIAlertAction(title: "جرّب لعبة Godot تجريبية", style: .default) { [weak self] _ in self?.importFile(u) }) }
        a.addAction(UIAlertAction(title: "فهمت", style: .cancel))
        present(a, animated: true)
    }

    // MARK: grid

    func collectionView(_ cv: UICollectionView, numberOfItemsInSection section: Int) -> Int { store.games.count }

    func collectionView(_ cv: UICollectionView, cellForItemAt ip: IndexPath) -> UICollectionViewCell {
        let c = cv.dequeueReusableCell(withReuseIdentifier: "g", for: ip) as! GameCell
        let g = store.games[ip.item]
        c.name.text = g.name
        if let img = store.icon(g) { c.icon.image = img; c.icon.contentMode = .scaleAspectFill }
        else {
            c.icon.image = UIImage(systemName: "gamecontroller.fill", withConfiguration: UIImage.SymbolConfiguration(pointSize: 26, weight: .semibold))
            c.icon.contentMode = .center
            c.icon.tintColor = .white
        }
        return c
    }

    func collectionView(_ cv: UICollectionView, viewForSupplementaryElementOfKind kind: String, at ip: IndexPath) -> UICollectionReusableView {
        cv.dequeueReusableSupplementaryView(ofKind: kind, withReuseIdentifier: "clock", for: ip)
    }

    func collectionView(_ cv: UICollectionView, didSelectItemAt ip: IndexPath) { play(store.games[ip.item]) }

    func collectionView(_ cv: UICollectionView, contextMenuConfigurationForItemAt ip: IndexPath, point: CGPoint) -> UIContextMenuConfiguration? {
        let g = store.games[ip.item]
        return UIContextMenuConfiguration(identifier: nil, previewProvider: nil) { _ in
            var items: [UIMenuElement] = [UIAction(title: "شغّل", image: UIImage(systemName: "play.fill")) { [weak self] _ in self?.play(g) }]
            if let s = g.source, let u = URL(string: s) {
                items.append(UIAction(title: "صفحة اللعبة على itch.io", image: UIImage(systemName: "globe")) { [weak self] _ in self?.openItch(at: u) })
            }
            return UIMenu(title: "\(g.name) · \(g.engine)", children: items + [
                UIAction(title: "غيّر الاسم", image: UIImage(systemName: "pencil")) { [weak self] _ in self?.rename(g) },
                UIAction(title: "احذف", image: UIImage(systemName: "trash"), attributes: .destructive) { [weak self] _ in self?.store.delete(g); self?.refresh() },
            ])
        }
    }

    private func rename(_ g: GameMeta) {
        let a = UIAlertController(title: "اسم اللعبة", message: nil, preferredStyle: .alert)
        a.addTextField { $0.text = g.name }
        a.addAction(UIAlertAction(title: "إلغاء", style: .cancel))
        a.addAction(UIAlertAction(title: "احفظ", style: .default) { [weak self, weak a] _ in
            guard let n = a?.textFields?.first?.text?.trimmingCharacters(in: .whitespaces), !n.isEmpty else { return }
            var m = g; m.name = n; self?.store.save(m); self?.refresh()
        })
        present(a, animated: true)
    }

    private func play(_ g: GameMeta) {
        host.present(PlayerViewController(game: g), animated: true)
    }
}
