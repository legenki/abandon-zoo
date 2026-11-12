import AppKit
import SwiftUI

/// What the game is, in the player's language — the web's About text.
struct AboutView: View {
    @EnvironmentObject private var app: AppState

    var body: some View {
        PanelPage {
            PanelHeader(panel: .about, title: "ENIGMA TERMINAL", subtitle: app.meta.map { "v\($0.version)" })
        } content: {
            HStack(alignment: .top, spacing: Metrics.section) {
                Image(nsImage: NSApp.applicationIconImage)
                    .resizable()
                    .frame(width: 88, height: 88)
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(Array(app.lexicon.about.enumerated()), id: \.offset) { _, line in
                        Text(line)
                            .fixedSize(horizontal: false, vertical: true)
                            .textSelection(.enabled)
                    }
                }
            }
            HelpText(text: app.chrome("native"))
            if let meta = app.meta {
                Card {
                    PairsView(rows: [
                        ["OPERATOR", meta.operator],
                        ["CLIENT", meta.client],
                        ["SEAL", meta.seal],
                        ["BUILD", "\(meta.version) (macOS)"],
                    ])
                }
            }
            HStack {
                Link(destination: URL(string: "https://github.com/legenki/enigma-terminal")!) {
                    Label(app.chrome("source"), systemImage: "chevron.left.forwardslash.chevron.right")
                }
                Link(destination: URL(string: "https://legenki.github.io/enigma-terminal/")!) {
                    Label(app.chrome("web"), systemImage: "globe")
                }
            }
            .buttonStyle(.bordered)
        }
    }
}
