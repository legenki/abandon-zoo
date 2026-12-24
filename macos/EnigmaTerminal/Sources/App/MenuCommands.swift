import SwiftUI

/// The menu bar: a Go menu with every page under the web's keys, and the
/// light and language under View.
struct MenuCommands: Commands {
    @ObservedObject var app: AppState

    var body: some Commands {
        SidebarCommands()
        InspectorCommands()

        CommandGroup(replacing: .newItem) {}

        CommandMenu(app.chrome("go")) {
            ForEach(Panel.Section.allCases, id: \.self) { section in
                Section(section.title(app.lang)) {
                    ForEach(section.panels) { panel in
                        Button(panel.label(app.lang)) { app.open(panel) }
                            .keyboardShortcut(KeyEquivalent(panel.key), modifiers: panel.modifiers)
                    }
                }
            }
        }

        // There is no help book; this is what help there is.
        CommandGroup(replacing: .help) {
            Button(app.say(guide: "film")) { app.guide = .film }
            Button(app.say(guide: "training")) { app.guide = .training }
        }

        CommandGroup(after: .sidebar) {
            Picker(app.chrome("daylight"), selection: $app.daylight) {
                ForEach(DaylightMode.allCases) { mode in
                    Text(app.chrome(mode.rawValue)).tag(mode)
                }
            }
            Picker(app.chrome("language"), selection: $app.lang) {
                ForEach(Panel.languages, id: \.self) { code in
                    Text(app.meta?.endonyms[code] ?? code.uppercased()).tag(code)
                }
            }
            Toggle(app.chrome("sound"), isOn: $app.soundOn)
            Divider()
        }
    }
}
