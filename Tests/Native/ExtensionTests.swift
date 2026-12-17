import WebKit
import XCTest
@testable import BlockerCore

final class ExtensionTests: XCTestCase {
    private final class Request: NSExtensionContext {
        var failure: Error?
        override func cancelRequest(withError error: Error) { failure = error }
    }

    func testMissingBundledRulesCancelTheRequest() {
        let request = Request()
        // The test runner's bundle contains no production rule file.
        ContentBlockerRequestHandler().beginRequest(with: request)
        XCTAssertEqual((request.failure as NSError?)?.domain, "StopTheNag.ContentBlocker")
    }

    @MainActor
    func testWebKitCompilesArchivedRules() async throws {
        guard let path = ProcessInfo.processInfo.environment["ARCHIVED_RULES_PATH"] else {
            throw XCTSkip("Set ARCHIVED_RULES_PATH to an extension's archived blockerList.json")
        }
        let rules = try String(contentsOfFile: path, encoding: .utf8)
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: directory) }
        let store = try XCTUnwrap(WKContentRuleListStore(url: directory))
        let list = try await store.compileContentRuleList(forIdentifier: "release", encodedContentRuleList: rules)
        XCTAssertEqual(list?.identifier, "release")
    }
}
