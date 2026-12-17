import SwiftUI

@main
struct StopTheNagApp: App {
    #if os(macOS)
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    #endif

    @StateObject private var appState = AppState()

    var body: some Scene {
        #if os(macOS)
        WindowGroup {
            ContentView()
                .environmentObject(appState)
                .frame(
                    minWidth: 320,
                    idealWidth: 350,
                    maxWidth: 500,
                    minHeight: 440,
                    idealHeight: 460,
                    maxHeight: 600
                )
                .background(Color.appBackgroundColor.ignoresSafeArea())
        }
        .commands {
            // Disable "New Window" command
            CommandGroup(replacing: CommandGroupPlacement.newItem) {}
        }
        .windowStyle(HiddenTitleBarWindowStyle())
        #else
        WindowGroup {
            ZStack {
                Color.appBackgroundColor.ignoresSafeArea()
                ContentView()
                    .environmentObject(appState)
            }
        }
        #endif
    }
}
