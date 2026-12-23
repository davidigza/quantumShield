import Foundation
import LocalAuthentication
import Security

// A single request owns this context. Only invalidate can race its one worker.
final class FaceStore: Store, @unchecked Sendable {
    private let context = LAContext()
    private var identity: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "org.quantumshield.FacePilot.v1",
         kSecAttrAccount as String: "synthetic",
         kSecAttrSynchronizable as String: false]
    }

    init(_ action: Action) {
        context.localizedFallbackTitle = ""
        context.localizedReason = switch action {
        case .enroll: "Crear la prueba local"
        case .verify: "Verificar el registro de prueba"
        case .revoke: "Revocar el registro de prueba"
        }
    }

    func invalidate() { context.invalidate() }

    private func checkFaceID() throws {
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil),
              context.biometryType == .faceID else { throw Outcome.unavailable }
    }

    func authorizeEnrollment() async throws {
        try checkFaceID()
        do {
            guard try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,
                                                    localizedReason: context.localizedReason)
            else { throw Outcome.denied }
        } catch let error as LAError {
            switch error.code {
            case .userCancel, .systemCancel, .appCancel: throw Outcome.cancelled
            default: throw Outcome.denied
            }
        }
    }

    private func requireSuccess(_ status: OSStatus) throws {
        switch status {
        case errSecSuccess: return
        case errSecDuplicateItem: throw Outcome.duplicate
        case errSecItemNotFound: throw Outcome.missing
        case errSecUserCanceled: throw Outcome.cancelled
        case errSecAuthFailed: throw Outcome.denied
        case errSecInteractionNotAllowed, errSecNotAvailable: throw Outcome.unavailable
        default: throw Outcome.storage
        }
    }

    func insert(_ bytes: Data) throws {
        guard let acl = SecAccessControlCreateWithFlags(nil,
            kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet, nil)
        else { throw Outcome.unavailable }
        var query = identity
        query[kSecAttrAccessControl as String] = acl
        query[kSecValueData as String] = bytes
        try requireSuccess(SecItemAdd(query as CFDictionary, nil))
    }

    func read() throws -> (data: Data, reference: Data) {
        try checkFaceID()
        var query = identity
        query[kSecUseAuthenticationContext as String] = context
        query[kSecReturnData as String] = true
        query[kSecReturnPersistentRef as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        try requireSuccess(SecItemCopyMatching(query as CFDictionary, &result))
        guard let item = result as? [String: Any],
              let data = item[kSecValueData as String] as? Data,
              let ref = item[kSecValuePersistentRef as String] as? Data, !ref.isEmpty
        else { throw Outcome.invalid }
        return (data, ref)
    }

    func remove(_ reference: Data) throws {
        let query: [String: Any] = [kSecValuePersistentRef as String: reference,
                                    kSecUseAuthenticationContext as String: context]
        try requireSuccess(SecItemDelete(query as CFDictionary))
    }
}
