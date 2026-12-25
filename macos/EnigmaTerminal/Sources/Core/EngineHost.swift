import AppKit
import CommonCrypto
import Foundation
import JavaScriptCore
import Security

/// What can go wrong between Swift and the game core.
enum EngineError: LocalizedError {
    case unavailable(String)
    case script(String)

    var errorDescription: String? {
        switch self {
        case .unavailable(let message), .script(let message):
            return message
        }
    }
}

/// Hosts the web build's game core in JavaScriptCore.
///
/// The bundle (`enigma_engine.js`) is the same campaign, contracts board, Acta,
/// journal and terminal engine the browser runs. What a browser would provide —
/// timers, `fetch`, `localStorage`, Web Workers — is answered here by native
/// functions, so the modules run unmodified. Every touch of the context
/// happens on `queue`; events the core emits are delivered on the main queue.
final class EngineHost: @unchecked Sendable {
    static let shared = EngineHost()

    let queue = DispatchQueue(label: "com.enigmaterminal.engine", qos: .userInitiated)

    private var context: JSContext?
    private var bridge: JSValue?
    private var tasks: [Int: URLSessionDataTask] = [:]
    private var workers: [Int: ForgeWorker] = [:]
    private let epoch = ProcessInfo.processInfo.systemUptime
    private let listenerLock = NSLock()
    private var listener: (@MainActor (String, Data) -> Void)?
    private(set) var failure: String?

    private let session: URLSession = {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 20
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.httpAdditionalHeaders = ["User-Agent": "EnigmaTerminal-macOS"]
        return URLSession(configuration: config)
    }()

    /// The forge worker's script, read once and shared by every worker thread.
    private lazy var workerSource: String? = {
        guard let url = Self.resource("enigma_forge_worker", "js") else { return nil }
        return try? String(contentsOf: url, encoding: .utf8)
    }()

    private init() {
        queue.sync { self.boot() }
    }

    /// Where engine events go. Set once, from the main actor, before the
    /// clock is started.
    func setListener(_ handler: @escaping @MainActor (String, Data) -> Void) {
        listenerLock.withLock { listener = handler }
    }

    // MARK: - Calling the bridge

    /// Calls `EnigmaBridge.call(name, args)` and answers its JSON.
    func call(_ name: String, _ args: [Any]) async throws -> Data {
        let payload: String
        do {
            payload = String(decoding: try JSONSerialization.data(withJSONObject: args), as: UTF8.self)
        } catch {
            throw EngineError.script("Bad arguments for \(name)")
        }
        return try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Data, Error>) in
            queue.async {
                guard let context = self.context, let bridge = self.bridge else {
                    continuation.resume(throwing: EngineError.unavailable(self.failure ?? "Engine unavailable"))
                    return
                }
                guard let result = bridge.invokeMethod("call", withArguments: [name, payload]) else {
                    continuation.resume(throwing: EngineError.script("\(name) returned nothing"))
                    return
                }
                if result.isString {
                    continuation.resume(with: Self.unwrap(result.toString()))
                    return
                }
                let once = Once(continuation)
                let resolved: @convention(block) (JSValue) -> Void = { value in
                    once.resume(Self.unwrap(value.toString()))
                }
                let rejected: @convention(block) (JSValue) -> Void = { value in
                    once.resume(.failure(EngineError.script(value.toString() ?? "rejected")))
                }
                result.invokeMethod("then", withArguments: [
                    JSValue(object: resolved, in: context) as Any,
                    JSValue(object: rejected, in: context) as Any,
                ])
            }
        }
    }

    private static func unwrap(_ text: String?) -> Result<Data, Error> {
        guard let text else { return .failure(EngineError.script("Empty answer")) }
        let data = Data(text.utf8)
        if text.hasPrefix("{\"__error\""),
           let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
           let message = object["__error"] as? String {
            return .failure(EngineError.script(message))
        }
        return .success(data)
    }

    /// Resumes a continuation exactly once, whichever callback fires.
    private final class Once: @unchecked Sendable {
        private var continuation: CheckedContinuation<Data, Error>?
        private let lock = NSLock()
        init(_ continuation: CheckedContinuation<Data, Error>) { self.continuation = continuation }
        func resume(_ result: Result<Data, Error>) {
            let pending: CheckedContinuation<Data, Error>? = lock.withLock {
                defer { continuation = nil }
                return continuation
            }
            pending?.resume(with: result)
        }
    }

    // MARK: - Boot

    private func boot() {
        guard let machine = JSVirtualMachine(), let context = JSContext(virtualMachine: machine) else {
            failure = "JavaScriptCore is unavailable"
            return
        }
        context.name = "Enigma Engine"
        context.exceptionHandler = { _, exception in
            let message = exception?.toString() ?? "unknown"
            let stack = exception?.objectForKeyedSubscript("stack")?.toString() ?? ""
            NSLog("[engine] uncaught: %@\n%@", message, stack)
        }
        install(into: context)
        guard let url = Self.resource("enigma_engine", "js"),
              let source = try? String(contentsOf: url, encoding: .utf8) else {
            failure = "enigma_engine.js is missing from the app bundle"
            return
        }
        context.evaluateScript(source, withSourceURL: url)
        let bridge = context.objectForKeyedSubscript("EnigmaBridge")
        guard let bridge, bridge.isObject else {
            failure = "The game core failed to load"
            return
        }
        self.context = context
        self.bridge = bridge
    }

    private func invoke(_ function: String, _ arguments: [Any]) {
        guard let context else { return }
        context.globalObject.invokeMethod(function, withArguments: arguments)
    }

    // MARK: - Natives

    private func install(into context: JSContext) {
        func define(_ name: String, _ value: Any) {
            context.setObject(value, forKeyedSubscript: name as NSString)
        }

        let log: @convention(block) (String, String) -> Void = { level, message in
            if level == "error" || level == "warn" { NSLog("[engine:%@] %@", level, message) }
        }
        define("__nativeLog", log)

        let epoch = self.epoch
        let now: @convention(block) () -> Double = {
            (ProcessInfo.processInfo.systemUptime - epoch) * 1000
        }
        define("__nativeNow", now)

        let timer: @convention(block) (Int, Double) -> Void = { [unowned self] id, ms in
            self.queue.asyncAfter(deadline: .now() + .milliseconds(Int(max(0, ms).rounded()))) {
                self.invoke("__fireTimer", [id])
            }
        }
        define("__nativeTimer", timer)

        define("__nativeRandom", Natives.random)

        let storageGet: @convention(block) (String) -> String? = { key in
            UserDefaults.standard.string(forKey: key)
        }
        let storageSet: @convention(block) (String, String) -> Void = { key, value in
            UserDefaults.standard.set(value, forKey: key)
        }
        let storageRemove: @convention(block) (String) -> Void = { key in
            UserDefaults.standard.removeObject(forKey: key)
        }
        define("__nativeStorageGet", storageGet)
        define("__nativeStorageSet", storageSet)
        define("__nativeStorageRemove", storageRemove)

        let fetch: @convention(block) (Int, String, String, String) -> Void = { [unowned self] id, url, method, headers in
            self.fetch(id: id, url: url, method: method, headers: headers)
        }
        let cancel: @convention(block) (Int) -> Void = { [unowned self] id in
            self.tasks.removeValue(forKey: id)?.cancel()
        }
        define("__nativeFetch", fetch)
        define("__nativeFetchCancel", cancel)

        let emit: @convention(block) (String, String) -> Void = { [unowned self] channel, json in
            let data = Data(json.utf8)
            let handler = self.listenerLock.withLock { self.listener }
            guard let handler else { return }
            DispatchQueue.main.async {
                MainActor.assumeIsolated { handler(channel, data) }
            }
        }
        define("__nativeEmit", emit)

        let copy: @convention(block) (String) -> Void = { text in
            DispatchQueue.main.async {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(text, forType: .string)
            }
        }
        define("__nativeCopy", copy)

        let open: @convention(block) (String) -> Void = { text in
            guard let url = URL(string: text), url.scheme == "https" else { return }
            DispatchQueue.main.async { NSWorkspace.shared.open(url) }
        }
        define("__nativeOpen", open)

        let spawn: @convention(block) (Int) -> Void = { [unowned self] id in
            guard let source = self.workerSource else { return }
            self.workers[id] = ForgeWorker(id: id, source: source) { [weak self] json in
                guard let self else { return }
                self.queue.async {
                    guard self.workers[id] != nil else { return }
                    self.invoke("__workerMessage", [id, json])
                }
            }
        }
        let post: @convention(block) (Int, String) -> Void = { [unowned self] id, json in
            self.workers[id]?.post(json)
        }
        let terminate: @convention(block) (Int) -> Void = { [unowned self] id in
            self.workers.removeValue(forKey: id)?.terminate()
        }
        define("__nativeWorkerSpawn", spawn)
        define("__nativeWorkerPost", post)
        define("__nativeWorkerTerminate", terminate)

        define("__nativeCores", ProcessInfo.processInfo.activeProcessorCount)
    }

    private func fetch(id: Int, url: String, method: String, headers: String) {
        let done: (Int, String, Any) -> Void = { status, body, failure in
            self.invoke("__fetchDone", [id, status, body, failure])
        }
        if url.hasPrefix("enigma-resource:") {
            let path = String(url.dropFirst("enigma-resource:".count))
            queue.async {
                if let file = Self.webResource(path), let text = try? String(contentsOf: file, encoding: .utf8) {
                    done(200, text, NSNull())
                } else {
                    done(404, "", NSNull())
                }
            }
            return
        }
        guard let target = URL(string: url), target.scheme == "https" else {
            queue.async { done(0, "", "Refused: \(url)") }
            return
        }
        var request = URLRequest(url: target)
        request.httpMethod = method
        if let data = headers.data(using: .utf8),
           let fields = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
            for (field, value) in fields { request.setValue("\(value)", forHTTPHeaderField: field) }
        }
        let task = session.dataTask(with: request) { [weak self] data, response, error in
            guard let self else { return }
            self.queue.async {
                guard self.tasks.removeValue(forKey: id) != nil else { return }
                if let error {
                    done(0, "", error.localizedDescription)
                    return
                }
                let status = (response as? HTTPURLResponse)?.statusCode ?? 0
                let body = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
                done(status, body, NSNull())
            }
        }
        tasks[id] = task
        task.resume()
    }

    // MARK: - Resources

    /// A resource from the app bundle, or from the repository when the app is
    /// run straight out of a build tree.
    static func resource(_ name: String, _ ext: String) -> URL? {
        Bundle.main.url(forResource: name, withExtension: ext) ?? checkout("macos/EnigmaTerminal/Resources/\(name).\(ext)")
    }

    /// A file the web build fetches by path, e.g. `docs/data/contracts.json`.
    static func webResource(_ path: String) -> URL? {
        guard !path.contains("..") else { return nil }
        if let base = Bundle.main.resourceURL {
            let bundled = base.appendingPathComponent("web").appendingPathComponent(path)
            if FileManager.default.fileExists(atPath: bundled.path) { return bundled }
        }
        return checkout(path)
    }

    /// A file of the repository, for an app run out of its build tree. The store
    /// build has everything with it, and may not look outside.
    private static func checkout(_ path: String) -> URL? {
        #if APPSTORE
        return nil
        #else
        let root = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent() // Core
            .deletingLastPathComponent() // Sources
            .deletingLastPathComponent() // EnigmaTerminal
            .deletingLastPathComponent() // macos
            .deletingLastPathComponent() // repository
        let local = root.appendingPathComponent(path)
        return FileManager.default.fileExists(atPath: local.path) ? local : nil
        #endif
    }
}

/// Native helpers shared by the engine and its workers.
enum Natives {
    static let random: @convention(block) (Int) -> [NSNumber] = { count in
        var bytes = [UInt8](repeating: 0, count: max(0, count))
        if !bytes.isEmpty {
            let status = SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes)
            precondition(status == errSecSuccess, "system randomness unavailable")
        }
        return bytes.map { NSNumber(value: $0) }
    }

    static func bytes(_ value: JSValue) -> [UInt8] {
        (value.toArray() ?? []).map { ($0 as? NSNumber)?.uint8Value ?? 0 }
    }

    /// PBKDF2-HMAC-SHA512, as WebCrypto's deriveBits computes it.
    static func pbkdf2(password: [UInt8], salt: [UInt8], rounds: Int, length: Int) -> [UInt8] {
        var out = [UInt8](repeating: 0, count: length)
        let status = password.withUnsafeBytes { pw in
            CCKeyDerivationPBKDF(
                CCPBKDFAlgorithm(kCCPBKDF2),
                pw.bindMemory(to: CChar.self).baseAddress, password.count,
                salt, salt.count,
                CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA512),
                UInt32(rounds),
                &out, length
            )
        }
        precondition(status == kCCSuccess, "PBKDF2 failed")
        return out
    }
}

/// One Nameforge searcher: a thread with its own VM running the web worker.
final class ForgeWorker: @unchecked Sendable {
    let id: Int
    private let queue: DispatchQueue
    private var context: JSContext?
    private let lock = NSLock()
    private var cancelled = false
    private let onMessage: (String) -> Void

    init(id: Int, source: String, onMessage: @escaping (String) -> Void) {
        self.id = id
        self.onMessage = onMessage
        self.queue = DispatchQueue(label: "com.enigmaterminal.forge.\(id)", qos: .utility)
        queue.async { self.boot(source) }
    }

    private var isCancelled: Bool { lock.withLock { cancelled } }

    private func boot(_ source: String) {
        guard !isCancelled, let machine = JSVirtualMachine(), let context = JSContext(virtualMachine: machine) else { return }
        func define(_ name: String, _ value: Any) {
            context.setObject(value, forKeyedSubscript: name as NSString)
        }
        let log: @convention(block) (String) -> Void = { message in NSLog("[forge] %@", message) }
        define("__nativeLog", log)
        let start = ProcessInfo.processInfo.systemUptime
        let now: @convention(block) () -> Double = { (ProcessInfo.processInfo.systemUptime - start) * 1000 }
        define("__nativeNow", now)
        let timer: @convention(block) (Int, Double) -> Void = { [weak self] timerID, ms in
            guard let self else { return }
            self.queue.asyncAfter(deadline: .now() + .milliseconds(Int(max(0, ms).rounded()))) { [weak self] in
                guard let self, !self.isCancelled else { return }
                self.context?.globalObject.invokeMethod("__fireTimer", withArguments: [timerID])
            }
        }
        define("__nativeTimer", timer)
        let utf8: @convention(block) (String) -> [NSNumber] = { text in
            Array(text.utf8).map { NSNumber(value: $0) }
        }
        define("__nativeUtf8", utf8)
        define("__nativeRandom", Natives.random)
        let pbkdf2: @convention(block) (JSValue, JSValue, Int, Int) -> [NSNumber] = { password, salt, rounds, length in
            Natives.pbkdf2(password: Natives.bytes(password), salt: Natives.bytes(salt), rounds: rounds, length: length)
                .map { NSNumber(value: $0) }
        }
        define("__nativePbkdf2", pbkdf2)
        let post: @convention(block) (String) -> Void = { [weak self] json in
            guard let self, !self.isCancelled else { return }
            self.onMessage(json)
        }
        define("__nativePost", post)
        context.exceptionHandler = { _, exception in
            NSLog("[forge] uncaught: %@", exception?.toString() ?? "unknown")
        }
        context.evaluateScript(source)
        self.context = context
    }

    func post(_ json: String) {
        queue.async {
            guard !self.isCancelled, let context = self.context else { return }
            context.globalObject.invokeMethod("__deliver", withArguments: [json])
        }
    }

    func terminate() {
        lock.withLock { cancelled = true }
        // Dropping the context breaks the cycle between it and the natives
        // that capture this worker; the queue runs it after any batch in flight.
        queue.async { self.context = nil }
    }
}
