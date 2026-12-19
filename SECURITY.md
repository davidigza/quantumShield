# Security policy

No version has production support, independent assessment or FIPS validation. Use synthetic inputs. Avoid key reuse across protocols. See [threat model](THREAT_MODEL.md). No published reporting address or guaranteed response time exists yet. Report privately to the repository owner via an established trusted channel or GitHub private vulnerability reporting if enabled. If unavailable, request a private channel without disclosing details. Provide affected revision, platform, impact and minimal synthetic reproduction. Never include secrets.

Maintainers should acknowledge privately, assess affected builds and historic exposure, suspend affected distributions, coordinate disclosure, rotate affected credentials, patch, run regressions and publish a reviewed advisory when authorized. Never downgrade automatically. Emergency decryption of historic data requires separate explicit policy.

Block publication pending verified reporting channel, license approval, supply-chain and provenance review, dependency and npm advisories, signed artifacts, documented supported platforms, closed security findings and review of the public interface.
