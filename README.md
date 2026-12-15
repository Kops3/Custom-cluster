# Gengar Custom Cluster — Phantom Collection

Personal development project for a 2022 BMW 330i xDrive (G20), iDrive 7 / MGU. Target I-Level S18A-22-11-560, cluster-render 0.9.4.

**Status: complete project-source consolidation; RC2 parked commissioning source and separate RC3 desktop GPU prototype. Not an installable MGU package or a road-ready cluster replacement.** Factory instrumentation and warnings must remain available.

## Start here

- [Import and validation status](IMPORT_STATUS.md)
- [Vehicle compatibility baseline](docs/vehicle-compatibility.md)
- [RC2 source and build instructions](RC2-README.md)
- [Commissioning checklist](COMMISSIONING.md)
- [Standalone simulator](simulator/index.html) (download and open locally in a browser; simulated data only)
- [RC3 shader prototype](prototypes/rc3/README.md)
- [Release archives and checksums](releases/SHA256SUMS.txt)

The development branch now contains native source, original artwork, baked data, simulator, tests, preparation tools and preserved release archives. All 35 consolidation files and existing native core/shader files were verified against saved archives. 32 desktop logic and software GLES checks were rerun successfully. External compatible MGU App Kit and real OAP SDK are still required; no native installer has been built.

## Development workflow

- main: stable project index.
- fallback/v0.10: original fallback checkpoint marker; complete immutable archive is in releases/ on the development branch.
- gengar-development: active RC2/RC3 work.

Original releases remain unchanged. Do not overwrite them or modify existing working vehicle software to make this app run.

## Next gate

Set up a compatible upstream bench/build environment, validate native RC2, and integrate GPU effects using the pinned cluster-render 0.9.4 API. Parked hardware commissioning, factory warning preservation, telemetry accuracy, reliable background lifetime, fallback and qualified controlled validation are required before road use. No automatic deployment.

Reference: https://github.com/bimmer-lab/apps. Respect upstream licenses. Pokémon names/designs belong to their rights holders; personal fan project only.
