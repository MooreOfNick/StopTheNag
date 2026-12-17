import XCTest

class StopTheNagUITests: XCTestCase {
    var app: XCUIApplication!
    var settingsApp: XCUIApplication!

    override func setUpWithError() throws {
        continueAfterFailure = false

        app = XCUIApplication()
        settingsApp = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
    }

    override func tearDownWithError() throws {
        app.terminate()
    }

    // Settings uses a virtualized collection view, so off-screen rows are not in
    // the accessibility tree until scrolled into view.
    private func scrollToAndTap(_ label: String) {
        let element = settingsApp.staticTexts[label]
        var attempts = 0
        while !element.isHittable && attempts < 15 {
            settingsApp.swipeUp()
            attempts += 1
        }
        XCTAssertTrue(element.isHittable, "Could not find \"\(label)\" in Settings")
        element.tap()
    }

    private func toggleContentBlockerEnabled(isOn: Bool) throws {
        settingsApp.launch()
        // Settings → Apps → Safari → Extensions → Stop The Nag → Allow Extension
        scrollToAndTap("Apps")
        scrollToAndTap("Safari")
        scrollToAndTap("Extensions")
        settingsApp.buttons["com.mooreofnick.StopTheNag.ContentBlocker"].firstMatch.tap()
        let toggle = settingsApp.switches["Allow Extension"].firstMatch
        XCTAssertTrue(toggle.waitForExistence(timeout: 5), "Allow Extension switch not found")
        if toggle.value as? String != (isOn ? "1" : "0") {
            // The switch's accessibility frame spans the whole row, so its centre is
            // over the label. Tap near the trailing edge where the control actually is.
            toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5)).tap()
        }
        settingsApp.terminate()
    }

    private func assertAppShows(_ identifier: String) {
        app.activate()
        XCTAssertTrue(app.staticTexts[identifier].waitForExistence(timeout: 30))
    }

    @available(iOS 16.4, *)
    private func assertSafariFixture(_ url: URL, enabled: Bool) {
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        safari.open(url.appending(queryItems: [URLQueryItem(name: "enabled", value: String(enabled))]))
        let expected = enabled
            ? "cookie hidden, banner hidden, banner script blocked, ordinary script ran"
            : "cookie visible, banner visible, banner script ran, ordinary script ran"
        XCTAssertTrue(safari.staticTexts[expected].waitForExistence(timeout: 20))
        safari.links["Jump to form"].tap()
        safari.buttons["Submit sample"].tap()
        XCTAssertTrue(safari.staticTexts["Form submitted"].waitForExistence(timeout: 5))
    }

    func testSettingsIntegration() throws {
        app.launch()
        for enabled in [false, true] {
            try toggleContentBlockerEnabled(isOn: enabled)
            assertAppShows(enabled ? "extension enabled" : "extension disabled")
        }
    }

    @available(iOS 16.4, *)
    func testSafariBlockingAndPageControls() throws {
        guard let address = ProcessInfo.processInfo.environment["SAFARI_FIXTURE_URL"],
              let url = URL(string: address) else {
            throw XCTSkip("Use make test_ui to start the local Safari fixture")
        }
        app.launch()
        for enabled in [false, true] {
            try toggleContentBlockerEnabled(isOn: enabled)
            assertAppShows(enabled ? "extension enabled" : "extension disabled")
            assertSafariFixture(url, enabled: enabled)
        }
    }
}
