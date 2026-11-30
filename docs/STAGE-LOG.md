# Stage log (internal working notes, used for the timing line in REPORT.md)

Times are wall-clock from the working session, including waiting for slow runs.

| Stage | Started | Finished | Notes |
|---|---|---|---|
| 0 Feasibility | 2026-11-30 18:51 IST | 2026-11-30 19:48 IST | Playground boot, seed, smoke test |
| 0b Revisions (INR, BASE_URL, CI smoke) | 2026-11-30 19:53 IST | 2026-11-30 20:15 IST | INR data refactor, `npm run store` + BASE_URL, smoke workflow, fixed a checkout race found by the self-boot run |
| 1 Scope | 2026-11-30 20:00 IST | 2026-11-30 20:15 IST | docs/SCOPE.md (overlaps 0b: written while a test run was in progress) |

Measured so far (development machine: dual-core i3-6006U, 7.9 GB RAM, Windows 10):
- Store boot: 144-185 s (cold and warm alike).
- One guest checkout test against a running store: ~2.0-2.7 min.
- Self-booting `--repeat-each=2` run: 7.2 min total (boot 171.7 s + 2 tests).
- CI timing: not yet measured (workflow not run).
