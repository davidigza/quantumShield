import Foundation
import CryptoKit
import os

enum Action: Sendable { case enroll, verify, revoke }
enum Outcome: Sendable, Error, Equatable {
    case enrolled, verified, revoked, duplicate, unavailable, missing, denied
    case cancelled, expired, storage, invalid, busy
}

// One synthetic record. The entire fixture, including its random key, lives
// under the Keychain ACL. GCM checks a fixed marker, not a second trust boundary.
enum Fixture {
    private static let marker = Data("QuantumShield FacePilot v1".utf8)
    static func make() throws -> Data {
        let key = SymmetricKey(size: .bits256)
        guard let box = try AES.GCM.seal(marker, using: key).combined else { throw Outcome.invalid }
        return key.withUnsafeBytes { Data($0) } + box
    }

    static func verify(_ bytes: Data) throws {
        guard bytes.count == 32 + 12 + marker.count + 16 else { throw Outcome.invalid }
        let key = SymmetricKey(data: bytes.prefix(32))
        let box = try AES.GCM.SealedBox(combined: bytes.dropFirst(32))
        var opened = try AES.GCM.open(box, using: key)
        defer { opened.resetBytes(in: 0..<opened.count) }
        guard opened == marker else { throw Outcome.invalid }
    }
}

protocol Store: Sendable {
    func authorizeEnrollment() async throws
    func insert(_ bytes: Data) throws
    func read() throws -> (data: Data, reference: Data)
    func remove(_ reference: Data) throws
    func invalidate()
}

// Cancellation and expiry can win until the one-shot commit point.
// A submitted Keychain mutation is never reported as cancelled.
final class Request: Sendable {
    private enum Phase { case ready, pending, stopped(Outcome), committed }
    private let phase = OSAllocatedUnfairLock(initialState: Phase.ready)
    private let store: any Store
    let deadline: ContinuousClock.Instant

    init(_ store: any Store, now: ContinuousClock.Instant = .now) {
        self.store = store
        deadline = now + .seconds(60)
    }

    func cancel() {
        let stop = phase.withLock { state in
            switch state {
            case .pending, .ready:
                state = .stopped(.now >= deadline ? .expired : .cancelled)
                return true
            default: return false
            }
        }
        if stop { store.invalidate() }
    }

    private func advance(start: Bool) throws {
        try phase.withLock { state in
            if case .stopped(let reason) = state { throw reason }
            switch (state, start) {
            case (.ready, true), (.pending, false): break
            default: throw Outcome.busy
            }
            guard ContinuousClock.now < deadline else {
                state = .stopped(.expired)
                throw Outcome.expired
            }
            state = start ? .pending : .committed
        }
    }

    private func checkPending() throws {
        try phase.withLock { state in
            if case .stopped(let reason) = state { throw reason }
            guard ContinuousClock.now < deadline else { throw Outcome.expired }
        }
    }

    func run(_ action: Action) async -> Outcome {
        do { try advance(start: true) } catch { return error as? Outcome ?? .busy }
        return await withTaskCancellationHandler {
            await perform(action)
        } onCancel: {
            self.cancel()
        }
    }

    private func perform(_ action: Action) async -> Outcome {
        let timer = Task {
            try await Task.sleep(until: deadline, clock: .continuous)
            cancel()
        }
        defer {
            timer.cancel()
            store.invalidate()
        }
        do {
            try checkPending()
            switch action {
            case .enroll:
                try await store.authorizeEnrollment()
                try checkPending()
                var bytes = try Fixture.make()
                defer { bytes.resetBytes(in: 0..<bytes.count) }
                try advance(start: false)
                try store.insert(bytes)
                return .enrolled
            case .verify, .revoke:
                var item = try store.read()
                defer { item.data.resetBytes(in: 0..<item.data.count) }
                if action == .revoke {
                    try advance(start: false)
                    try store.remove(item.reference)
                    return .revoked
                }
                try checkPending()
                try Fixture.verify(item.data)
                try advance(start: false)
                return .verified
            }
        } catch {
            return phase.withLock { state in
                if case .stopped(let reason) = state { return reason }
                if case .pending = state, .now >= deadline { return .expired }
                state = .committed
                return error as? Outcome ?? .invalid
            }
        }
    }
}

// Keep the slot occupied until the OS call returns, even if a background
// transition has made the result irrelevant to the next foreground session.
struct Presentation {
    private(set) var active: Request?
    private(set) var result: Outcome?
    private var suppressed = false

    mutating func begin(_ request: Request) -> Bool {
        guard active == nil else { return false }
        result = nil
        suppressed = false
        active = request
        return true
    }

    mutating func background() {
        suppressed = true
        result = nil
        active?.cancel()
    }

    mutating func finish(_ request: Request, _ outcome: Outcome) {
        guard active === request else { return }
        active = nil
        if !suppressed { result = outcome }
    }
}
