import SwiftUI

@main
struct EnigmaTerminalApp: App {
    @StateObject private var app = AppState()

    var body: some Scene {
        // One window: the desk is one desk, and two windows over the same
        // save would only argue with each other.
        Window("Enigma Terminal", id: "main") {
            ContentView()
                .environmentObject(app)
        }
        .defaultSize(width: 1240, height: 820)
        .windowToolbarStyle(.unified)
        .commands { MenuCommands(app: app) }

        Settings {
            SettingsView()
                .environmentObject(app)
                .environment(\.palette, app.palette)
                .preferredColorScheme(app.palette.isDark ? .dark : .light)
        }
    }
}

/// ⌘, — the three things the player can set.
struct SettingsView: View {
    @EnvironmentObject private var app: AppState

    var body: some View {
        Form {
            Picker(app.chrome("language"), selection: $app.lang) {
                ForEach(["en", "ru", "es", "pt"], id: \.self) { code in
                    Text(app.meta?.endonyms[code] ?? code.uppercased()).tag(code)
                }
            }
            Picker(app.chrome("daylight"), selection: $app.daylight) {
                ForEach(DaylightMode.allCases) { mode in
                    Label(app.chrome(mode.rawValue), systemImage: mode.symbol).tag(mode)
                }
            }
            .pickerStyle(.inline)
            Text(app.chrome("liveHelp"))
                .font(.callout)
                .foregroundStyle(.secondary)
            Toggle(app.chrome("sound"), isOn: $app.soundOn)
            Text(app.chrome("soundHelp"))
                .font(.callout)
                .foregroundStyle(.secondary)
            NotifyToggle()
        }
        .formStyle(.grouped)
        .frame(width: 420)
        .fixedSize()
    }
}
