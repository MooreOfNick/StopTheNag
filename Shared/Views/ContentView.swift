import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        VStack(alignment: .leading, spacing: 40) {
            Spacer()
            if appState.status == .enabled || appState.status == .disabled {
                Image(appState.status == .enabled ? "Enabled" : "Disabled")
                    .resizable()
                    .renderingMode(.template)
                    .foregroundColor(.invertedBackgroundColor)
                    .frame(width: 200, height: 155)
                    .frame(maxWidth: .infinity)
                    .accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: 12) {
                switch appState.status {
                case .checking:
                    ProgressView("Checking Safari…")
                case .disabled:
                    InstructionsView()
                case .enabled:
                    EnabledView()
                case .stateUnavailable:
                    recoveryView("Couldn’t check Safari", message: "Try again to check whether Stop The Nag is enabled.")
                case .reloadFailed:
                    recoveryView("Rules couldn’t load", message: "The extension is enabled. Try again to load the latest blocking rules in Safari.")
                }
            }
            .padding()
            Spacer()
        }
        .frame(maxWidth: 400)
        .onAppear { refreshIfActive(scenePhase) }
        .onChange(of: scenePhase, perform: refreshIfActive)
        #if os(macOS)
        // On macOS scenePhase doesn't change when the user returns from Safari.
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in
            refreshIfActive(.active)
        }
        #endif
    }

    private func refreshIfActive(_ phase: ScenePhase) {
        guard phase == .active else { return }
        // All windows share the result, even if this window closes during the query.
        Task { await appState.refresh(afterActivation: true) }
    }

    private func recoveryView(_ title: String, message: String) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title).font(.title)
            Text(message)
            Button("Retry") {
                Task { await appState.refresh() }
            }
        }
    }
}
