# G20 commissioning and release checklist

## Stage 0 — current status

- [x] Self-contained simulator with four original artwork assets and full visual feature set.
- [x] Native MGU app source uses reference documented client methods and read-only signal fields.
- [x] Local tests of telemetry decoding, gating, rasterizer and mocked renderer behavior.
- [x] Browser interaction tests using injected HTML; real cross-session storage not tested due to browser navigation restrictions.
- [ ] Real OAP SDK build, Node 8 target-runtime test, upstream bench and physical hardware testing.
- [ ] Actual G20 geometry, warning lights, navigation, reverse/parking aids, emergency warnings, and factory speedometer/gear/telltale availability.
- [ ] Full native rendering of every desktop feature.
- [ ] Road-use review and release approval.

## Stage 1 — development computer only

Confirm exact MGU firmware, instrument cluster hardware, renderer protocol version, SDK source and authorization. Preserve existing working factory configuration with the owner's approved backup procedure. Inspect and build in a clean upstream checkout using the helper. Run upstream bench against the native app or its cluster-render mock. Confirm the expected frame size, RGBA order, alpha compositing and map coordinates. Inspect service logs and memory/bandwidth counters. The mock unit tests do not replace the upstream bench.

## Stage 2 — parked hardware commissioning

Only under controlled conditions with the car stationary and the factory cluster working normally. A qualified developer should first confirm safe display coordinates using the actual G20, including seatbelt, airbag, ABS, brake, check-engine and all other safety/legally required indicators, and verify that all remain unobscured. Do not arm the prototype if this cannot be confirmed. No opaque replacement of the factory panel is approved. The native sample is not a safety-certified overlay.

| Check | Expected |
|---|---|
| Start app, no input | No custom layer; BMW remains unchanged |
| Missing, malformed or stale speed/gear/state/mode | No layer |
| Explicitly arm with valid zero speed and Park | One bounded parked-preview layer, never exclusive |
| Navigate away from menu, open music/navigation/home, reopen menu | Same custom layer continues updating while all parked interlocks remain valid |
| Change setting back to off | Custom layer released |
| Invalid provider or renderer disconnect/refusal | Custom layer released; no re-arm |
| Engine switch-off | Release layer immediately, do not animate over shutdown |
| Gear selector leaves Park | Release layer; verify with stationary controlled testing |
| Motion signal injected on the bench | Release layer; no need to drive the actual car to test this |
| Optional temperature/fuel missing | Dashes, no invented telemetry |
| Factory warning/telltale or other screen content | Must remain unobscured; stop if not |

The current source errs on the side of dropping the layer. Some vehicles do not publish frequent Park/ignition notifications; the preview may not arm or may disappear within seconds. Do not bypass the gate. The next native milestone would need validated fresh-signal polling, per-firmware safe composition, and high-rate GPU rendering without distracting animations.

## Rollback

Switch **Parked preview** off and verify the stock cluster returns; the source drops its own renderer layer and closes the socket. Use the standard, documented app-management uninstall procedure for the compatible MGU environment if needed, not firmware flashing or modifications to OEM safety systems. If the factory instruments are not restored, do not drive until the system has been inspected and restored by a qualified technician. The desktop v0.10 zip remains a separate visual fallback, not a BMW firmware recovery image.

## Release blockers

The actual vehicle, its SDK and its renderer are not accessible here. GitHub development access is available; the remote is still a partial source mirror. The project is therefore a source-level commissioning candidate, not an installable or validated full cluster. Native boost/torque, full animations, diagnostic and performance pages, real trip/profile data, sensor-driven environmental themes, and actual factory-warning integration remain unverified or not ported. No automatic vehicle deployment, ECU writes, or root access are needed by this candidate source.
