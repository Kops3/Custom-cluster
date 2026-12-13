# Gengar Custom Cluster — Phantom Collection

Target: 2022 BMW 330i xDrive (G20), iDrive 7 / MGU.

**Status: parked-only commissioning release candidate. Not a road-ready cluster replacement or an installable MGU package.** Factory instrumentation and safety warnings must remain available. No automatic vehicle deployment.

## Development workflow

- `main`: project index and stable release documentation.
- `fallback/v0.10`: frozen Living Shadow baseline (archive import pending).
- `gengar-development`: RC1 native source and subsequent development.

The original release archives were created in ChatGPT. Binary assets and the full standalone browser simulator must be imported before the remote repository is a complete mirror. Do not attempt to build or deploy a partial checkout.

## Original archive SHA-256 checksums

| Archive | SHA-256 |
|---|---|
| gengar-v0.10-fallback.zip | `2897bcd2622438e0094d86926b5a344a288f6212bbb53e07adaea6f782872c4f` |
| gengar-v0.11-phantom.zip | `be428782f3d30197515ad67b043f1803ec1485d965e4909ff8f9f04d2a0a2d02` |
| gengar-v1.0-rc1.zip | `7f6860441a9a048e2cb64896db5f737db86a2eff63433c0fc86cfb95547905ed` |

## Native release gates

Compatible real MGU SDK, exact G20 firmware and cluster configuration, upstream bench build, safe parked commissioning, physical factory warning visibility, safe fallback and hardware testing. Local mock tests alone are not sufficient.

Reference: https://github.com/bimmer-lab/apps. Respect upstream licenses. Pokémon character names/designs belong to their rights holders; personal fan project only.
