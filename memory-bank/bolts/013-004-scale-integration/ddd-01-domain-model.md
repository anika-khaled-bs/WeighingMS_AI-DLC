---
stage: model
bolt: 013-004-scale-integration
created: 2026-12-22T18:00:00Z
---

## Static Model: live weight stream

### Value Objects

- **`ScaleReading`**: net / gross / tare as decimal strings, unit, `stable`,
  device `timestamp`, `inCalibration`, `connected`, `overRange`.
- **`LiveReading`**: a reading plus `transportLagMs` and `receivedAt` — the measured
  device-to-station half of the NFR-01 budget.

### Domain Services

- **`ScalePort.subscribe`** — `onReading` and **`onSilence`**. Two callbacks, because
  a real instrument being unplugged sends nothing rather than announcing itself.

### Invariants

| # | Invariant | Why |
|---|-----------|-----|
| W-1 | Samples arrive at >= 10 Hz | IR-10 |
| W-2 | Transport lag is **measured**, not assumed | Half the NFR-01 budget is gone before software runs |
| W-3 | Weights are decimal strings end to end | NFR-16 |
| W-4 | The stream is **never logged and never audited** | At 20 Hz it would bury every real event |
| W-5 | Silence means gone | Detection by sample-arrival timeout costs no extra traffic |
