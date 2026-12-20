# Release checks

1. Fetch main and merge its latest changes into the fix branch. Preserve previous fixes; never force push main.
2. Run the Release regression checks workflow for the proposed commit. Configure branch protection to require the regressions job before merging; adding a workflow alone does not enforce this rule.
3. Build from the exact merged main commit. Record both app commit IDs, backend deployment version, APK hashes and signing identity in the release evidence.
4. Install those APKs and exercise customer, admin, kitchen partner and delivery partner flows. Include failed requests, checkout cancellation, duplicate taps, stock limits, unpaid order rejection and payment reconciliation.
5. Verify milk booking shifts against the assigned booking and delivery filters. Unresolved shifts must require review before delivery. Verify cart currency, removal prompts and native checkout cancellation.
6. Test real payment capture, verification and reconciliation in an approved payment test environment. Production QA must use labelled data without real charges or dispatch.
7. Record untested paths and release blockers. Any code change after sign-off requires affected regression tests and a new build; do not reuse approval for an older APK.
