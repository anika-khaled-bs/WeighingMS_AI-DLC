---
stage: test
bolt: 028-008-recipe-and-materials
created: 2026-12-22T20:10:00Z
---

## Test Report: tare

### Result

| Gate | Result |
|------|--------|
| Tests | **214 passed / 214** |

### Defect found during implementation

The first implementation ended in a chain of **stub helper functions** —
`absGreaterThan` returned `false` unconditionally and `decimalOf` would have produced
`"[object Object]"`. Discrepancy detection would have **silently never fired**: every
tare accepted, no symptom, exactly the class of failure this product cannot afford.

Caught before any test ran, by reading the code back. Replaced with the kernel’s real
arithmetic.

Worth recording because it was self-inflicted and would have passed a happy-path test
suite: a `discrepancy: false` assertion on a correct tare passes whether the logic
works or not. The test that catches it is the one asserting a 30% difference **is**
flagged.

### Coverage

Both tares recorded; 2.400 against 1.850 flagged; 1.860 against 1.850 not flagged;
tare refused before a container is identified; exact decimals preserved; the audit
carrying both values and the verdict.

### Unit 008-recipe-and-materials is complete.
