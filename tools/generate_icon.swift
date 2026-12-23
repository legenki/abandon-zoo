import AppKit
import SwiftUI

// The app icon: the two Os of ZOO as a pair of eyes, half under water, looking
// askance at the first window. Colours are the brand's, taken from the game's
// own art.
//
// Nothing below 64 px is written. macOS puts a 16 or 32 px picture inside a grey
// tile, whatever its shape; without one it scales the 64 px picture down and
// keeps the icon whole.

func color(_ hex: UInt32) -> CGColor {
    CGColor(srgbRed: CGFloat((hex >> 16) & 0xff) / 255,
            green: CGFloat((hex >> 8) & 0xff) / 255,
            blue: CGFloat(hex & 0xff) / 255,
            alpha: 1)
}

let night: UInt32 = 0x15110F
let water: UInt32 = 0x23312F
let paper: UInt32 = 0xF2EDE3
let clay: UInt32 = 0xD97757

/// Apple's icon grid: an 824 pt tile on a 1024 pt canvas.
func tile(_ size: Int) -> CGRect {
    let inset = CGFloat(size) * 100 / 1024
    return CGRect(x: 0, y: 0, width: size, height: size).insetBy(dx: inset, dy: inset)
}

/// The eyes on a 512 grid, from the top left.
func drawEyes(_ fill: (CGFloat, CGFloat, CGFloat, CGFloat, CGColor) -> Void) {
    let u: CGFloat = 23
    let left = (512 - 19 * u) / 2
    let top: CGFloat = 118
    let surface = top + 8 * u
    for x in [left, left + 10 * u] {
        // The blocks overlap, so no hairline shows where they meet.
        fill(x + u, top, 7 * u, 2 * u, color(paper))
        fill(x, top + u, 9 * u, u, color(paper))
        fill(x, top + u, 2 * u, 7 * u, color(paper))
        fill(x + 7 * u, top + u, 2 * u, 7 * u, color(paper))
        fill(x + 2 * u, top + 2 * u, 3 * u, 3 * u, color(clay))
    }
    fill(0, surface, 512, 512 - surface, color(water))
    for x in [left, left + 10 * u] {
        fill(x + u, surface + 0.5 * u, 7 * u, 0.75 * u, color(paper))
        fill(x - 0.4 * u, surface + 2 * u, 5 * u, 0.6 * u, color(paper))
        fill(x + 6 * u, surface + 2 * u, 3.2 * u, 0.6 * u, color(paper))
        fill(x + 2 * u, surface + 3.4 * u, 3 * u, 0.6 * u, color(clay))
        fill(x + 2.6 * u, surface + 4.7 * u, 2.4 * u, 0.45 * u, color(clay))
    }
}

func savePNG(size: Int, path: String) throws {
    guard let space = CGColorSpace(name: CGColorSpace.sRGB),
          let ctx = CGContext(data: nil, width: size, height: size,
                              bitsPerComponent: 8, bytesPerRow: 0, space: space,
                              bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else {
        fatalError("Failed to create a \(size) px canvas")
    }
    // Drawn from the top left, like the design.
    ctx.translateBy(x: 0, y: CGFloat(size))
    ctx.scaleBy(x: 1, y: -1)

    let area = tile(size)
    let shape = RoundedRectangle(cornerRadius: area.width * 0.225, style: .continuous)
    ctx.addPath(shape.path(in: area).cgPath)
    ctx.clip()
    ctx.setFillColor(color(night))
    ctx.fill(area)

    ctx.translateBy(x: area.minX, y: area.minY)
    ctx.scaleBy(x: area.width / 512, y: area.height / 512)
    drawEyes { x, y, w, h, c in
        ctx.setFillColor(c)
        ctx.fill(CGRect(x: x, y: y, width: w, height: h))
    }

    guard let image = ctx.makeImage(),
          let png = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:]) else {
        fatalError("Failed to convert to PNG")
    }
    try png.write(to: URL(fileURLWithPath: path))
}

let fileManager = FileManager.default
let iconsetDir = "/tmp/AppIcon.iconset"
try? fileManager.removeItem(atPath: iconsetDir)
try fileManager.createDirectory(atPath: iconsetDir, withIntermediateDirectories: true)

let specs: [(String, Int)] = [
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024)
]

for (filename, size) in specs {
    try savePNG(size: size, path: (iconsetDir as NSString).appendingPathComponent(filename))
}

print("Iconset created at \(iconsetDir)")
