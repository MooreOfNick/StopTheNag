import Combine
import Foundation
import SafariServices

enum BlockerStatus {
    case checking
    case disabled
    case enabled
    case stateUnavailable
    case reloadFailed

    var switchIsEnabled: Bool? {
        switch self {
        case .enabled, .reloadFailed: return true
        case .disabled: return false
        case .checking, .stateUnavailable: return nil
        }
    }
}

@MainActor
final class AppState: ObservableObject {
    @Published private(set) var status: BlockerStatus = .checking

    private let readEnabled: () async throws -> Bool
    private let reload: () async throws -> Void
    private var currentRequest = UUID()

    init(readEnabled: @escaping () async throws -> Bool, reload: @escaping () async throws -> Void) {
        self.readEnabled = readEnabled
        self.reload = reload
    }

    convenience init() {
        let identifier = "\(Bundle.main.bundleIdentifier ?? "com.mooreofnick.StopTheNag").ContentBlocker"
        self.init(readEnabled: {
            try await SFContentBlockerManager.stateOfContentBlocker(withIdentifier: identifier).isEnabled
        }, reload: {
            try await SFContentBlockerManager.reloadContentBlocker(withIdentifier: identifier)
        })
    }

    func refresh(afterActivation: Bool = false) async {
        let request = UUID()
        currentRequest = request
        let previousSwitch = status.switchIsEnabled
        var rulesLoaded = status == .enabled
        status = .checking

        // Settings can return before Safari publishes the new switch value.
        // Show the first result promptly and recheck briefly if it still looks unchanged.
        let delays: [UInt64] = afterActivation && previousSwitch != nil
            ? [0, 400_000_000, 1_000_000_000, 2_000_000_000] : [0]
        for delay in delays {
            if delay > 0 {
                try? await Task.sleep(nanoseconds: delay)
            }
            guard request == currentRequest, !Task.isCancelled else { return }
            let enabled: Bool
            do {
                enabled = try await readEnabled()
            } catch {
                if request == currentRequest && !Task.isCancelled { status = .stateUnavailable }
                return
            }
            guard request == currentRequest, !Task.isCancelled else { return }

            if enabled && !rulesLoaded {
                status = .checking
                do {
                    try await reload()
                } catch {
                    if request == currentRequest && !Task.isCancelled { status = .reloadFailed }
                    return
                }
                guard request == currentRequest, !Task.isCancelled else { return }
            }
            rulesLoaded = enabled
            status = enabled ? .enabled : .disabled
            if enabled != previousSwitch { return }
        }
    }
}
