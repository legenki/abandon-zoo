import SwiftUI

/// The pages, in three groups, each with its icon — and under them the desk:
/// how much of the caseload is closed, and who is signed in.
struct SidebarView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    private var selection: Binding<Panel?> {
        Binding(get: { app.panel }, set: { if let panel = $0 { app.open(panel) } })
    }

    var body: some View {
        List(selection: selection) {
            ForEach(Panel.Section.allCases, id: \.self) { section in
                Section(section.title(app.lang)) {
                    ForEach(section.panels) { panel in
                        row(panel)
                    }
                }
            }
        }
        .listStyle(.sidebar)
        .safeAreaInset(edge: .bottom, spacing: 0) { footer }
    }

    private func row(_ panel: Panel) -> some View {
        Label {
            Text(panel.label(app.lang))
        } icon: {
            PanelIcon(panel: panel, size: 20)
        }
        .badge(badge(for: panel))
        .tag(panel)
        .help("\(panel.label(app.lang)) — \(shortcut(panel))")
    }

    private func badge(for panel: Panel) -> Text? {
        switch panel {
        case .cases: return Text(verbatim: "\(app.desk.campaignClosed)/\(app.desk.campaignTotal)")
        case .journal: return app.desk.log > 0 ? Text(verbatim: "\(app.desk.log)") : nil
        default: return nil
        }
    }

    private func shortcut(_ panel: Panel) -> String {
        (panel.modifiers.contains(.option) ? "⌥⌘" : "⌘") + String(panel.key).uppercased()
    }

    private var footer: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(verbatim: "\(app.desk.closed)/\(app.desk.total) \(app.t("closedCount"))")
                    .font(.caption.monospacedDigit())
                Spacer()
                Text(verbatim: "\(app.desk.percent)%")
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(.secondary)
            }
            MeterBar(share: Double(app.desk.percent) / 100)
            Text("\(app.chrome("operator").uppercased()) \(app.desk.operator)")
                .font(.caption2.monospaced())
                .foregroundStyle(.secondary)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .overlay(alignment: .top) {
            Rectangle()
                .fill(Color(nsColor: .separatorColor))
                .frame(height: 1)
                .padding(.horizontal, 12)
        }
    }
}
