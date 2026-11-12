import SwiftUI

/// The window's toolbar: the block clock in the middle, the light, the
/// language, the block sound and the tools rail on the right — the controls
/// the web build keeps in its top strip.
struct AppToolbar: ToolbarContent {
    @EnvironmentObject private var app: AppState

    var body: some ToolbarContent {
        ToolbarItem(placement: .principal) {
            BlockPulse(clock: app.clock)
        }

        ToolbarItemGroup(placement: .primaryAction) {
            Picker(app.chrome("daylight"), selection: $app.daylight) {
                ForEach(DaylightMode.allCases) { mode in
                    Label(app.chrome(mode.rawValue), systemImage: mode.symbol)
                        .labelStyle(.iconOnly)
                        .help(app.chrome(mode.rawValue))
                        .tag(mode)
                }
            }
            .pickerStyle(.segmented)
            .help(app.chrome("daylight"))

            Menu {
                Picker(app.chrome("language"), selection: $app.lang) {
                    ForEach(["en", "ru", "es", "pt"], id: \.self) { code in
                        Text(app.meta?.endonyms[code] ?? code.uppercased()).tag(code)
                    }
                }
                .pickerStyle(.inline)
            } label: {
                Label(app.lang.uppercased(), systemImage: "globe")
                    .labelStyle(.titleAndIcon)
            }
            .help(app.chrome("language"))

            Toggle(isOn: $app.soundOn) {
                Label(app.chrome("sound"), systemImage: app.soundOn ? "bell.fill" : "bell.slash")
            }
            .toggleStyle(.button)
            .help(app.chrome("sound"))

            Button {
                app.showRail.toggle()
            } label: {
                Label(app.chrome("tools"), systemImage: "sidebar.trailing")
            }
            .help(app.chrome("toggleTools"))
        }
    }
}

/// `#964 238 · 4:12` — the last block and how long the chain has been quiet.
struct BlockPulse: View {
    @ObservedObject var clock: ChainClock
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        Button {
            app.open(.explorer)
        } label: {
            HStack(spacing: 7) {
                Circle()
                    .fill(clock.height == nil ? palette.muted : palette.ok)
                    .frame(width: 7, height: 7)
                    .scaleEffect(fresh ? 1.6 : 1)
                    .animation(.easeOut(duration: 0.6), value: fresh)
                if clock.height == nil {
                    Text(app.chrome("waitingChain"))
                        .foregroundStyle(.secondary)
                } else {
                    Text("#\(clock.heightText)")
                        .fontWeight(.semibold)
                    Text(clock.ageText)
                        .foregroundStyle(.secondary)
                }
            }
            .font(.callout.monospacedDigit())
            .padding(.horizontal, 10)
            .padding(.vertical, 3)
        }
        .buttonStyle(.plain)
        .help("\(app.chrome("lastBlock")) · \(app.desk.node) · \(app.desk.closed)/\(app.desk.total) · LOG \(app.desk.log)")
    }

    private var fresh: Bool { clock.now.timeIntervalSince(clock.landed) < 2 }
}
