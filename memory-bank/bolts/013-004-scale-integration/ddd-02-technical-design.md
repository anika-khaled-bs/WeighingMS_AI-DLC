---
stage: design
bolt: 013-004-scale-integration
created: 2026-12-22T18:02:00Z
---

## Technical Design: live weight stream

### Architecture Pattern

Ports and adapters. See **ADR-4** for SSE over polling and WebSocket.

### Layer Structure

```text
scale/scale-service.ts         routing, health, blocking reasons
adapters/scale/port.ts         the IR-07 interface
adapters/scale/sse-adapter.ts  the only module holding a scale endpoint
```

### NFR Implementation

| Requirement | Approach |
|---|---|
| NFR-01 | SSE; transport lag measured per sample and asserted at p95 |
| IR-10 | >= 10 Hz, asserted over a real socket |
| FR-15 | The live stream |
| NFR-16 | Decimal strings; a JSON number is rejected at parse |
