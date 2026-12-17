# Gengar 1.0.1 release safety audit — 2026-12-16

Disposition: HOLD the cluster-rendering draft; not approved for installation or activation. Exact tested source: 75eb0c457e9f41084567a27486787075b0cc3078. Build run 49474853882 passed 18 source tests plus the simulated integration bench on Node 8.16.2; release preparation run 49853059403 verified the package digest and uploaded the private draft. Neither run involved the actual vehicle.

Owner screenshots confirm Store 0.9.53, deploy 0.8.43, cluster-render 0.9.4, MGU high ID7, and an existing working custom theme. The owner confirmed that theme persists outside its menu. This is not evidence of Gengar hardware compatibility.

Source checks: autostart false, manual arming, read-only custom vehicle signal subscriptions, zero speed and Park, freshness gates, release on gear/speed loss, manual off, and renderer refusal/disconnect. Simulated background operation passed.

Blocking findings:
- controller.js requests a 960x360 panel overlay at (480,180); render.js uses opaque pixels. Non-exclusive is not transparency or proof of OEM warning preservation.
- The pinned renderer README documents panel replacement of the stock media widget and warning-driven slot locks; the protocol includes waiting/parked/unavailable target states. Current controller does not explicitly latch off on all of these or on quarantine. It must not rely on warning arbitration as a safety guarantee.
- No measured safe region on this exact G20, no verified factory warning coverage, no real SDK donor/manifest compatibility test, no proof of actual restoration after app/renderer failure or vehicle shutdown. The old desktop fallback is not firmware recovery.
- The bench sends synthetic fresh signals and simulates the renderer; it cannot establish live gear/state signal semantics, real timing, display arbitration or shutdown behavior.

Next candidate: a separate center-display-only commissioning app with no renderer client or cluster overlay, no automatic start, no vehicle writes, and a separately tested read-only diagnostic path. This is not a release of the full theme. For the cluster version require qualified hardware verification of OEM instruments/warnings, actual renderer behavior, valid fresh telemetry and rollback before any activation; never test by driving.

References: exact cluster-render 0.9.4 README/PROTOCOL at commit 53923db9848ac16345c410f91a8cb46e08c05d36; Store publishing docs at robertn_store@0.9.53; project COMMISSIONING.md. No changes to the vehicle, release visibility, firmware or renderer were made in this audit.
