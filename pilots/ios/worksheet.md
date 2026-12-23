## Manual observations

Use one copy per physical test configuration. Leave skipped cases marked untested.
Record only the model, software versions and outcomes. Omit identifiers, accounts,
biometric data, keys, raw logs and system prompt screenshots.

* Test date and model
* iOS version and build
* Xcode version and build configuration
* Tester confirmed a physical iPhone and a fresh build from the selected inputs [ ]

Record the number of Face ID interactions and the actual app result. Stop on any
unexpected success. Do not change personal biometric or passcode settings.

| Operation | Expected observation | Prompts | Actual outcome |
| --- | --- | --- | --- |
| Verify before first creation | Missing on a clean device | — | Untested |
| Create | Enrolled | — | Untested |
| Create again | Duplicate, original preserved | — | Untested |
| Verify twice | Two independent approvals | — | Untested |
| Relaunch and verify | New approval | — | Untested |
| Cancel verification | No success | — | Untested |
| Background during verification and return | No stale result | — | Untested |
| Leave request pending for 60 s if possible | Expired, distinguish earlier OS cancellation | — | Untested |
| Cancel revocation at authentication | No revocation | — | Untested |
| Verify after cancellation | Original still available after approval | — | Untested |
| Authorize revocation | Revoked | — | Untested |
| Relaunch and verify | Missing, no automatic recovery | — | Untested |

## Dedicated lab devices only

| Case | Expected observation | Prompts | Actual outcome |
| --- | --- | --- | --- |
| Unsupported hardware | Unavailable | — | Untested |
| Failed match or lockout | No access or passcode fallback | — | Untested |
| Changed Face ID enrollment | Old item inaccessible | — | Untested |
| Replacement device | Old item unavailable | — | Untested |

These observations do not attest a build, establish hardware isolation or validate the Safari SDK.
