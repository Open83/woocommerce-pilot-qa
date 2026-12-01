# Stage log (internal working notes, used for timing figures in CASE_STUDY.md)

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
- CI (GitHub Actions run 46607455020, ubuntu-latest, Node 22, retries 0): 20/20 passed (19 scenarios + smoke), zero-assertion check clean. Suite step 6 m 22 s, whole job 6 m 53 s. Slowest tests: TOT-01 39.3 s, ADM-01 28.3 s, CHK-03 24.7 s, STK-03 23.5 s, CRT-03 23.1 s (corrected from the logs; CHK-02 took 20.1 s). The slowest test used about 33% of the 120 s CI test timeout.
- CI is about 5x faster than the development machine (measured on run 46607455020; an earlier note said ~10x, which was an estimate made before any CI run).
