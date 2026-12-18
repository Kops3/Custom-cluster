## Cluster Check 1.1.1 | Parked use only

Update **gengar_check** in MGU Store under **Settings → Check now**, then **Installed → gengar_check → Update**. Use **Store** for a first installation. Leave the separate Theme Gallery installed.

This update fixes cases where 1.1.0 reported “Panel busy or unknown” for an idle renderer. It compares the target list with the actual status report, accepts a matching custom panel size and recognized idle annotations, and supports a map-only configuration when the service omits the panel from both. The 160 × 96 badge only requests the 1088 × 480 center map. It never requests the full panel or HUD.

### Parked test

1. Park safely, apply the parking brake and stay in Park. Open **Gengar | Cluster Check**, then **Cluster check**. Verify **1.1.1** in the screen title.
2. Wait for **ID7 map available** and **Park confirmed | Speed zero**. Choose **Preview in Park (15 s)** once. “Car Comfort | Art Sport Plus” is a valid manual choice.
3. Choose **Stop preview**. Check that the artwork clears and the original display and warnings are fully visible. Exit the app before moving. If the cluster does not recover, stay parked and have the display checked.

The first and last lines now distinguish a missing report, a layout mismatch, an active app, a reserved slot or a lock. If an optional display app is identified, end its preview normally and reopen Cluster check. Never disable a warning or driver assistance feature to force the test. If blocked, a photo showing both lines helps identify the remaining problem.

The car must report Park, zero speed and fresh required data. Priority changes, reported conflicts and lost focus end the check. The release has software and simulated renderer tests only. Actual visibility, warning priority and recovery on the G20 have not been verified. No driving or automatic activation is enabled.
