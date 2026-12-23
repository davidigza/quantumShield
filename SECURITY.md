# Security policy

No version has production support, independent assessment or FIPS validation. Use synthetic inputs. Avoid key reuse across protocols. See [threat model](THREAT_MODEL.md). No response time is guaranteed.

The [enterprise experiment](enterprise/README.md) is outside the private KEM SDK. Do not send customer records, financial data, production keys, credentials or identity documents for testing. Synthetic provider keys are ephemeral. No banking integration, compliance, hardware confinement or independent assessment is implied.

## Private vulnerability reporting

Use [GitHub private vulnerability reporting](https://github.com/davidigza/quantumShield/security/advisories/new) for QuantumShield. Do not post vulnerability details in public issues or pull requests. If unavailable, request a private channel without disclosing details. Provide affected revision, platform, impact and minimal synthetic reproduction. Never include secrets.

Maintainers should acknowledge privately, assess affected builds and historic exposure, suspend affected distributions, coordinate disclosure, rotate affected credentials, patch, run regressions and publish a reviewed advisory when authorized. Never downgrade automatically. Emergency decryption of historic data requires separate explicit policy.

Block publication pending third-party notice review, supply-chain and provenance review, dependency and npm advisories, signed artifacts, documented supported platforms, closed security findings and review of the public interface.
