import XCTest

/// Adds a game the way a person does: "ضيف لعبة", a ZIP in the Files picker (On My iPhone), Open.
/// Screenshots and the screen's element tree go to the folder in TEST_RUNNER_SHOTS.
final class PickTests: XCTestCase {
    private var shots: URL { URL(fileURLWithPath: ProcessInfo.processInfo.environment["SHOTS"] ?? NSTemporaryDirectory()) }
    private var app: XCUIApplication!

    private func shot(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: shots.appendingPathComponent(name + ".png"))
        try? app.debugDescription.write(to: shots.appendingPathComponent(name + ".txt"), atomically: true, encoding: .utf8)
    }

    private func element(_ text: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ OR identifier CONTAINS %@", text, text)).firstMatch
    }

    /// An item in the Files picker (its cells are named "<name>, <kind>").
    private func cell(_ name: String) -> XCUIElement {
        app.cells.matching(NSPredicate(format: "identifier BEGINSWITH %@ OR label BEGINSWITH %@", name, name)).firstMatch
    }

    func testAddZipFromFiles() throws {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launch()
        let add = app.buttons["ضيف لعبة"]
        XCTAssertTrue(add.waitForExistence(timeout: 30), "no add button")
        sleep(2)
        shot("1-home")
        add.tap()
        sleep(4)
        shot("2-picker")

        // Browse, then On My iPhone, then the file
        let browse = app.buttons["Browse"]
        if browse.waitForExistence(timeout: 10) { browse.tap(); sleep(1); if browse.isHittable { browse.tap() } }
        sleep(2)
        shot("3-browse")
        let local = element("On My iPhone")
        XCTAssertTrue(local.waitForExistence(timeout: 10), "no On My iPhone")
        local.tap()
        sleep(3)
        shot("4-local")
        // On My iPhone > بوابة > Downloads
        let folder = cell("بوابة")
        XCTAssertTrue(folder.waitForExistence(timeout: 10), "no Bawaba folder")
        folder.tap()
        sleep(2)
        let downloads = cell("Downloads")
        XCTAssertTrue(downloads.waitForExistence(timeout: 10), "no Downloads folder")
        downloads.tap()
        sleep(3)
        shot("4b-folder")
        let file = cell("PickTest")
        XCTAssertTrue(file.waitForExistence(timeout: 15), "no test file")
        file.tap()
        sleep(2)
        shot("5-selected")
        let open = app.buttons["Open"]
        XCTAssertTrue(open.waitForExistence(timeout: 5), "no Open button")
        XCTAssertTrue(open.isEnabled, "Open is not enabled after picking the file")
        open.tap()

        // the game is added and opened
        sleep(8)
        shot("6-opening")
        sleep(40)
        shot("7-game")
        app.terminate()
        app.launch()
        sleep(6)
        shot("8-home")
        XCTAssertTrue(element("The Question").waitForExistence(timeout: 10), "the game is not on the home screen")
    }
}
