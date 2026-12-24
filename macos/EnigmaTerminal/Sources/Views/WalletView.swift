import SwiftUI

/// What a phrase opens: its sigil, the derivation grid with each address's
/// sigil, and — folded away — the seed and the master key. The web's
/// `derivationTable`, shared by Decrypt, the Randomizer and the case files.
struct WalletView: View {
    let wallet: Wallet
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var keysOpen = false

    var body: some View {
        VStack(alignment: .leading, spacing: Metrics.section) {
            HStack(spacing: 12) {
                SigilView(seed: wallet.sigil, size: 44)
                VStack(alignment: .leading, spacing: 2) {
                    Text(app.t("sigilOfPhrase"))
                        .font(.callout)
                        .foregroundStyle(.secondary)
                    Text(wallet.primary)
                        .font(.callout.monospaced())
                        .textSelection(.enabled)
                    Text("\(app.say("passPrint")): \(wallet.fingerprint)")
                        .font(.caption.monospaced())
                        .foregroundStyle(.secondary)
                        .textSelection(.enabled)
                }
            }

            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("derivation"))
                VStack(spacing: 0) {
                    ForEach(Array(wallet.addresses.enumerated()), id: \.element.id) { index, entry in
                        if index > 0 { Divider().overlay(palette.line) }
                        addressRow(entry)
                    }
                }
                .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            }

            DisclosureGroup(isExpanded: $keysOpen) {
                VStack(alignment: .leading, spacing: 10) {
                    Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: 16, verticalSpacing: 10) {
                        SecretRow(label: "BIP39 SEED", value: wallet.seed)
                        SecretRow(label: "MASTER XPRV", value: wallet.masterXprv)
                    }
                    PairsView(rows: wallet.addresses.map { ["PUBKEY m/\($0.purpose)'", $0.publicKey] })
                    HelpText(text: app.t("rootKeyWarning"))
                }
                .padding(.top, 8)
            } label: {
                Text(app.t("keysAndSeed"))
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
        }
    }

    private func addressRow(_ entry: WalletAddress) -> some View {
        HStack(alignment: .center, spacing: 12) {
            SigilView(seed: entry.sigil, size: 30)
            VStack(alignment: .leading, spacing: 3) {
                HStack(spacing: 6) {
                    Text(entry.label)
                        .font(.callout.weight(.medium))
                    Text(entry.path)
                        .font(.caption.monospaced())
                        .foregroundStyle(.secondary)
                }
                Text(entry.address)
                    .font(.callout.monospaced())
                    .textSelection(.enabled)
                    .lineLimit(1)
                    .truncationMode(.middle)
            }
            Spacer(minLength: 8)
            CopyButton(value: entry.address)
                .labelStyle(.iconOnly)
            Button {
                app.queryBalance(entry.address)
            } label: {
                Image(systemName: "bitcoinsign")
            }
            .help(app.t("syncOne"))
        }
        .controlSize(.small)
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
    }
}
