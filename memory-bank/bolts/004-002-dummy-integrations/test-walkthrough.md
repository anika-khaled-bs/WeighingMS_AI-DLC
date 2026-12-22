---
stage: test
bolt: 004-002-dummy-integrations
created: 2026-12-22T05:40:00Z
---

## Test Report: Dummy OrgaTEX

### Result

| Gate | Result |
|------|--------|
| Tests | **20 passed / 20** |
| Typecheck | clean |
| Lint | clean |
| Build | clean |
| Live service | verified on `http://localhost:4001` |

### Coverage

| Area | Tests | Notable |
|------|-------|---------|
| Batch queue (FR-01) | 4 | Four Step 19 batches; mixed statuses; typed 404 rather than an empty 200 |
| Recipe (FR-05) | 5 | Five components in sequence; **raw-payload assertion that no quantity is a JSON number**; `24.000` keeps its trailing zeros |
| Identity trap | 1 | Asserts `DYE-4471-B` → `DYE-1180` and `DYE-4471-Y` → `DYE-4471` differ |
| Axis vs capacity | 1 | `axisMax` 125 on a 3 kg scale |
| Consumption (FR-26) | 7 | **Three identical postings store one record**; referential integrity both ways; JSON-number rejection; exact decimal preserved |
| Scenario control | 3 | Reload resets; a posting cannot mutate the fixture |

The NFR-16 assertions inspect the **raw payload string**, not the parsed object — a
JSON number would already have been destroyed by `JSON.parse`, so a parsed assertion
would pass on corrupt data.

### Evidence produced

- `docs/evidence/STEP-17-dummy-data.json` — the seed recipe as served
- `docs/evidence/STEP-18-api-tests.txt` — live curl transcript of all three GETs plus
  the idempotency proof: the same posting three times, one stored record

### Gaps

- Coverage not instrumented (`@vitest/coverage-v8` not installed)
- The repository-wide "no seed value in station source" check from story `002/001` is
  not yet written — there is no station source to scan. Due when `packages/web` exists
