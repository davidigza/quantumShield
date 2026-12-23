# FacePilot · private iPhone experiment

Open [FacePilot.xcodeproj](FacePilot.xcodeproj) directly in Xcode. The project is isolated from Cargo, npm, WASM and the mobile Safari diagnostic. It uses SwiftUI, LocalAuthentication, Security and CryptoKit, with no external packages. The deployment target is iOS 17. Hardware support requires physical evidence.

## Run on a test iPhone

1. Open the FacePilot target in Signing & Capabilities. Select your own development team locally. Use a unique bundle identifier if needed. Keep that identity fixed across restarts. Keep signing changes private. Save the project and prepare the [private worksheet](#private-worksheet) before building.
2. Select the connected iPhone as the run destination and run the FacePilot scheme. Only proceed on a device already configured for development with a passcode and Face ID. Never change personal biometric or passcode settings to run tests.
3. On a clean install with no prior Keychain item, choose **Verificar con Face ID**. Expect an absent record. Choose **Crear registro** and authorize. A second creation must preserve the first item.
4. Choose **Verificar con Face ID** twice. Require a fresh Face ID interaction each time. Relaunch the app and repeat. Cancel a system prompt and confirm no success is displayed. Try backgrounding during a request. Previous success must disappear and late results must stay hidden even after returning to the foreground. New operations must wait for the OS call to finish. Verify the record again if a change was already submitted. If a prompt can be left pending, wait at least 60 seconds. Record an earlier OS cancellation separately.
5. Choose **Revocar registro**, confirm and cancel authentication. Verify that the item remains. Repeat revocation and authenticate. Verification after relaunch must show an absent item. Only explicit creation can provision a new fixture. Revoke the last test item before uninstalling. Do not rely on uninstall for deletion.

Record the date, model, iOS build, Xcode version, source revision, operation, prompt count and outcome privately. Record skipped cases. Exclude account names, device identifiers, biometric information, keys and screenshots of system prompts. On a dedicated lab device only, separately assess unsupported hardware, failed matches, lockout, attempted passcode fallback, re-enrollment invalidation and replacement device loss. Stop on any unexpected success. A stale inaccessible item may block creation. This pilot offers no reset or automatic recovery.

## Private worksheet

From the repository root, after local signing configuration, run the first two commands. Keep the printed path for the post-test check.

```sh
sheet=$(python3 -B pilots/ios/worksheet.py)
echo "$sheet"
```

Build and run without changing inputs. Edit the manual observations in that local Markdown file under ignored `target/face/`. Preserve its header. After testing in the same shell run `python3 -B pilots/ios/worksheet.py --check "$sheet"`. If the inputs changed, keep the old observations separate and start a fresh run. The tool writes a new private file on each creation and never sends results. Exclude the worksheet from commits.

The comparison covers the three Swift sources, Info.plist, Xcode project and shared scheme. Regenerate older worksheets without the Info.plist fingerprint before starting a new run. It works before the pilot has a commit. External build settings, actual signed binary, device identity and observations are outside this comparison. An empty worksheet can match. Run `python3 -B pilots/ios/test_worksheet.py` for offline regression checks.

## Scope and limitations

A single app-private generic-password item stores a synthetic random key and a sealed constant marker together. AES-GCM checks the fixture internally. Confidentiality depends on the Keychain item policy. No user plaintext input, key export interface, networking, SDK integration, remote identity, escrow, synchronization or hardware-only execution claim. Native process memory can contain key bytes, transient copies and marker data. Clearing selected buffers does not guarantee erasure.

Creation uses a new biometric-only Face ID evaluation and add-only insertion. The item requires [current enrollment](https://developer.apple.com/documentation/security/secaccesscontrolcreateflags/biometrycurrentset) and [device-only passcode protection](https://developer.apple.com/documentation/security/ksecattraccessiblewhenpasscodesetthisdeviceonly). Verification and revocation require the protected read itself with a [fresh context](https://developer.apple.com/documentation/security/ksecuseauthenticationcontext). Revocation deletes by returned persistent reference. The app serializes requests. Explicit cancellation, Swift task cancellation or timeout invalidates the context and suppresses late success until the single release or mutation submission point. An already submitted mutation cannot be recalled. The UI can wait for the OS call to return. Recheck state after interruption.

This is a single-record platform probe. The multi-account, revisioned [vault proposal](../../docs/vault-api.md), trusted rollback protection, cross-process transactions and production recovery remain outside it.

## Local checks

Run `sh pilots/ios/check.sh` from the repository root on a Mac with Xcode. This runs the fake-store lifecycle and worksheet tests, builds the unsigned iPhone and simulator apps and inspects the final property lists. It requires no device, signing team or simulator boot. The check expects an iPhone-only app targeting iOS 17 with a Face ID purpose and [one scene](https://developer.apple.com/documentation/bundleresources/information-property-list/uiapplicationscenemanifest/uiapplicationsupportsmultiplescenes). Each view owns its pending request, so multiple simultaneous scenes would permit separate operations against the same item. The host checks cannot establish Keychain policy enforcement.

The generated project is included. Only regenerate after project configuration or source membership changes using XcodeGen 2.46.0 in this directory.
