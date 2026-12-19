## Cluster Check 1.1.2 | Parked test only

The result **Map in use** with **0x100 0x1000300** means the center area is displaying BMW’s built-in map. Version 1.1.1 required an empty area. This version can request a temporary switch from that specific foreground map to a single static badge. It keeps the same app ID and the existing four themes.

### Test while parked

1. With the parking brake applied and the selector in Park, open **MGU Store → Settings → Check now**. Update **gengar_check** to **1.1.2** in **Installed**.
2. Test without active navigation, warnings or another cluster app. Leave the BMW display and driver-assistance settings unchanged. Open **Gengar | Cluster Check → Cluster check**.
3. Wait for **BMW map detected** (or **ID7 map available** for an empty area) and **Park confirmed | Speed zero**.
4. Choose **Preview replaces map (15 s)**. Stay parked. The normal map may disappear in favor of the badge for up to 15 seconds. Select **Stop preview** as soon as you see it.
5. Check the actual instrument cluster. Confirm the original map, gauges and warning indicators are visible again. **BMW map reported back** means the service listed the map again. It cannot confirm physical visibility. Exit the app before moving. If the display has not recovered, remain parked and obtain qualified assistance.

A blocked test needs the top and bottom status lines. Leave any warning or lock in place. Do not use this preview while driving or try to trigger its safeguards by moving the car.

### What changed

Opening the check only requests status. After an explicit preview selection, two fresh renderer reports must agree before a BMW handoff. The app accepts only the standard 0x1000300 foreground map on 0x100 with the expected ID7 renderer scene. It uses the renderer’s map arbitration with yielding on and guidance hold off. An empty area still uses a noncontending request. The app does not request the full panel or HUD.

The software tests cover the pinned renderer’s slot manager with a simulated display, the Node 8 client, map handoff and release, a waiting BMW map behind the badge, competing content, reported warnings, signal loss and timeout. Other scenes or display locks block the request. The app uses snapshots and renderer events, so it cannot guarantee atomic handoff, every warning, recovery after a crash, or a physical time limit if the system freezes. The actual vehicle display is unverified.
