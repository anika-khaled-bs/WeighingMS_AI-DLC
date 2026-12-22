---
stage: implement
bolt: 038-011-ticketing-and-printing
created: 2026-12-22T22:00:00Z
---

## Implementation Walkthrough: printing and printer unavailable

The independence in P-1 is **structural**: completion and the OrgaTEX posting do
not await a print result, so a printer fault cannot block production even if the
print path hangs. A try/catch around a synchronous print would not satisfy this.

The adapter emits a neutral payload; the printer language is chosen when the
printer is known.
