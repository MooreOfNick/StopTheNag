// Draws the app icon, the in-app artwork and the website icons.
// Run from the repository root: swift scripts/make-icons.swift
import AppKit

let space = CGColorSpace(name: CGColorSpace.sRGB)!

func rgb(_ hex: Int) -> CGColor {
    CGColor(srgbRed: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255,
            blue: CGFloat(hex & 255) / 255, alpha: 1)
}

let white = rgb(0xFFFFFF)
let redTop = rgb(0xFF6259)
let red = rgb(0xD92D3A)

// All shapes are laid out on a 1024 x 1024 canvas.
let octagon: CGPath = {
    let path = CGMutablePath()
    for i in 0..<8 {
        let angle = CGFloat.pi / 8 + CGFloat(i) * .pi / 4
        let point = CGPoint(x: 512 + 390 * cos(angle), y: 512 + 390 * sin(angle))
        if i == 0 { path.move(to: point) } else { path.addLine(to: point) }
    }
    path.closeSubpath()
    return path
}()

let bubble: CGPath = {
    let body = CGPath(roundedRect: CGRect(x: 282, y: 372, width: 460, height: 280),
                      cornerWidth: 78, cornerHeight: 78, transform: nil)
    let tail = CGMutablePath()
    tail.move(to: CGPoint(x: 365, y: 382))
    tail.addLine(to: CGPoint(x: 346, y: 288))
    tail.addLine(to: CGPoint(x: 489, y: 382))
    tail.closeSubpath()
    return body.union(tail)
}()

let dots: CGPath = {
    let path = CGMutablePath()
    for dx in [-105, 0, 105] {
        path.addEllipse(in: CGRect(x: 512 + CGFloat(dx) - 34, y: 478, width: 68, height: 68))
    }
    return path
}()

func fill(_ context: CGContext, _ path: CGPath, _ color: CGColor) {
    context.addPath(path)
    context.setFillColor(color)
    context.fillPath()
}

func drawIcon(_ context: CGContext) {
    let gradient = CGGradient(colorsSpace: space, colors: [redTop, red] as CFArray, locations: nil)!
    context.drawLinearGradient(gradient, start: CGPoint(x: 512, y: 1024), end: CGPoint(x: 512, y: 0),
                               options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
    fill(context, octagon, white)
    fill(context, bubble, red)
    fill(context, dots, white)
}

func write(_ path: String, width: Int, height: Int, alpha: Bool, _ draw: (CGContext) -> Void) {
    let info = alpha ? CGImageAlphaInfo.premultipliedLast : CGImageAlphaInfo.noneSkipLast
    let context = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                            bytesPerRow: 0, space: space, bitmapInfo: info.rawValue)!
    context.interpolationQuality = .high
    draw(context)
    let data = NSBitmapImageRep(cgImage: context.makeImage()!).representation(using: .png, properties: [:])!
    try! data.write(to: URL(fileURLWithPath: path))
}

// iOS icons are square and opaque; the system rounds the corners.
func iOSIcon(_ path: String, _ size: Int) {
    write(path, width: size, height: size, alpha: false) { context in
        context.scaleBy(x: CGFloat(size) / 1024, y: CGFloat(size) / 1024)
        drawIcon(context)
    }
}

// macOS icons draw their own rounded rectangle, inset from the edges.
func macIcon(_ path: String, _ size: Int) {
    write(path, width: size, height: size, alpha: true) { context in
        context.scaleBy(x: CGFloat(size) / 1024, y: CGFloat(size) / 1024)
        context.addPath(CGPath(roundedRect: CGRect(x: 100, y: 100, width: 824, height: 824),
                               cornerWidth: 185, cornerHeight: 185, transform: nil))
        context.clip()
        context.translateBy(x: 100, y: 100)
        context.scaleBy(x: 824.0 / 1024, y: 824.0 / 1024)
        drawIcon(context)
    }
}

// Single-colour template images (the app tints them), 200 x 155 points.
func artwork(_ name: String, _ draw: @escaping (CGContext) -> Void) {
    for (suffix, scale) in [("", 1), ("@2x", 2), ("@3x", 3)] {
        write("Shared/Assets.xcassets/\(name).imageset/\(name)\(suffix).png",
              width: 200 * scale, height: 155 * scale, alpha: true) { context in
            context.scaleBy(x: CGFloat(scale), y: CGFloat(scale))
            draw(context)
        }
    }
}

let iconSet = "Shared/Assets.xcassets/AppIcon.appiconset"
for file in try! FileManager.default.contentsOfDirectory(atPath: iconSet) where file.hasSuffix(".png") {
    let path = "\(iconSet)/\(file)"
    let pixels = NSBitmapImageRep(data: try! Data(contentsOf: URL(fileURLWithPath: path)))!.pixelsWide
    if file.hasPrefix("macOS-") { macIcon(path, pixels) } else { iOSIcon(path, pixels) }
}

iOSIcon("docs/apple-touch-icon.png", 180)
macIcon("docs/favicon-32x32.png", 32)
macIcon("docs/favicon-16x16.png", 16)

// Enabled: the stop sign with the nag cut out of it.
artwork("Enabled") { context in
    context.translateBy(x: 100 - 512 * 0.21, y: 77.5 - 512 * 0.21)
    context.scaleBy(x: 0.21, y: 0.21)
    context.beginTransparencyLayer(auxiliaryInfo: nil)
    fill(context, octagon, rgb(0))
    context.setBlendMode(.clear)
    fill(context, bubble, rgb(0))
    context.setBlendMode(.normal)
    fill(context, dots, rgb(0))
    context.endTransparencyLayer()
}

// Disabled: the nag on the loose.
artwork("Disabled") { context in
    context.translateBy(x: 100 - 512 * 0.37, y: 77.5 - 470 * 0.37)
    context.scaleBy(x: 0.37, y: 0.37)
    context.beginTransparencyLayer(auxiliaryInfo: nil)
    fill(context, bubble, rgb(0))
    context.setBlendMode(.clear)
    fill(context, dots, rgb(0))
    context.endTransparencyLayer()
}
