# Partial RC2 source import

Native source now separates the center-screen menu from the background cluster controller. Navigating away retains the layer while parked interlocks remain valid. Manual off, movement, invalid or stale telemetry, ignition shutdown and renderer faults still release it. The local RC2 package passed 18 mock/native logic tests on Node 22. Hardware and OAP process persistence remain unverified.

Artwork, baked data, simulator, tests and original archives are not yet imported. This checkout is not buildable. Do not deploy to a car. The RC2 ZIP contains the complete source package; original RC1 and v0.10 archives remain unchanged.
