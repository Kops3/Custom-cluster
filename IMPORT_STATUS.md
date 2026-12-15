# Consolidation verified — 2026-12-14

All 35 files in the browser upload package were retrieved by path on the development branch. Their Git blob SHAs match the saved upload archive byte-for-byte. The six pre-existing native source files match the original RC2 ZIP; the existing RC3 shader matches the validated RC3 ZIP. The v0.10, v0.11, RC1, RC2 and RC3 validation archives are now available under releases/; see releases/SHA256SUMS.txt. The main and fallback branches were not modified by this verification.

## Reproduced desktop checks

Using a local reconstruction from the matching archives:
- Native RC2 logic/adapter suite: 18/18 passed (Node, mocked vehicle/renderer).
- RC3 bench shader logic: 7/7 passed.
- RC3 shader compilation and rendered pixel properties: 7/7 passed (Mesa llvmpipe OpenGL ES 3.2).
- Total: 32/32 checks passed. This is not a test on the BMW. The separate browser test records are preserved but were not rerun in this verification.

## Build and release status

The project source, artwork, baked data, simulator, tools, tests and archived checkpoints are consolidated. The external MGU App Kit and compatible real OAP SDK remain required for a native build. No installable .tgz has been produced. RC3 shader remains a separate desktop prototype; it is not wired into the vehicle application.

Next engineering gate: prepare a pinned compatible upstream bench/build environment, reconcile the RC2 client's upstream reference with cluster-render@0.9.4, and validate the native baseline before integrating GPU effects. See docs/vehicle-compatibility.md, RC2-README.md and COMMISSIONING.md.

Manual parked-only activation and fail-closed restoration remain required; normal iDrive menu navigation does not deliberately release the layer. Real background lifetime, telemetry freshness, panel geometry, OEM warning visibility and restoration remain unverified. Do not deploy this checkout or use it while driving.
