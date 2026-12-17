# Native integration 1.0.6 — bench only

Observed G20: Selector B reported P, D1, D5; speed and mode displayed concurrently with Park and 701 RPM in the last diagnostic screenshot. This confirms reception, not ECU-origin freshness or continuous reliability.

This branch uses DataPowerTrain2 as the primary selector with distinct enum semantics, rejects ambiguous/stale Park and fresh conflicting Selector A, uses bounded getters for speed and mode only, and latches off on renderer quarantine, target loss, unknown states or absent shown confirmation. Freshness deadlines have not been relaxed. Background frame behavior is tested only with synthetic parked signals.

The packaged bench permission always returns false; the host integration test injects permission and routes to a temporary Unix socket. This is not a security boundary or a safety certification. No GitHub Store release, no vehicle deployment. Existing diagnostics and original draft preserved.

Physical blockers: verified data origin/latency and reliable Park freshness, actual panel warning visibility and geometry, real renderer arbitration, shutdown and rollback. Do not activate opaque cluster rendering until qualified vehicle-side review. Shift effects and GPU animations remain separate simulated design work.
