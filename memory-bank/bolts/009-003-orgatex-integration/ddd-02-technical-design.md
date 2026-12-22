---
stage: design
bolt: 009-003-orgatex-integration
created: 2026-12-22T16:45:00Z
---

## Technical Design: OrgaTEX adapter and batch cache

### Architecture Pattern

**Ports and adapters**, which is what IR-07 asks for in so many words. The port is an
interface; the HTTP adapter is the only module in the station that knows an OrgaTEX
URL exists.

### Layer Structure

```text
orgatex/batch-cache.ts        read-through cache, DR-03 enforcement
        ↓ depends on
adapters/orgatex/port.ts      the IR-07 interface
        ↑ implemented by
adapters/orgatex/http-adapter.ts   the only module holding a URL
```

### Data Model

`cached_batch`, `cached_component`, `cache_refresh` — migration 2. Quantities are
`TEXT`. See ADR-3 for the cached/mastered separation.

### Security Design

| Concern | Approach |
|---|---|
| Untrusted upstream data | Every field parsed and validated; unknown status and non-decimal quantities **rejected**, not coerced |
| Resource exhaustion | A 5 s timeout with `AbortController` on every call, so a hanging MES cannot pin the station |
| Write surface | The port exposes exactly one write — `postConsumption`. C-02 is enforced by the interface having no other mutating method |

### NFR Implementation

| Requirement | Approach |
|---|---|
| FR-01 | Queue read and cached |
| IR-07 | Port interface plus an **architectural test** |
| DR-03 / C-01 | ADR-3's three mechanisms |
| NFR-03 | Cache served on failure, flagged |
| NFR-16 | Quantities are strings end to end; a JSON number is rejected at parse |

### Testing Strategy

Against the **real Dummy OrgaTEX over HTTP**, not a mock. A mock would test the test's
idea of the contract; the dummy is the contract. Faults are injected through the
dummy's own switches, so the station sees only symptoms.
