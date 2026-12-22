---
stage: implement
bolt: 005-002-dummy-integrations
created: 2026-12-22T13:35:00Z
---

## Implementation Walkthrough: Dummy Scale

### Decisions taken during implementation

**Integer minor units internally, decimal strings on the wire.** A float-accumulated
ramp would drift, and the station would look guilty.

**20 Hz, not 10.** IR-10 sets a floor, not a target. Headroom costs nothing here and
leaves room for transport jitter inside the NFR-01 budget.

**A disconnected scale emits nothing at all.** Silence is the signal — the station
detects loss by sample-arrival timeout, which is also how it would notice a real
instrument being unplugged. Emitting a `connected: false` frame would be a courtesy
the real device does not extend.

**Tare is refused on a moving or disconnected scale.** Taring a moving value bakes the
movement into the tare.

**Over-range, out-of-calibration and disconnected are three distinct flags.** They
imply three different operator actions; one generic error would send them to the wrong
one.

### Defect found by the tests

**The pour targeted gross, not net.** A recipe target is a *net* figure — the material,
not the material plus the container. Behind the 1.850 kg floor-scale tare, a 24.000 kg
component landed at **22.198 kg net** instead of 24.048.

This would have been invisible for the three dye components, whose 214 g tare is small
and whose tests were written first. It surfaced only on the floor-scale case. The ramp
now aims at `tare + landingNet`.

### Scope note

Fault *injection* (the control surface for forcing disconnection and calibration
failure) belongs to bolt `007`. The model exposes `setConnected` and `setCalibration`;
the HTTP surface for them comes later.
