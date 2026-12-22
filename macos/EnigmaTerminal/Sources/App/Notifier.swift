import Foundation
import UserNotifications

/// System notifications, on the player's terms: only once they are asked for,
/// only while the app is in the background, three a day at the most, and
/// nothing between ten at night and nine in the morning.
@MainActor
final class Notifier {
    static let shared = Notifier()
    nonisolated static let dailyLimit = 3
    private static let countKey = "enigma-terminal/mac/notified"

    func ask() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
    }

    /// Whether one more may be sent at `date`, given the day's count so far.
    nonisolated static func allowed(at date: Date, sent: Int, calendar: Calendar = .current) -> Bool {
        let hour = calendar.component(.hour, from: date)
        return hour >= 9 && hour < 22 && sent < dailyLimit
    }

    func post(_ beat: Beat, at date: Date = Date()) async {
        let day = Self.day(date)
        let saved = UserDefaults.standard.dictionary(forKey: Self.countKey) as? [String: Int]
        let sent = saved?[day] ?? 0
        guard Self.allowed(at: date, sent: sent), let line = beat.lines.first else { return }
        let content = UNMutableNotificationContent()
        content.title = beat.name
        content.body = line
        let request = UNNotificationRequest(identifier: "beat-\(beat.id)", content: content, trigger: nil)
        guard (try? await UNUserNotificationCenter.current().add(request)) != nil else { return }
        UserDefaults.standard.set([day: sent + 1], forKey: Self.countKey)
    }

    private static func day(_ date: Date) -> String {
        let parts = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return "\(parts.year ?? 0)-\(parts.month ?? 0)-\(parts.day ?? 0)"
    }
}
