import AppKit
import Carbon.HIToolbox
import SwiftUI

/// The Latin letter on a key, whatever layout is on.
///
/// The words are English, but the player's keyboard need not be: under a
/// Russian layout the key marked I sends "ш", and a board that only takes
/// a–z would look dead. The letter is read off the last Latin layout the
/// player used, so AZERTY and Dvorak hands keep their own places.
@MainActor
enum LatinKey {
    static func letter(_ press: KeyPress) -> String? {
        if let typed = latin(press.characters) { return typed }
        guard let event = NSApp.currentEvent, event.type == .keyDown else { return nil }
        return latin(translate(event.keyCode))
    }

    private static func latin(_ text: String) -> String? {
        let letter = text.lowercased()
        return letter.count == 1 && letter.allSatisfy { $0.isASCII && $0.isLetter } ? letter : nil
    }

    private static func translate(_ code: UInt16) -> String {
        guard let source = TISCopyCurrentASCIICapableKeyboardLayoutInputSource()?.takeRetainedValue(),
              let property = TISGetInputSourceProperty(source, kTISPropertyUnicodeKeyLayoutData) else { return "" }
        let data = Unmanaged<CFData>.fromOpaque(property).takeUnretainedValue() as Data
        var dead: UInt32 = 0
        var length = 0
        var characters = [UniChar](repeating: 0, count: 4)
        let status = data.withUnsafeBytes { bytes -> OSStatus in
            guard let layout = bytes.bindMemory(to: UCKeyboardLayout.self).baseAddress else { return OSStatus(paramErr) }
            return UCKeyTranslate(layout, code, UInt16(kUCKeyActionDown), 0, UInt32(LMGetKbdType()),
                                  OptionBits(kUCKeyTranslateNoDeadKeysMask), &dead, characters.count, &length, &characters)
        }
        return status == noErr ? String(utf16CodeUnits: characters, count: length) : ""
    }
}
