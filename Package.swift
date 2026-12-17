// swift-tools-version: 5.7
import PackageDescription

// Exercise the same model and extension handler as both Xcode app targets.
let package = Package(
    name: "StopTheNagTests",
    platforms: [.macOS(.v12)],
    targets: [
        .target(name: "BlockerCore", path: "Shared",
                exclude: ["Assets.xcassets", "Extensions", "Views", "StopTheNagApp.swift"]),
        .testTarget(name: "BlockerTests", dependencies: ["BlockerCore"], path: "Tests/Native")
    ]
)
