import XCTest
@testable import BlockerCore

@MainActor
final class AppStateTests: XCTestCase {
    private enum Failure: Error { case unavailable }

    func testReloadFailureAndRetry() async {
        var attempts = 0
        let model = AppState(readEnabled: { true }, reload: {
            attempts += 1
            if attempts == 1 { throw Failure.unavailable }
        })
        XCTAssertEqual(model.status, .checking)
        await model.refresh()
        XCTAssertEqual(model.status, .reloadFailed)
        await model.refresh()
        XCTAssertEqual(model.status, .enabled)
        XCTAssertEqual(attempts, 2)
    }

    func testQueryFailureAndRetryWhileDisabled() async {
        var attempts = 0
        let model = AppState(readEnabled: {
            attempts += 1
            if attempts == 1 { throw Failure.unavailable }
            return false
        }, reload: { XCTFail("A disabled blocker should not reload") })
        await model.refresh()
        XCTAssertEqual(model.status, .stateUnavailable)
        await model.refresh()
        XCTAssertEqual(model.status, .disabled)
    }

    func testSingleActivationPicksUpDelayedSettingsChange() async {
        var values = [false, false, true]
        var reloads = 0
        let model = AppState(readEnabled: { values.removeFirst() }, reload: { reloads += 1 })
        await model.refresh()
        XCTAssertEqual(model.status, .disabled)
        await model.refresh(afterActivation: true)
        XCTAssertEqual(model.status, .enabled)
        XCTAssertEqual(reloads, 1)
    }

    func testConfirmedRulesAreReusedUntilTheSwitchIsTurnedOff() async {
        var enabled = true
        var reloads = 0
        let model = AppState(readEnabled: { enabled }, reload: { reloads += 1 })
        await model.refresh()
        await model.refresh()
        XCTAssertEqual(reloads, 1)
        enabled = false
        await model.refresh()
        enabled = true
        await model.refresh()
        XCTAssertEqual(model.status, .enabled)
        XCTAssertEqual(reloads, 2)
    }

    func testLateReloadCannotOverwriteNewerDisabledState() async {
        var enabled = true
        var finishReload: CheckedContinuation<Void, Error>?
        let started = expectation(description: "Reload is pending")
        let model = AppState(readEnabled: { enabled }, reload: {
            try await withCheckedThrowingContinuation { continuation in
                finishReload = continuation
                started.fulfill()
            }
        })
        let first = Task { await model.refresh() }
        await fulfillment(of: [started], timeout: 3)
        XCTAssertEqual(model.status, .checking)
        enabled = false
        await model.refresh()
        finishReload?.resume(throwing: Failure.unavailable)
        await first.value
        XCTAssertEqual(model.status, .disabled)
    }
}
