# Gengar Custom Cluster — Phantom Collection 1.0 RC2

**Target:** 2022 BMW 330i xDrive G20, iDrive 7 / MGU. **Status:** desktop release candidate plus native parked commissioning source. Not a road-ready cluster replacement, not a flash image, and not a built MGU installer. Do not install on a moving vehicle or use this in place of the factory cluster. Full native instrumentation and warning visibility must be verified on the actual hardware first.

## Quick start: desktop

Open `simulator/index.html` in a modern browser. No network or installation is needed. The simulator contains the four approved transparent Gengar characters, animated instrument gauges, startup and shutdown, Phantom Force, Shadow Ball, Energy Absorption, RPM charging, emotional states, environment themes, companion progression, four instrument pages, and the showcase director. Use Play automatic demo, then Pause, Replay or the timeline to select scenes. Exit showcase restores the previous simulated state. Demo playback does not award XP. Profile JSON export/import and screenshot export are available. The commissioning safety lab demonstrates removal of the custom display. Every reading in this simulator is synthetic.

## Native development — parked commissioning only

The new app in `apps/gengar_cluster` uses the reference bimmer-lab MGU App Kit and the existing cluster-render client. It is an intentionally limited first on-car commissioning step: a 640 x 240 RGBA rendered preview mapped to a 960 x 360 centered panel rectangle. It does not take exclusive control of the display; actual OEM warning locations have not been validated. The native preview displays real validated RPM, speed, gear selector, drive mode, and (when available) oil/coolant temperature, fuel in liters and range in miles. It uses a coolant dial rather than guessing boost. Missing optional values are shown as `--`. It supports the four character assets, mode changes, gentle motion and an RPM-derived energy meter. The richer browser animations, pages and progression are not yet ported to the vehicle renderer.

### Requirements

- Authorized access to a compatible iDrive 7 MGU development environment; actual firmware / digital cluster type still must be identified.
- A local checkout of https://github.com/bimmer-lab/apps matching the inspected renderer client and development documentation (the helper checks their Git blob hashes).
- A compatible real OAP SDK for the intended MGU; the desktop stub is never a production SDK.
- Existing compatible cluster-render service, verified by the vehicle owner or developer. Do not modify firmware, safety telltales, watchdogs, or vehicle coding to make this app run.
- Node 8.16.2 compatibility on the target, Python 3 for the upstream build; Pillow only if rebuilding assets. Source is written in Node 8-compatible syntax, but local tests used Node 22.16.0, not the target runtime.

### Prepare and build on a development computer

```sh
node tests/test.js
python3 tools/prepare_build.py /path/to/bimmer-lab-apps --check-only
python3 tools/prepare_build.py /path/to/bimmer-lab-apps
cd /path/to/bimmer-lab-apps
python3 kit/tools/build.py gengar_cluster
```

The helper refuses to overwrite an existing app. The upstream build is expected to write `dist/gengar_cluster@1.0.1.tgz` if the required SDK and dependencies exist. That command has not been executed successfully here; no `.tgz` installer is included. Never ship the desktop stub SDK. There are no car deployment commands in this package and no automatic GitHub writes. Use the upstream bench and real hardware commissioning steps in `COMMISSIONING.md` before considering installation. The GitHub development branch has the native source; this package also contains the assets not yet transferred there.

### Safety behavior implemented in native source

No autostart; manual arm resets to off every time the app starts. The custom layer is created only if the settings menu is visible, provider availability is confirmed, live speed is exactly zero, Park is explicitly reported, ignition state is 7 or 10, and RPM and mode are valid and fresh. The layer is released and connection closed on any stale/invalid required signal, movement, selector change, ignition change, provider loss, renderer refusal/disconnect, or manual off. Manual re-arm is required. Normal menu navigation does not release the layer: a single OAP background controller continues rendering, independent of the center-screen settings page. Actual OAP background lifetime still requires vehicle validation. The source never writes vehicle signals or sends diagnostic requests. The source uses a 100 ms guard timer and a 2 fps maximum full frame upload (~1.23 MB/s before overhead); actual timing, renderer behavior, and warning preservation are unverified. Gear and condition fields are subscribe-only on the reference manifest; a vehicle that doesn't send fresh samples will fail closed, which may make the preview unavailable. Do not relax this guard to force it to run.

## Package contents

- `simulator/`: complete standalone interactive HTML application, screenshots.
- `artwork/`: four original transparent Gengar PNGs; Sport and Sport Plus retain approved mirrored orientation.
- `apps/gengar_cluster/`: native app manifest, entry point, telemetry interlock, renderer, data and icon.
- `tools/`: asset baker and guarded upstream source preparation helper.
- `tests/`: local unit/adapter and browser interaction checks and their results.
- `COMMISSIONING.md`: test matrix, release blockers, rollback and on-vehicle validation checklist.
- `native-preview.png`: output from the native rasterizer using test telemetry, not a photo of a car.

## References and rights

Technical interfaces were inspected directly from https://github.com/bimmer-lab/apps (`docs/DEVELOPING.md`, `shared/cluster_render_client.js`, `shared/hud.js`, `kit/runtime/car.js`, `kit/runtime/signals.js`, `kit/runtime/mgu.js`, `kit/runtime/pack.js`, `kit/tools/build.py`). The upstream renderer client carries MPL-2.0 and the upstream kit has its own licenses; those files are not bundled here. Follow those notices when building/distributing the resulting app. Character art is generated fan art based on Pokémon characters, for this personal project; Pokémon names and designs belong to their respective rights holders. No affiliation or commercial distribution rights are claimed. Rasterized DejaVu glyphs are used in the native preview; no font files are bundled.

The earlier v0.10 fallback and v0.11 package were kept separate and untouched. This RC2 package is an independent development checkpoint.
