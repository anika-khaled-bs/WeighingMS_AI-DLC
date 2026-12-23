---
id: 019-006-operator-identity
unit: 006-operator-identity
intent: 001-assisted-dyestuff-weighing-station
type: ddd-construction-bolt
status: complete
stories:
  - 001-operator-login
created: '2026-12-21T10:30:00Z'
started: '2026-12-22T09:41:38Z'
completed: '2026-12-22T10:18:22Z'
# started and per-stage times were invented; rebuilt as evidenced bounds
# by scripts/repair-bolt-timestamps.mjs. Stage times mean "no later than".
timestamps_reconstructed: true
current_stage: null
stages_completed:
  - name: model
    completed: '2026-12-22T10:18:22Z'
    artifact: ddd-01-domain-model.md
  - name: design
    completed: '2026-12-22T10:18:22Z'
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: '2026-12-22T10:18:22Z'
    artifact: adr-5-local-authentication-and-kdf.md
  - name: implement
    completed: '2026-12-22T10:18:22Z'
    artifact: packages/api/src/identity/
  - name: test
    completed: '2026-12-22T10:18:22Z'
    artifact: ddd-03-test-report.md
requires_bolts:
  - 017-005-scanner-integration
  - 008-010-audit-and-traceability
enables_bolts:
  - 020-006-operator-identity
  - 040-012-station-ui
requires_units: []
blocks: false
wave: 3
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 019-006-operator-identity

## Overview

A session opened on valid credentials, generic refusal otherwise, rate limiting, and login that works with every dummy stopped.

**Unit**: `006-operator-identity` · **Wave 3** · 1 story

## Objective

Build operator login: badge scan plus PIN, verified locally.

## Stories Included

- **`001-operator-login`** — `006-operator-identity/stories/001-operator-login.md`

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- ✅ **1. Domain Model** → `ddd-01-domain-model.md`
- ✅ **2. Technical Design** → `ddd-02-technical-design.md`
- ✅ **3. ADR Analysis** → adr-5-local-authentication-and-kdf.md
- ✅ **4. Implement** → `packages/api/src/identity/`
- ✅ **5. Test** → 170 passing + `ddd-03-test-report.md`

⛔ Human validation is mandatory at **every** stage checkpoint. Stages never auto-advance.

### ADR expected

Local-only authentication and the KDF choice — argon2id or scrypt, and the cost parameter

## Dependencies

### Requires

- `017-005-scanner-integration`
- `008-010-audit-and-traceability`

### Enables

- `020-006-operator-identity`
- `040-012-station-ui`

## Expected Outcome

A session opened on valid credentials, generic refusal otherwise, rate limiting, and login that works with every dummy stopped.

## Test Expectations

Valid login, wrong PIN and unknown badge asserting **identical refusal messaging**; a rate-limit test with its audit event; **a test grepping logs for credential material**; an offline login test.

## Success Criteria

- [ ] All included stories implemented
- [ ] Every acceptance criterion in those stories met
- [ ] Tests passing
- [ ] No floating-point arithmetic on any quantity (NFR-16)
- [ ] No credential material or weight samples in any log
- [ ] Code reviewed and approved

## Notes

**Security — a PIN has very low entropy, so the KDF cost parameter is the only thing between a stolen database and every operator's PIN.** It must not be weakened for login latency. Generic refusal is deliberate: distinguishing the two failures hands an attacker a badge oracle.
