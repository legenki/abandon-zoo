import SwiftUI

// The app's own drawings: sixteen page glyphs and the folder.
//
// Every glyph is built the same way — a layer of silt behind, a graphite shape
// in front, one terracotta point — so the set reads as one hand, by day and by
// night. The outlines are the design file's, as SVG path data.

/// Which of the palette's colours a layer takes.
enum Ink {
    case silt, siltDeep, glyph, accent, paper

    func colour(_ palette: Palette) -> Color {
        switch self {
        case .silt: return palette.silt
        case .siltDeep: return palette.siltDeep
        case .glyph: return palette.glyph
        case .accent: return palette.accent
        case .paper: return palette.paper
        }
    }
}

struct Layer {
    let fill: Ink?
    let path: Path
    let stroke: Ink?
    let width: CGFloat

    init(_ fill: Ink?, _ data: String, stroke: Ink? = nil, width: CGFloat = 0) {
        self.fill = fill
        self.path = Path(svg: data)
        self.stroke = stroke
        self.width = width
    }
}

/// How far a folder is open.
enum FolderState: String, Codable, Hashable {
    case locked, new, started, almost, closed
}

enum Glyphs {
    static let panels: [Panel: [Layer]] = [
        .desk: [
            Layer(.silt, "M17 3H7C5.34 3 4 4.34 4 6V13C4 14.66 5.34 16 7 16H17C18.66 16 20 14.66 20 13V6C20 4.34 18.66 3 17 3Z"),
            Layer(.glyph, "M2 13H22V17C22 18.06 21.58 19.08 20.83 19.83C20.08 20.58 19.06 21 18 21H6C4.94 21 3.92 20.58 3.17 19.83C2.42 19.08 2 18.06 2 17V13Z"),
            Layer(.accent, "M12 10.4C13.05 10.4 13.9 9.55 13.9 8.5C13.9 7.45 13.05 6.6 12 6.6C10.95 6.6 10.1 7.45 10.1 8.5C10.1 9.55 10.95 10.4 12 10.4Z"),
        ],
        .line: [
            Layer(.silt, "M18 3H12C9.79 3 8 4.79 8 7V10C8 12.21 9.79 14 12 14H18C20.21 14 22 12.21 22 10V7C22 4.79 20.21 3 18 3Z"),
            Layer(.glyph, "M6 8H12C13.06 8 14.08 8.42 14.83 9.17C15.58 9.92 16 10.94 16 12V14C16 15.06 15.58 16.08 14.83 16.83C14.08 17.58 13.06 18 12 18H9L5 21.5V18C4.12 17.77 3.34 17.25 2.8 16.53C2.25 15.8 1.97 14.91 2 14V12C2 10.94 2.42 9.92 3.17 9.17C3.92 8.42 4.94 8 6 8Z"),
            Layer(.accent, "M9 14.7C9.94 14.7 10.7 13.94 10.7 13C10.7 12.06 9.94 11.3 9 11.3C8.06 11.3 7.3 12.06 7.3 13C7.3 13.94 8.06 14.7 9 14.7Z"),
        ],
        .city: [
            Layer(.silt, "M5.5 3H10.5C11.88 3 13 4.12 13 5.5V18.5C13 19.88 11.88 21 10.5 21H5.5C4.12 21 3 19.88 3 18.5V5.5C3 4.12 4.12 3 5.5 3Z"),
            Layer(.glyph, "M11.5 9H18.5C19.88 9 21 10.12 21 11.5V18.5C21 19.88 19.88 21 18.5 21H11.5C10.12 21 9 19.88 9 18.5V11.5C9 10.12 10.12 9 11.5 9Z"),
            Layer(.accent, "M14.1 13.3H15.9C16.34 13.3 16.7 13.66 16.7 14.1V15.9C16.7 16.34 16.34 16.7 15.9 16.7H14.1C13.66 16.7 13.3 16.34 13.3 15.9V14.1C13.3 13.66 13.66 13.3 14.1 13.3Z"),
        ],
        .games: [
            Layer(.silt, "M13.5 2H11.5C10.12 2 9 3.12 9 4.5V19.5C9 20.88 10.12 22 11.5 22H13.5C14.88 22 16 20.88 16 19.5V4.5C16 3.12 14.88 2 13.5 2Z"),
            Layer(.glyph, "M19.5 9H4.5C3.12 9 2 10.12 2 11.5V13.5C2 14.88 3.12 16 4.5 16H19.5C20.88 16 22 14.88 22 13.5V11.5C22 10.12 20.88 9 19.5 9Z"),
            Layer(.accent, "M12.5 14.4C13.55 14.4 14.4 13.55 14.4 12.5C14.4 11.45 13.55 10.6 12.5 10.6C11.45 10.6 10.6 11.45 10.6 12.5C10.6 13.55 11.45 14.4 12.5 14.4Z"),
        ],
        .cases: [
            Layer(.silt, "M4 6C4 5.47 4.21 4.96 4.59 4.59C4.96 4.21 5.47 4 6 4H10L12 6H18C18.53 6 19.04 6.21 19.41 6.59C19.79 6.96 20 7.47 20 8V18H4V6Z"),
            Layer(.glyph, "M2.3 11.6C2.22 11.35 2.2 11.09 2.24 10.83C2.28 10.58 2.39 10.34 2.55 10.13C2.7 9.92 2.91 9.76 3.15 9.65C3.38 9.54 3.64 9.49 3.9 9.5H17.6C18.02 9.5 18.44 9.64 18.78 9.89C19.12 10.14 19.37 10.5 19.5 10.9L21.7 17.9C21.78 18.14 21.8 18.39 21.76 18.64C21.72 18.89 21.63 19.13 21.48 19.33C21.34 19.53 21.14 19.7 20.92 19.82C20.7 19.93 20.45 20 20.2 20H6.4C5.98 20 5.56 19.86 5.22 19.61C4.88 19.36 4.63 19 4.5 18.6L2.3 11.6Z"),
            Layer(.accent, "M12 16.3C12.83 16.3 13.5 15.63 13.5 14.8C13.5 13.97 12.83 13.3 12 13.3C11.17 13.3 10.5 13.97 10.5 14.8C10.5 15.63 11.17 16.3 12 16.3Z"),
        ],
        .board: [
            Layer(.silt, "M18.5 3H15.5C14.12 3 13 4.12 13 5.5V8.5C13 9.88 14.12 11 15.5 11H18.5C19.88 11 21 9.88 21 8.5V5.5C21 4.12 19.88 3 18.5 3Z"),
            Layer(.silt, "M8.5 13H5.5C4.12 13 3 14.12 3 15.5V18.5C3 19.88 4.12 21 5.5 21H8.5C9.88 21 11 19.88 11 18.5V15.5C11 14.12 9.88 13 8.5 13Z"),
            Layer(.glyph, "M8.5 3H5.5C4.12 3 3 4.12 3 5.5V8.5C3 9.88 4.12 11 5.5 11H8.5C9.88 11 11 9.88 11 8.5V5.5C11 4.12 9.88 3 8.5 3Z"),
            Layer(.glyph, "M18.5 13H15.5C14.12 13 13 14.12 13 15.5V18.5C13 19.88 14.12 21 15.5 21H18.5C19.88 21 21 19.88 21 18.5V15.5C21 14.12 19.88 13 18.5 13Z"),
            Layer(.accent, "M17 8.7C17.94 8.7 18.7 7.94 18.7 7C18.7 6.06 17.94 5.3 17 5.3C16.06 5.3 15.3 6.06 15.3 7C15.3 7.94 16.06 8.7 17 8.7Z"),
        ],
        .acta: [
            Layer(.silt, "M14.5 2H6.5C5.12 2 4 3.12 4 4.5V18.5C4 19.88 5.12 21 6.5 21H14.5C15.88 21 17 19.88 17 18.5V4.5C17 3.12 15.88 2 14.5 2Z"),
            Layer(.glyph, "M15.3 9H14.7C13.48 9 12.5 9.98 12.5 11.2V13.3C12.5 14.52 13.48 15.5 14.7 15.5H15.3C16.52 15.5 17.5 14.52 17.5 13.3V11.2C17.5 9.98 16.52 9 15.3 9Z"),
            Layer(.glyph, "M19 14.5H11C9.9 14.5 9 15.4 9 16.5V17.5C9 18.6 9.9 19.5 11 19.5H19C20.1 19.5 21 18.6 21 17.5V16.5C21 15.4 20.1 14.5 19 14.5Z"),
            Layer(.accent, "M8.3 8.6C9.18 8.6 9.9 7.88 9.9 7C9.9 6.12 9.18 5.4 8.3 5.4C7.42 5.4 6.7 6.12 6.7 7C6.7 7.88 7.42 8.6 8.3 8.6Z"),
        ],
        .terminal: [
            Layer(.silt, "M19 3H9C7.34 3 6 4.34 6 6V13C6 14.66 7.34 16 9 16H19C20.66 16 22 14.66 22 13V6C22 4.34 20.66 3 19 3Z"),
            Layer(.glyph, "M16 7H5C3.34 7 2 8.34 2 10V18C2 19.66 3.34 21 5 21H16C17.66 21 19 19.66 19 18V10C19 8.34 17.66 7 16 7Z"),
            Layer(.accent, "M9.9 15.2H6.6C5.99 15.2 5.5 15.69 5.5 16.3C5.5 16.91 5.99 17.4 6.6 17.4H9.9C10.51 17.4 11 16.91 11 16.3C11 15.69 10.51 15.2 9.9 15.2Z"),
        ],
        .decrypt: [
            Layer(.silt, "M8.5 15C12.09 15 15 12.09 15 8.5C15 4.91 12.09 2 8.5 2C4.91 2 2 4.91 2 8.5C2 12.09 4.91 15 8.5 15Z"),
            Layer(.glyph, "M12.6 10.4L21 18.8V21.5H17V19H14.5V16.5H12.5L10.4 13L12.6 10.4Z"),
            Layer(.accent, "M7.6 9.4C8.59 9.4 9.4 8.59 9.4 7.6C9.4 6.61 8.59 5.8 7.6 5.8C6.61 5.8 5.8 6.61 5.8 7.6C5.8 8.59 6.61 9.4 7.6 9.4Z"),
        ],
        .ledger: [
            Layer(.silt, "M15.3 15.1C18.83 15.1 21.7 12.23 21.7 8.7C21.7 5.17 18.83 2.3 15.3 2.3C11.77 2.3 8.9 5.17 8.9 8.7C8.9 12.23 11.77 15.1 15.3 15.1Z"),
            Layer(.glyph, "M9 21.3C12.87 21.3 16 18.17 16 14.3C16 10.43 12.87 7.3 9 7.3C5.13 7.3 2 10.43 2 14.3C2 18.17 5.13 21.3 9 21.3Z"),
            Layer(.accent, "M9 16.3C10.1 16.3 11 15.4 11 14.3C11 13.2 10.1 12.3 9 12.3C7.9 12.3 7 13.2 7 14.3C7 15.4 7.9 16.3 9 16.3Z"),
        ],
        .explorer: [
            Layer(.silt, "M18.5 2.5H14C12.34 2.5 11 3.84 11 5.5V10C11 11.66 12.34 13 14 13H18.5C20.16 13 21.5 11.66 21.5 10V5.5C21.5 3.84 20.16 2.5 18.5 2.5Z"),
            Layer(.glyph, "M11.5 9.5H5.5C3.84 9.5 2.5 10.84 2.5 12.5V18.5C2.5 20.16 3.84 21.5 5.5 21.5H11.5C13.16 21.5 14.5 20.16 14.5 18.5V12.5C14.5 10.84 13.16 9.5 11.5 9.5Z"),
            Layer(.accent, "M8.5 17.4C9.55 17.4 10.4 16.55 10.4 15.5C10.4 14.45 9.55 13.6 8.5 13.6C7.45 13.6 6.6 14.45 6.6 15.5C6.6 16.55 7.45 17.4 8.5 17.4Z"),
        ],
        .random: [
            Layer(.silt, "M17.9 2.5H11.6C9.61 2.5 8 4.11 8 6.1V12.4C8 14.39 9.61 16 11.6 16H17.9C19.89 16 21.5 14.39 21.5 12.4V6.1C21.5 4.11 19.89 2.5 17.9 2.5Z"),
            Layer(.glyph, "M12.4 8H6.1C4.11 8 2.5 9.61 2.5 11.6V17.9C2.5 19.89 4.11 21.5 6.1 21.5H12.4C14.39 21.5 16 19.89 16 17.9V11.6C16 9.61 14.39 8 12.4 8Z"),
            Layer(.accent, "M6.7 13.6C7.47 13.6 8.1 12.97 8.1 12.2C8.1 11.43 7.47 10.8 6.7 10.8C5.93 10.8 5.3 11.43 5.3 12.2C5.3 12.97 5.93 13.6 6.7 13.6Z"),
            Layer(.accent, "M11.8 18.7C12.57 18.7 13.2 18.07 13.2 17.3C13.2 16.53 12.57 15.9 11.8 15.9C11.03 15.9 10.4 16.53 10.4 17.3C10.4 18.07 11.03 18.7 11.8 18.7Z"),
        ],
        .forge: [
            Layer(.silt, "M7 12L4 21.5L8 20.3L10 22.5L12 17L14 22.5L16 20.3L20 21.5L17 12H7Z"),
            Layer(.glyph, "M12 15.4C15.7 15.4 18.7 12.4 18.7 8.7C18.7 5 15.7 2 12 2C8.3 2 5.3 5 5.3 8.7C5.3 12.4 8.3 15.4 12 15.4Z"),
            Layer(.accent, "M12 10.7C13.1 10.7 14 9.8 14 8.7C14 7.6 13.1 6.7 12 6.7C10.9 6.7 10 7.6 10 8.7C10 9.8 10.9 10.7 12 10.7Z"),
        ],
        .archive: [
            Layer(.silt, "M17.6 3H6.4C5.07 3 4 4.07 4 5.4V9.6C4 10.93 5.07 12 6.4 12H17.6C18.93 12 20 10.93 20 9.6V5.4C20 4.07 18.93 3 17.6 3Z"),
            Layer(.glyph, "M18.5 8H5.5C3.84 8 2.5 9.34 2.5 11V18C2.5 19.66 3.84 21 5.5 21H18.5C20.16 21 21.5 19.66 21.5 18V11C21.5 9.34 20.16 8 18.5 8Z"),
            Layer(.accent, "M13.7 12.6H10.3C9.69 12.6 9.2 13.09 9.2 13.7C9.2 14.31 9.69 14.8 10.3 14.8H13.7C14.31 14.8 14.8 14.31 14.8 13.7C14.8 13.09 14.31 12.6 13.7 12.6Z"),
        ],
        .journal: [
            Layer(.silt, "M18 3H10C8.34 3 7 4.34 7 6V18C7 19.66 8.34 21 10 21H18C19.66 21 21 19.66 21 18V6C21 4.34 19.66 3 18 3Z"),
            Layer(.glyph, "M14 3H6C4.34 3 3 4.34 3 6V18C3 19.66 4.34 21 6 21H14C15.66 21 17 19.66 17 18V6C17 4.34 15.66 3 14 3Z"),
            Layer(.accent, "M10.5 3H13.3V11L11.9 9.7L10.5 11V3Z"),
        ],
        .about: [
            Layer(.silt, "M14.5 16.5C18.37 16.5 21.5 13.37 21.5 9.5C21.5 5.63 18.37 2.5 14.5 2.5C10.63 2.5 7.5 5.63 7.5 9.5C7.5 13.37 10.63 16.5 14.5 16.5Z"),
            Layer(.glyph, "M10 21.3C14.42 21.3 18 17.72 18 13.3C18 8.88 14.42 5.3 10 5.3C5.58 5.3 2 8.88 2 13.3C2 17.72 5.58 21.3 10 21.3Z"),
            Layer(.accent, "M10 11.3C10.77 11.3 11.4 10.67 11.4 9.9C11.4 9.13 10.77 8.5 10 8.5C9.23 8.5 8.6 9.13 8.6 9.9C8.6 10.67 9.23 11.3 10 11.3Z"),
            Layer(.accent, "M11.1 13.5C11.1 12.89 10.61 12.4 10 12.4C9.39 12.4 8.9 12.89 8.9 13.5V16.3C8.9 16.91 9.39 17.4 10 17.4C10.61 17.4 11.1 16.91 11.1 16.3V13.5Z"),
        ],
    ]

    static let folders: [FolderState: [Layer]] = [
        .locked: [
            Layer(.silt, "M20 22C20 20.41 20.63 18.88 21.76 17.76C22.88 16.63 24.41 16 26 16H48L56 24H96C97.59 24 99.12 24.63 100.24 25.76C101.37 26.88 102 28.41 102 30V88H20V22Z"),
            Layer(.glyph, "M24 38H100C101.43 37.98 102.82 38.47 103.92 39.39C105.03 40.31 105.76 41.59 106 43V88C106 89.59 105.37 91.12 104.24 92.24C103.12 93.37 101.59 94 100 94H24C22.41 94 20.88 93.37 19.76 92.24C18.63 91.12 18 89.59 18 88V44C18 42.41 18.63 40.88 19.76 39.76C20.88 38.63 22.41 38 24 38Z"),
            Layer(nil, "M61 16V94M18 66H106", stroke: .siltDeep, width: 2.2),
            Layer(.silt, "M61 72C64.31 72 67 69.31 67 66C67 62.69 64.31 60 61 60C57.69 60 55 62.69 55 66C55 69.31 57.69 72 61 72Z"),
        ],
        .new: [
            Layer(.silt, "M20 22C20 20.41 20.63 18.88 21.76 17.76C22.88 16.63 24.41 16 26 16H48L56 24H96C97.59 24 99.12 24.63 100.24 25.76C101.37 26.88 102 28.41 102 30V88H20V22Z"),
            Layer(.paper, "M87.37 28.12L29.45 31.16C27.79 31.25 26.52 32.66 26.61 34.31L29.44 88.24C29.52 89.89 30.93 91.16 32.59 91.08L90.51 88.04C92.16 87.95 93.44 86.54 93.35 84.89L90.52 30.96C90.44 29.31 89.02 28.04 87.37 28.12Z", stroke: .silt, width: 0.8),
            Layer(.glyph, "M22.08 40.4H98.08C99.54 40.33 100.98 40.8 102.12 41.73C103.27 42.65 104.03 43.95 104.27 45.4L106 88C106 89.59 105.37 91.12 104.24 92.24C103.12 93.37 101.59 94 100 94H24C22.41 94 20.88 93.37 19.76 92.24C18.63 91.12 18 89.59 18 88L16.08 46.4C16.08 44.81 16.71 43.28 17.84 42.16C18.96 41.03 20.49 40.4 22.08 40.4Z"),
            Layer(nil, "M59.85 40.4V94", stroke: .silt, width: 1.6),
            Layer(.accent, "M60.14 67C62.68 67 64.74 64.94 64.74 62.4C64.74 59.86 62.68 57.8 60.14 57.8C57.6 57.8 55.54 59.86 55.54 62.4C55.54 64.94 57.6 67 60.14 67Z"),
        ],
        .started: [
            Layer(.silt, "M20 22C20 20.41 20.63 18.88 21.76 17.76C22.88 16.63 24.41 16 26 16H48L56 24H96C97.59 24 99.12 24.63 100.24 25.76C101.37 26.88 102 28.41 102 30V88H20V22Z"),
            Layer(.paper, "M87.18 24.53L29.26 27.56C27.61 27.65 26.33 29.06 26.42 30.72L29.25 84.64C29.33 86.3 30.75 87.57 32.4 87.48L90.32 84.45C91.98 84.36 93.25 82.95 93.16 81.29L90.33 27.37C90.25 25.71 88.84 24.44 87.18 24.53Z", stroke: .silt, width: 0.8),
            Layer(.paper, "M91.61 22.67L35.61 23.25C33.96 23.27 32.63 24.63 32.65 26.28L33.21 80.28C33.23 81.94 34.59 83.27 36.24 83.25L92.24 82.66C93.9 82.65 95.22 81.29 95.21 79.63L94.64 25.64C94.62 23.98 93.27 22.65 91.61 22.67Z", stroke: .silt, width: 0.8),
            Layer(.glyph, "M16.8 47H92.8C94.35 46.79 95.92 47.2 97.18 48.13C98.43 49.07 99.27 50.45 99.52 52L106 88C106 89.59 105.37 91.12 104.24 92.24C103.12 93.37 101.59 94 100 94H24C22.41 94 20.88 93.37 19.76 92.24C18.63 91.12 18 89.59 18 88L10.8 53C10.8 51.41 11.43 49.88 12.56 48.76C13.68 47.63 15.21 47 16.8 47Z"),
            Layer(.accent, "M57.76 71.6C60.3 71.6 62.36 69.54 62.36 67C62.36 64.46 60.3 62.4 57.76 62.4C55.22 62.4 53.16 64.46 53.16 67C53.16 69.54 55.22 71.6 57.76 71.6Z"),
        ],
        .almost: [
            Layer(.silt, "M20 22C20 20.41 20.63 18.88 21.76 17.76C22.88 16.63 24.41 16 26 16H48L56 24H96C97.59 24 99.12 24.63 100.24 25.76C101.37 26.88 102 28.41 102 30V88H20V22Z"),
            Layer(.paper, "M86.92 19.54L29 22.57C27.34 22.66 26.07 24.07 26.16 25.72L28.99 79.65C29.07 81.3 30.48 82.58 32.14 82.49L90.06 79.45C91.71 79.37 92.98 77.96 92.9 76.3L90.07 22.37C89.99 20.72 88.57 19.45 86.92 19.54Z", stroke: .silt, width: 0.8),
            Layer(.paper, "M91.56 17.67L35.56 18.25C33.9 18.27 32.58 19.63 32.59 21.28L33.16 75.28C33.18 76.94 34.53 78.27 36.19 78.25L92.19 77.66C93.84 77.65 95.17 76.29 95.16 74.63L94.59 20.64C94.57 18.98 93.22 17.65 91.56 17.67Z", stroke: .silt, width: 0.8),
            Layer(.paper, "M96.4 16.12L42.42 14.43C40.77 14.37 39.38 15.67 39.33 17.33L37.63 71.3C37.58 72.96 38.88 74.34 40.54 74.4L94.51 76.09C96.17 76.14 97.55 74.84 97.6 73.19L99.3 19.21C99.35 17.56 98.05 16.17 96.4 16.12Z", stroke: .silt, width: 0.8),
            Layer(.glyph, "M10.4 55H86.4C87.21 54.8 88.06 54.78 88.89 54.93C89.71 55.08 90.5 55.4 91.19 55.87C91.88 56.34 92.47 56.95 92.91 57.66C93.36 58.37 93.64 59.17 93.76 60L106 88C106 89.59 105.37 91.12 104.24 92.24C103.12 93.37 101.59 94 100 94H24C22.41 94 20.88 93.37 19.76 92.24C18.63 91.12 18 89.59 18 88L4.4 61C4.4 59.41 5.03 57.88 6.16 56.76C7.28 55.63 8.81 55 10.4 55Z"),
            Layer(.accent, "M54.88 76.6C57.42 76.6 59.48 74.54 59.48 72C59.48 69.46 57.42 67.4 54.88 67.4C52.34 67.4 50.28 69.46 50.28 72C50.28 74.54 52.34 76.6 54.88 76.6Z"),
        ],
        .closed: [
            Layer(.silt, "M20 22C20 20.41 20.63 18.88 21.76 17.76C22.88 16.63 24.41 16 26 16H48L56 24H96C97.59 24 99.12 24.63 100.24 25.76C101.37 26.88 102 28.41 102 30V88H20V22Z"),
            Layer(.glyph, "M24 38H100C101.43 37.98 102.82 38.47 103.92 39.39C105.03 40.31 105.76 41.59 106 43V88C106 89.59 105.37 91.12 104.24 92.24C103.12 93.37 101.59 94 100 94H24C22.41 94 20.88 93.37 19.76 92.24C18.63 91.12 18 89.59 18 88V44C18 42.41 18.63 40.88 19.76 39.76C20.88 38.63 22.41 38 24 38Z"),
            Layer(.accent, "M61 78C67.63 78 73 72.63 73 66C73 59.37 67.63 54 61 54C54.37 54 49 59.37 49 66C49 72.63 54.37 78 61 78Z"),
            Layer(nil, "M55.5 66L59.5 70L67 62", stroke: .paper, width: 2.6),
        ],
    ]
}

extension Path {
    /// The subset of SVG path data the design file exports: absolute M, L, H,
    /// V, C and Z.
    init(svg data: String) {
        self.init()
        var numbers: [CGFloat] = []
        var command: Character = " "
        var token = ""
        var at = CGPoint.zero

        func flush() {
            if let value = Double(token) { numbers.append(CGFloat(value)) }
            token = ""
        }
        func take(_ count: Int) -> [CGFloat]? {
            guard numbers.count >= count else { return nil }
            defer { numbers.removeFirst(count) }
            return Array(numbers.prefix(count))
        }
        func run() {
            switch command {
            case "M":
                if let n = take(2) { at = CGPoint(x: n[0], y: n[1]); move(to: at) }
            case "L":
                while let n = take(2) { at = CGPoint(x: n[0], y: n[1]); addLine(to: at) }
            case "H":
                while let n = take(1) { at.x = n[0]; addLine(to: at) }
            case "V":
                while let n = take(1) { at.y = n[0]; addLine(to: at) }
            case "C":
                while let n = take(6) {
                    at = CGPoint(x: n[4], y: n[5])
                    addCurve(to: at, control1: CGPoint(x: n[0], y: n[1]), control2: CGPoint(x: n[2], y: n[3]))
                }
            case "Z":
                closeSubpath()
            default:
                break
            }
            numbers.removeAll()
        }
        for character in data {
            if character.isLetter {
                flush()
                run()
                command = character
            } else if character == " " || character == "," {
                flush()
            } else {
                token.append(character)
            }
        }
        flush()
        run()
    }
}

/// Layers on their own artboard, fitted to whatever frame they are given.
struct LayerArt: View {
    let layers: [Layer]
    let board: CGSize
    @Environment(\.palette) private var palette

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width / board.width, size.height / board.height)
            context.translateBy(x: (size.width - board.width * scale) / 2, y: (size.height - board.height * scale) / 2)
            context.scaleBy(x: scale, y: scale)
            for layer in layers {
                if let fill = layer.fill {
                    context.fill(layer.path, with: .color(fill.colour(palette)))
                }
                if let stroke = layer.stroke {
                    context.stroke(
                        layer.path,
                        with: .color(stroke.colour(palette)),
                        style: StrokeStyle(lineWidth: layer.width, lineCap: .round, lineJoin: .round)
                    )
                }
            }
        }
        .accessibilityHidden(true)
    }
}

/// A page's glyph.
struct PanelIcon: View {
    let panel: Panel
    var size: CGFloat = 20

    var body: some View {
        LayerArt(layers: Glyphs.panels[panel] ?? [], board: CGSize(width: 24, height: 24))
            .frame(width: size, height: size)
    }
}

/// The folder: tied shut, new, ajar, nearly there, sealed. It leans open a
/// little further under the pointer, the way a folder would.
struct FolderView: View {
    let state: FolderState
    var width: CGFloat = 60

    var body: some View {
        LayerArt(layers: Glyphs.folders[state] ?? [], board: CGSize(width: 120, height: 100))
            .frame(width: width, height: width * 100 / 120)
    }
}
