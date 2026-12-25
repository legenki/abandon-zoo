import SwiftUI

/// What the game is, in the player's language — the web's About text.
struct AboutView: View {
    @EnvironmentObject private var app: AppState
    @State private var marksOn = false

    var body: some View {
        PanelPage {
            EmptyView()
        } content: {
            HeroPanel(art: "folder", folder: .almost) {
                Text(app.meta.map { "v\($0.version) · macOS" } ?? "").font(.caption).foregroundStyle(.secondary)
                Text("Abandon Zoo").font(.system(size: 28, weight: .medium, design: .serif))
                HelpText(text: app.chrome("native"))
                HStack(spacing: 8) {
                    Link(app.chrome("source"), destination: URL(string: "https://github.com/legenki/abandon-zoo")!)
                    Link(app.chrome("web"), destination: URL(string: "https://legenki.github.io/abandon-zoo/")!)
                    Link(app.chrome("privacy"), destination: URL(string: "https://legenki.github.io/abandon-zoo/privacy.html")!)
                }
                .buttonStyle(PillStyle())
            }
            HStack(alignment: .top, spacing: 12) {
                fact(.decrypt, "realCrypto")
                fact(.explorer, "liveChain")
                fact(.cases, "nothingToSteal")
            }
            Card {
                SectionTitle(text: app.say(guide: "howTo"))
                HelpText(text: app.say(guide: "howToHelp"))
                Flow(spacing: 8) {
                    Button(app.say(guide: "film")) { app.guide = .film }
                    Button(app.say(guide: "training")) { app.guide = .training }
                    Button(app.say(guide: "marks")) {
                        app.markAgain()
                        marksOn = true
                    }
                    .disabled(marksOn)
                }
                if marksOn { HelpText(text: app.say(guide: "marksOn")) }
            }
            Card { NotifyToggle() }
            Card { StoryLines(lines: app.lexicon.about) }
            WaterNote(symbol: "lock", text: app.chrome("neverReal"))
            if let meta = app.meta {
                Card {
                    PairsView(rows: [
                        ["OPERATOR", meta.operator],
                        ["CLIENT", meta.client],
                        ["SEAL", meta.seal],
                        [app.chrome("mapData").uppercased(), "© OpenStreetMap contributors, ODbL 1.0"],
                        ["BUILD", "\(meta.version) (macOS)"],
                    ])
                }
            }
        }
    }

    private func fact(_ panel: Panel, _ key: String) -> some View {
        Card {
            PanelIcon(panel: panel, size: 22)
            Text(app.chrome(key)).font(.callout.weight(.semibold))
            HelpText(text: app.chrome("\(key)Help"))
        }
    }
}
