import UIKit
import UniformTypeIdentifiers

private final class GameCell: UICollectionViewCell {
    let icon = UIImageView()
    let name = UILabel()
    let kind = UILabel()
    override init(frame: CGRect) {
        super.init(frame: frame)
        icon.contentMode = .scaleAspectFill
        icon.clipsToBounds = true
        icon.layer.cornerRadius = 20
        icon.layer.cornerCurve = .continuous
        icon.backgroundColor = Theme.card
        name.font = .systemFont(ofSize: 14, weight: .semibold)
        name.textAlignment = .center
        name.numberOfLines = 2
        kind.font = .systemFont(ofSize: 11)
        kind.textColor = .secondaryLabel
        kind.textAlignment = .center
        [icon, name, kind].forEach { $0.translatesAutoresizingMaskIntoConstraints = false; contentView.addSubview($0) }
        NSLayoutConstraint.activate([
            icon.topAnchor.constraint(equalTo: contentView.topAnchor),
            icon.centerXAnchor.constraint(equalTo: contentView.centerXAnchor),
            icon.widthAnchor.constraint(equalToConstant: 84), icon.heightAnchor.constraint(equalToConstant: 84),
            name.topAnchor.constraint(equalTo: icon.bottomAnchor, constant: 8),
            name.leadingAnchor.constraint(equalTo: contentView.leadingAnchor), name.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
            kind.topAnchor.constraint(equalTo: name.bottomAnchor, constant: 2),
            kind.leadingAnchor.constraint(equalTo: contentView.leadingAnchor), kind.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
        ])
    }
    required init?(coder: NSCoder) { fatalError() }
}

/// The game library: imported APKs, the + button and the explanations.
final class LibraryViewController: UICollectionViewController, UIDocumentPickerDelegate {
    private let store = GameStore.shared
    private let empty = UIStackView()
    private var busy: UIAlertController?
    private var demoURL: URL? { Bundle.main.url(forResource: "StarCatch", withExtension: "apk", subdirectory: "Demo") }
    private var godotDemoURL: URL? { Bundle.main.url(forResource: "GodotDemo", withExtension: "apk", subdirectory: "Demo") }

    init() {
        let l = UICollectionViewFlowLayout()
        l.itemSize = CGSize(width: 104, height: 140)
        l.minimumInteritemSpacing = 12
        l.minimumLineSpacing = 22
        l.sectionInset = UIEdgeInsets(top: 16, left: 18, bottom: 40, right: 18)
        super.init(collectionViewLayout: l)
    }
    required init?(coder: NSCoder) { fatalError() }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "بوابة"
        view.backgroundColor = .black
        collectionView.backgroundColor = .black
        collectionView.alwaysBounceVertical = true
        collectionView.register(GameCell.self, forCellWithReuseIdentifier: "g")
        navigationItem.rightBarButtonItems = [
            UIBarButtonItem(image: UIImage(systemName: "plus.circle.fill"), style: .plain, target: self, action: #selector(pick)),
            UIBarButtonItem(image: UIImage(systemName: "globe"), style: .plain, target: self, action: #selector(openItchTapped)),
        ]
        navigationItem.leftBarButtonItem = UIBarButtonItem(image: UIImage(systemName: "questionmark.circle"), style: .plain, target: self, action: #selector(help))
        buildEmptyState()
        refresh()
        NotificationCenter.default.addObserver(self, selector: #selector(scanInbox), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    private func buildEmptyState() {
        let img = UIImageView(image: UIImage(systemName: "gamecontroller.fill", withConfiguration: UIImage.SymbolConfiguration(pointSize: 54, weight: .regular)))
        img.tintColor = Theme.accent
        let t = UILabel(); t.text = "ما في ألعاب لهلّق"; t.font = .systemFont(ofSize: 22, weight: .bold)
        let s = UILabel()
        s.text = "نزّل ألعاب من itch.io، أو ضيف ملف APK أو ZIP. بوابة بتشغّل ألعاب الويب (HTML5) وألعاب Godot وRen'Py عالآيفون."
        s.textColor = .secondaryLabel; s.numberOfLines = 0; s.textAlignment = .center; s.font = .systemFont(ofSize: 15)
        var c1 = UIButton.Configuration.filled(); c1.title = "ضيف لعبة APK"; c1.cornerStyle = .large; c1.baseBackgroundColor = Theme.accent
        let add = UIButton(configuration: c1, primaryAction: UIAction { [weak self] _ in self?.pick() })
        var c0 = UIButton.Configuration.filled(); c0.title = "تصفّح ألعاب itch.io"; c0.image = UIImage(systemName: "globe"); c0.imagePadding = 8
        c0.cornerStyle = .large; c0.baseBackgroundColor = UIColor(red: 0.98, green: 0.36, blue: 0.36, alpha: 1)
        let itch = UIButton(configuration: c0, primaryAction: UIAction { [weak self] _ in self?.openItch(at: nil) })
        var c2 = UIButton.Configuration.tinted(); c2.title = "جرّب الألعاب التجريبية"; c2.cornerStyle = .large
        let demo = UIButton(configuration: c2, primaryAction: UIAction { [weak self] _ in self?.help() })
        demo.isHidden = demoURL == nil
        [img, t, s, itch, add, demo].forEach { empty.addArrangedSubview($0) }
        empty.axis = .vertical; empty.alignment = .center; empty.spacing = 14
        empty.setCustomSpacing(26, after: s)
        empty.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(empty)
        NSLayoutConstraint.activate([
            empty.centerXAnchor.constraint(equalTo: view.centerXAnchor), empty.centerYAnchor.constraint(equalTo: view.centerYAnchor, constant: -30),
            empty.widthAnchor.constraint(lessThanOrEqualToConstant: 320),
            itch.widthAnchor.constraint(equalToConstant: 260), itch.heightAnchor.constraint(equalToConstant: 50),
            add.widthAnchor.constraint(equalToConstant: 260), add.heightAnchor.constraint(equalToConstant: 50),
            demo.widthAnchor.constraint(equalToConstant: 260), demo.heightAnchor.constraint(equalToConstant: 46),
        ])
    }

    func refresh() {
        collectionView.reloadData()
        empty.isHidden = !store.games.isEmpty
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

    @objc private func pick() {
        var types: [UTType] = [.zip, .data]
        for ext in ["apk", "xapk", "apks", "apkm"] { if let t = UTType(filenameExtension: ext) { types.insert(t, at: 0) } }
        let p = UIDocumentPickerViewController(forOpeningContentTypes: types, asCopy: true)
        p.delegate = self
        p.allowsMultipleSelection = true
        present(p, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        urls.forEach { importFile($0) }
    }

    /// APK files dropped into the app's folder through the Files app
    @objc private func scanInbox() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let files = (try? FileManager.default.contentsOfDirectory(at: docs, includingPropertiesForKeys: nil)) ?? []
        for f in files where ["apk", "xapk", "apks", "apkm", "zip"].contains(f.pathExtension.lowercased()) { importFile(f, deleteAfter: true) }
    }

    /// Imports a file and plays it. `name` and `iconURL` come from the itch.io page it was downloaded from.
    func importFile(_ url: URL, deleteAfter: Bool = false, name: String? = nil, iconURL: URL? = nil, from source: UIViewController? = nil) {
        guard isViewLoaded else { DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { self.importFile(url, deleteAfter: deleteAfter, name: name, iconURL: iconURL) }; return }
        showBusy()
        let scoped = url.startAccessingSecurityScopedResource()
        DispatchQueue.global(qos: .userInitiated).async {
            let result = Result { try self.store.add(apk: url, name: name) }
            if scoped { url.stopAccessingSecurityScopedResource() }
            if deleteAfter || url.path.contains("/Inbox/") {
                try? FileManager.default.removeItem(at: url)
                if url.deletingLastPathComponent().lastPathComponent.hasPrefix("itch-") { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
            }
            DispatchQueue.main.async {
                self.hideBusy {
                    self.store.reload()
                    self.refresh()
                    switch result {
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
        b.dismiss(animated: true, completion: then)
    }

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
            msg = "هاد ملف للكمبيوتر (\(os))، مش لعبة أندرويد ولا لعبة ويب."
            searchWeb = true
        case ImportError.noGame:
            msg = "ما لقيت لعبة جوّا هالملف."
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
        بوابة بتفتح ملفات APK وZIP وبتشغّل الألعاب اللي جوّاها، بدون أندرويد.

        ✅ بتشتغل: ألعاب الويب (HTML5): Construct، Phaser، GDevelop، RPG Maker MV/MZ، Cordova. وألعاب Godot 3 و4، وألعاب Ren'Py 7 و8 (الروايات المرئية). محرّكات Godot وRen'Py جوّا التطبيق، فالألعاب اللي ضفتها بتشتغل بدون نت. (بس تصفّح itch.io والألعاب الأونلاين بدهم نت.)
        ❌ ما بتشتغل: Unity وUnreal وGameMaker وFlutter، وتطبيقات Java/Kotlin، وألعاب Godot المكتوبة بـ C#. هدول كود أندرويد مباشر.

        🌐 itch.io: اكبس زر الكرة الأرضية. أي APK أو ZIP بتنزّله من هناك بيدخل المكتبة لحاله. ولعبة الويب اللي بتنلعب بالصفحة، اكبس «ضيف للمكتبة».

        إضافة ملف: اكبس + واختار الملف، أو من تطبيق الملفات أو Safari اختار «مشاركة» ثم بوابة.
        جوّا اللعبة: الزر الصغير فوق بيسكّر اللعبة أو بيبلّشها من جديد.
        الإعلانات والدفع جوّا الألعاب ما بتشتغل هون.
        """
        let a = UIAlertController(title: "شو بتشغّل بوابة؟", message: text, preferredStyle: .alert)
        if let u = demoURL { a.addAction(UIAlertAction(title: "جرّب لعبة ويب تجريبية", style: .default) { [weak self] _ in self?.importFile(u) }) }
        if let u = godotDemoURL { a.addAction(UIAlertAction(title: "جرّب لعبة Godot تجريبية", style: .default) { [weak self] _ in self?.importFile(u) }) }
        a.addAction(UIAlertAction(title: "فهمت", style: .cancel))
        present(a, animated: true)
    }

    // MARK: grid

    override func collectionView(_ cv: UICollectionView, numberOfItemsInSection section: Int) -> Int { store.games.count }

    override func collectionView(_ cv: UICollectionView, cellForItemAt ip: IndexPath) -> UICollectionViewCell {
        let c = cv.dequeueReusableCell(withReuseIdentifier: "g", for: ip) as! GameCell
        let g = store.games[ip.item]
        c.name.text = g.name
        c.kind.text = g.orientation == "landscape" ? "\(g.engine) · أفقي" : g.engine
        if let img = store.icon(g) { c.icon.image = img; c.icon.contentMode = .scaleAspectFill }
        else { c.icon.image = UIImage(systemName: "gamecontroller.fill"); c.icon.contentMode = .center; c.icon.tintColor = Theme.accent }
        return c
    }

    override func collectionView(_ cv: UICollectionView, didSelectItemAt ip: IndexPath) { play(store.games[ip.item]) }

    override func collectionView(_ cv: UICollectionView, contextMenuConfigurationForItemAt ip: IndexPath, point: CGPoint) -> UIContextMenuConfiguration? {
        let g = store.games[ip.item]
        return UIContextMenuConfiguration(identifier: nil, previewProvider: nil) { _ in
            var items: [UIMenuElement] = [UIAction(title: "شغّل", image: UIImage(systemName: "play.fill")) { [weak self] _ in self?.play(g) }]
            if let s = g.source, let u = URL(string: s) {
                items.append(UIAction(title: "صفحة اللعبة على itch.io", image: UIImage(systemName: "globe")) { [weak self] _ in self?.openItch(at: u) })
            }
            return UIMenu(title: g.name, children: items + [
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
