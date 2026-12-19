# Review and remediation procedure

No independent findings have been received. An empty register does not indicate a successful assessment.

1. The owner and reviewer agree on private communication and escalation before work. Record findings in restricted storage. Keep technical details, reports and sensitive reproductions out of public issues and CI logs.
2. Assign a unique ID, reviewer, subsystem owner, affected revisions and platforms, severity rationale, evidence reference, impact, target date and status. Assess historic exposure and apply the [incident policy](../../SECURITY.md) where applicable.
3. For each confirmed issue, isolate a regression check using synthetic data, record its result before correction and confirm it passes after correction. Review the diff independently. Repeat the affected native, SDK, browser, worker and packaging checks.
4. Rebuild the candidate, compare hashes, refresh inventories and record its immutable revision. Share only authorized evidence with the original reviewer or another approved independent reviewer.
5. Record retest date, reviewer, tested revision, verdict and any remaining risk. Reopen incomplete fixes. Document disputed findings with rationale and independent disposition. Keep release blocked while security findings remain unresolved.

The owner controls disclosure, distribution, remediation acceptance and publication decisions. No automated test or agent can sign off an external assessment.
