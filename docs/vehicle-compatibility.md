# Vehicle compatibility baseline

Recorded 2026-12-14 from owner reports. This is a development target, not a hardware validation certificate.

| Item | Target |
|---|---|
| Vehicle | 2022 BMW 330i xDrive (G20) |
| Infotainment | MGU / ID7 |
| Vehicle integration level | S18A-22-11-560 |
| Remote Software Upgrade | Deactivated |
| MGU Store | Installed |
| cluster-render | 0.9.4 |
| Third-party custom cluster themes | Owner reports working |

## Pinned upstream renderer interface

Release ref: `cluster-render@0.9.4` in `robertnisipeanu/idrive-apps`.

- `native/cluster-render/component.json`: Git blob `c5ae1b44c51514ac2e1903be8c435a7cffcdd6e7` (version 0.9.4; ID7/ID8; requires mgu-deploy 0.4.0).
- `native/cluster-render/PROTOCOL.md`: Git blob `8edba90b6e5a2690e9a7a05b406fb48f3ed28c63`.
- `native/cluster-render/js/cluster_render_client.js`: Git blob `a9bdee7247c44518b7c0f6899e4e0f14624488be`.

Source: https://github.com/robertnisipeanu/idrive-apps/tree/cluster-render%400.9.4/native/cluster-render

The pinned protocol supports effect shaders, uploaded assets, uniforms, bindings, and renderer-side time. Evaluate GPU effects against the pinned release and actual negotiated device capabilities, not latest-main APIs. No firmware or renderer upgrade is required merely to establish this target.

## Release gates

Exact MGU build and cluster hardware/capabilities remain unverified. The development checkout lacks baked assets and other build inputs; no installable package or vehicle validation yet. Keep manual activation and parked-only interlocks, background service separation, factory warning visibility, and fallback checks. Do not deploy or drive using the current development build. Preserve existing working apps and renderer.
