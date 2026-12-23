import Foundation
import os

// No Keychain, LocalAuthentication or device access on the build host.
final class Fake: Store, Sendable {
    struct State {
        var record: Data?
        var failure: Outcome?
        var failMutation = false
        var invalidated = false
        var wait = false
        var entered = false
    }
    let state = OSAllocatedUnfairLock(initialState: State())
    func invalidate() { state.withLock { $0.invalidated = true } }
    func authorizeEnrollment() async throws {
        if let failure = state.withLock({ $0.failure }) { throw failure }
        state.withLock { $0.entered = true }
        while state.withLock({ $0.wait && !$0.invalidated }) {
            await Task.yield()
        }
    }
    func read() throws -> (data: Data, reference: Data) {
        let bytes = try state.withLock { s in
            if let error = s.failure { throw error }
            guard let record = s.record else { throw Outcome.missing }
            s.entered = true
            return record
        }
        // Simulate a provider returning successful data after cancellation.
        while state.withLock({ $0.wait && !$0.invalidated }) {
            Thread.sleep(forTimeInterval: 0.001)
        }
        return (bytes, Data([1]))
    }
    func insert(_ bytes: Data) throws {
        try state.withLock { s in
            if s.failMutation { throw Outcome.storage }
            guard s.record == nil else { throw Outcome.duplicate }
            s.record = bytes
        }
    }
    func remove(_ reference: Data) throws {
        precondition(reference == Data([1]))
        try state.withLock { s in
            if s.failMutation { throw Outcome.storage }
            s.record = nil
        }
    }
}

@main
struct HostTests {
    static func main() async throws {
        let fake = Fake()
        func expect(_ actual: Outcome, _ expected: Outcome, line: Int = #line) {
            precondition(actual == expected, "Unexpected outcome on line \(line)")
        }
        func run(_ action: Action) async -> Outcome {
            fake.state.withLock { $0.invalidated = false }
            return await Request(fake).run(action)
        }
        expect(await run(.verify), .missing)
        for error in [Outcome.unavailable, .denied, .cancelled] {
            fake.state.withLock { $0.failure = error }
            expect(await run(.enroll), error)
            precondition(fake.state.withLock { $0.record == nil })
        }
        fake.state.withLock { $0.failure = nil }
        expect(await run(.enroll), .enrolled)
        let original = fake.state.withLock { $0.record! }
        expect(await run(.enroll), .duplicate)
        expect(await run(.verify), .verified)
        for error in [Outcome.unavailable, .denied, .cancelled, .missing] {
            fake.state.withLock { $0.failure = error }
            expect(await run(.verify), error)
            expect(await run(.revoke), error)
            precondition(fake.state.withLock { $0.record == original })
        }
        fake.state.withLock { $0.failure = nil; $0.failMutation = true }
        expect(await run(.revoke), .storage)
        fake.state.withLock { $0.failMutation = false }
        for i in original.indices {
            fake.state.withLock { $0.record = original; $0.record![i] ^= 1 }
            expect(await run(.verify), .invalid)
        }
        enum Stop { case explicit, task, deadline }
        for action in [Action.enroll, .verify, .revoke] {
            for reason in [Stop.explicit, .task, .deadline] {
                let expiry = reason == .deadline
                let before = action == .enroll ? nil : original
                fake.state.withLock { $0 = Fake.State(record: before, wait: true) }
                let request = Request(fake, now: .now - .milliseconds(expiry ? 59500 : 0))
                let task = Task.detached { await request.run(action) }
                let limit = ContinuousClock.now + .seconds(2)
                while !fake.state.withLock({ $0.entered }) {
                    precondition(ContinuousClock.now < limit)
                    try await Task.sleep(for: .milliseconds(1))
                }
                expect(await request.run(.verify), .busy)
                switch reason {
                case .explicit: request.cancel()
                case .task: task.cancel()
                case .deadline: break
                }
                expect(await task.value, expiry ? .expired : .cancelled)
                precondition(fake.state.withLock { $0.record == before && $0.invalidated })
            }
        }
        fake.state.withLock { $0.wait = false }
        var ui = Presentation()
        let old = Request(fake)
        let next = Request(fake)
        precondition(ui.begin(old))
        let completed = await old.run(.verify)
        expect(completed, .verified)
        ui.background()
        precondition(!ui.begin(next))
        ui.finish(old, completed)
        precondition(ui.result == nil && ui.begin(next))
        ui.finish(old, .verified)
        precondition(ui.active === next && ui.result == nil)
        ui.finish(next, await next.run(.verify))
        precondition(ui.result == .verified)
        ui.background()
        precondition(ui.result == nil)
        expect(await run(.revoke), .revoked)
        expect(await run(.verify), .missing)
        expect(await run(.enroll), .enrolled)
        precondition(fake.state.withLock { $0.record != original })
        print("Synthetic lifecycle, late completion and \(original.count) modified records passed")
    }
}
