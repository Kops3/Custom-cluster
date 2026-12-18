## Parked hardware check only

Keep the BMW parked, with the parking brake applied. **Do not drive with this preview.** This build is for checking the center artwork on a G20 with iDrive 7 and a compatible cluster-render service. The device under test is a 2022 330i, S18A-22-11-560, reported renderer 0.9.4. Compatibility on that car is still unverified.

### Install and check

1. Download `gengar_check@1.1.0.tgz` from the release assets and verify it against `SHA256SUMS.txt`. Use the same package installer as the working gallery. Leave the archive intact. This is a separate app, so keep Gallery 1.0.14 installed as a fallback. The package excludes the proprietary SDK and the renderer service.
2. In Park, open **Gengar | Cluster Check**. Choose a theme. Comfort and Eco Pro retain the swapped 1.0.14 artwork. **Large view** changes the center screen only. **Follow drive mode** uses the car's drive mode when available and returns to the last manual theme if unavailable.
3. Open **Cluster check**. Entry reads vehicle signals and queries the renderer without drawing. Look for **ID7 map available** and **Park confirmed | Speed zero**. If either is missing, record the exact screen messages and exit. A stale or missing selector update can block a stationary car. Leave BMW warnings, assisted driving and guidance settings alone.
4. Select **Preview in Park (15 s)** once. Stay parked. If the checks pass, look for one small, static, translucent 160 × 96 badge in the center map area. Confirm that speed, gear, warning lights and messages remain legible. The renderer's “shown” event alone cannot confirm what reached the glass.
5. Choose **Stop preview**. Confirm that the artwork disappears and the BMW display is restored. If that worked, a second parked run can check automatic expiry. Close the app before moving. If the cluster is obscured or does not fully recover, remain parked, remove this separate check through the installer and get qualified service if the original display does not return. Never test a stop condition by moving the car.

### Scope and evidence

The app requests an ambient map layer only, with contention off, guidance hold off and yielding enabled. No panel or HUD output, automatic startup, vehicle writes, driving mode or background resume. The 15-second app timer starts at the request. Losing focus, stale required signals, loss of Park, nonzero speed, a drive mode change, display contention, a reported renderer failure or leaving the check closes the session. The renderer must support the expected ID7 status format. A busy or unconfirmed slot blocks the test.

Bench checks cover the software renderer, gallery navigation, image assignments, read-only signal permissions, mode mapping, missing data, a simulated moving vehicle, renderer protocol, manual release, timeouts and disconnects. They cannot guarantee warning priority, visibility in all layouts, or recovery from a frozen head unit, delayed signals or renderer failure. There is no independent hardware watchdog or complete warning feed in this app. Road use requires separate verification on matching hardware, including display priority and failure recovery, before any on-road feature can be considered.

Keep the car parked for any photos. The useful evidence is a photo of the cluster and check status during the preview and one after Stop, or just the exact blocker text. Do not include personal messages or addresses.
