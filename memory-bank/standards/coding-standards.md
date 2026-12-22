# Coding Standards

> **Status**: Approved 2026-12-18
> **Depends on**: `tech-stack.md`, `data-stack.md`

## Overview

Conventional TypeScript standards — Prettier, strict ESLint, feature-based layout — with one project-specific rule that overrides ordinary judgement: **a physical quantity is never a `number`**. NFR-16 prohibits floating point for quantities, and that prohibition is enforced here as a lint-level rule rather than a guideline, because a single `parseFloat` in a tolerance comparison silently breaks BR-07 without failing any obvious test.

## Code Formatting

**Tool**: Prettier

**Key Settings**:

- `printWidth`: 100
- `tabWidth`: 2, spaces
- `semi`: true
- `singleQuote`: true
- `trailingComma`: `all`

**Enforcement**: format on save; `prettier --check` in the test script. Formatting is never discussed in review.

## Linting

**Tool**: ESLint with `@typescript-eslint`
**Base Config**: `@typescript-eslint/strict-type-checked`
**Strictness**: strict

**Key Rules**:

| Rule | Setting | Why |
|---|---|---|
| `strict` (tsconfig) | `true` | Baseline for all other guarantees |
| `no-explicit-any` | error | `unknown` forces the narrowing to be written down |
| `no-floating-promises` | error | A dropped promise in the sync queue loses a weighing record silently |
| `no-unused-vars` | error | |
| `no-console` | error in `packages/api` | Use the logger; see Logging |
| **`no-restricted-syntax`** | **error on `parseFloat`, `Number()`, and unary `+` applied to quantity-typed values** | **NFR-16. This is the rule that matters most in this codebase.** |

### The quantity rule

Quantities (`target_qty`, `actual_qty`, tare, tolerance bounds, surplus, capacity, resolution) are **`Decimal`** in memory and **decimal strings** at rest or in transit.

```ts
// WRONG — reintroduces IEEE-754 at the comparison that BR-07 depends on
if (actualWeight >= target - tolerance) { ... }

// RIGHT
if (greaterThanOrEqual(actual, toleranceMin) && lessThanOrEqual(actual, toleranceMax)) { ... }
```

`Quantity` is an **opaque wrapper** over `Decimal`, exported from `@weighingms/shared`. The underlying
decimal is held behind a non-exported symbol and is unreachable from outside the module:

```ts
import { quantity, add, compare, format, type Quantity } from '@weighingms/shared';

const target: Quantity<'g'> = quantity('94.0', 'g');   // from a decimal STRING, never a number
```

A raw `number` cannot satisfy `Quantity`, so the compiler rejects the mistake before the linter sees it.
`Quantity<U>` is generic over its unit, so mixing `g` and `kg` **fails to compile** rather than failing at
runtime. Comparisons use the module's `compare` / `lessThanOrEqual` / `greaterThanOrEqual`; never `<`, `>`,
or `===` — `===` on two wrappers compares object identity, not value.

> **Amended 2026-12-21 by [ADR-1](../bolts/001-001-weighing-kernel/adr-1-quantity-brand-by-wrapper.md).**
> This section previously specified a branded *intersection*:
> `type Quantity = Decimal & { readonly __brand: 'Quantity' }`.
>
> That form inherits **every** `Decimal` method, including `toNumber`, `round` and `toFixed` — a one-call
> exit from NFR-16 available on every quantity in the product, which `no-restricted-syntax` cannot catch
> because `.toNumber()` is an ordinary method call. The intersection defends the harmless direction
> (`number` → `Quantity`) while leaving the dangerous one (`Quantity` → `number`) open.
>
> The wrapper has **no `toNumber` and no rounding method except display-only `format`**. It is less
> ergonomic at every call site; that cost is accepted and is not a defect to be "simplified" away. Read the
> ADR before proposing a change here.

**There is no `toNumber`.** An integration genuinely needing a raw number converts at *its own* boundary from
the output of `format`. Use `toDecimalString` for storage and transport — full precision, no rounding.

**Rounding happens in exactly one place: `format`.** A value rounded anywhere else can cross a tolerance
boundary and change a verdict, so tolerance evaluation always runs on the unrounded value.

**Non-quantities are ordinary numbers** — array indices, component sequence, counts, pixel values, sampling intervals. The rule applies to things measured in grams and kilograms, not to everything numeric.

## Naming Conventions

| Element | Convention | Example |
|---|---|---|
| Variables | camelCase | `actualQty`, `isInTolerance` |
| Functions | camelCase | `evaluateTolerance`, `selectScale` |
| Classes | PascalCase | `OrgatexAdapter`, `ScaleReader` |
| Interfaces / Types | PascalCase, no `I` prefix | `WeighingRecord`, `ToleranceRule` |
| Constants | UPPER_SNAKE | `SCALE_THRESHOLD_KG`, `MAX_SYNC_ATTEMPTS` |
| React components | PascalCase | `WeighPanel`, `BatchQueue` |
| React hooks | `use` + camelCase | `useScaleStream`, `useToleranceState` |
| DB columns | snake_case | `actual_qty`, `confirmed_at` |

**Domain terms are used verbatim from brief.md §16 (Glossary)** — `batch`, `recipe`, `component`, `tare`, `tolerance`, `surplus`, `override`, `lot`. No synonyms: not `ingredient` for component, not `amount` for quantity, not `deviation` for tolerance. The brief flags that FCI's terminology may differ, so when a term is corrected it must be renamable by search — which only works if it was never paraphrased.

**File Naming**:

- Components: `PascalCase.tsx` — `WeighPanel.tsx`
- Utilities / modules: `kebab-case.ts` — `tolerance-rule.ts`
- Tests: `*.test.ts`, co-located with the source
- E2E specs: `*.spec.ts` under `playwright/`
- Migrations: `NNN-description.sql`

## File Organization

**Pattern**: feature-based within a pnpm monorepo, with an explicit adapter layer for external systems.

**Structure**:

```text
packages/
  shared/           # domain model shared by api + web
    quantity.ts     # Decimal/Quantity primitives, UOM
    tolerance.ts    # tolerance evaluation — pure, heavily unit-tested
    types.ts        # entity types mirroring brief §9.2
  api/
    adapters/       # IR-07 boundary — ALL external system access
      orgatex/      # dummy OrgaTEX; swappable for the real interface
      scale/
      scanner/
      printer/
    domain/         # weighing session, component progression, compensation
    db/
      migrations/
      repositories/
    routes/
    server.ts
  web/
    features/
      batch-select/ # prototype view 1
      weigh/        # prototype view 2
      confirm/      # prototype view 3
      auth/
    shared/
      components/
      hooks/
    styles/
      tokens.css    # verbatim from the supplied prototype
playwright/
```

**Conventions**:

- **Adapters are the only code that talks to an external system.** IR-07 requires OrgaTEX access to sit in one replaceable component; the same discipline is applied to scale, scanner and printer so each can fail independently (Step 30). Domain code depends on an interface, never on a transport.
- **`shared/tolerance.ts` is pure** — no I/O, no clock, no config lookups. It is the one module whose correctness is directly observable in the Step 22 boundary cases, so it must be testable without a server.
- Tests co-located with source; E2E separate under `playwright/`.
- Types co-located with the feature, except cross-cutting entity types in `shared/types.ts`.
- No barrel `index.ts` re-exports except at package roots — they obscure import cycles.

## Testing Strategy

**Frameworks**: Vitest (unit/integration), Playwright (E2E)
**Coverage Target**: 100% on `shared/tolerance.ts` and `shared/quantity.ts`; ~80% elsewhere; no target on generated or config code.

The uneven target is deliberate. Tolerance evaluation and decimal arithmetic are where a defect produces a wrong batch rather than a visible error, so they are tested exhaustively. UI composition is covered by E2E instead, where it is cheaper to verify.

**Test Types**:

| Type | Tool | When to use |
|---|---|---|
| Unit | Vitest | Tolerance boundaries, scale selection, decimal arithmetic, compensation maths |
| Integration | Vitest | Route + repository together, against a temp SQLite file |
| E2E | Playwright | Five-component batch flow, failure scenarios, OrgaTEX write-back, ticket |

**Conventions**:

- Test naming: `describe('<unit>', () => it('<condition> → <expected>'))` — e.g. `it('93.4 g against 94.0 g ±0.5 g → cannot confirm')`.
- Structure: Arrange–Act–Assert.
- **Boundaries are tested as explicit cases, not sampled.** For every tolerance rule the suite asserts below / lower-bound / target / upper-bound / above. The bounds themselves are the requirement (Step 22), so an inclusive-vs-exclusive comparison error must fail a test rather than slip through a range check.
- Mock strategy: mock at the adapter interface only. Domain and tolerance logic are tested with real values; the dummy APIs are real HTTP services and are not mocked in E2E — Rule 5 treats them as product components.
- Test data: fixtures derived from the supplied prototype scenario (batch `B-24187`, order `SO-9931`, machine `JET-04`, shade `Teal 4C`, five components).

## Error Handling

**Pattern**: throw for programmer error and infrastructure failure; **return a typed result for expected domain outcomes**.

An out-of-tolerance weight is not an error — it is a normal, expected state the operator passes through on the way to a valid one, and FR-16/FR-17 require it to be *displayed* distinctly. Modelling it as an exception would make the common path exceptional. So tolerance evaluation returns a discriminated union:

```ts
type ToleranceResult =
  | { state: 'under';  remaining: Quantity }
  | { state: 'in_band' }
  | { state: 'over';   surplus: Quantity };
```

Infrastructure failures — scale disconnected, OrgaTEX unreachable, printer offline — throw a typed error and are caught at the adapter boundary, which decides whether to degrade (queue for sync) or block (refuse confirmation per IR-13).

**Custom Errors**: yes — `ScaleUnavailableError`, `OrgatexUnavailableError`, `PrinterUnavailableError`, `CalibrationExpiredError`, each carrying the identifier of the failed device or system. Step 30 requires each failure mode to have defined, distinguishable behaviour, which a generic `Error` cannot express.

**API Errors**: consistent JSON shape.

```json
{ "error": { "code": "SCALE_UNAVAILABLE", "message": "...", "details": { "scaleId": "scale-3kg" } } }
```

HTTP status reflects the class: 4xx for caller error, 409 for a state conflict (confirming out of tolerance), 503 for an unavailable dependency. IR-09 requires interface failures to be diagnosable without OrgaTEX-side access, so error details carry enough context to diagnose locally.

**Never**: swallow an error to keep the UI moving. A confirmation that failed to persist must surface — NFR-05 and BR-11 both depend on the operator not being told a weighing was recorded when it was not.

## Logging

**Tool**: `pino` (structured JSON)
**Format**: JSON in all environments; pretty-printed in development only.

**Levels**:

| Level | Usage |
|---|---|
| `error` | Failed persistence, failed OrgaTEX post after retries, device fault |
| `warn` | Degraded operation — OrgaTEX unreachable but weighing continues, sync retry |
| `info` | Business events: session start, component confirmed, batch complete, consumption posted, ticket printed, override authorised |
| `debug` | Adapter request/response detail, state transitions (development only) |

**Rules**:

- **Always log**: every privileged action (override, scale reselection, calibration bypass, reprint, abandon) — FR-36 requires these in the audit trail, and the log is the diagnostic counterpart to the `AUDIT_EVENT` record; authentication events; every OrgaTEX request and response with correlation id (IR-09); sync queue transitions.
- **Never log**: passwords, PINs, session tokens, password hashes. NFR-12 governs credential handling and a log file is not an access-controlled store.
- **Never log the weight stream.** At ≥10 Hz per scale (IR-10) this would emit millions of lines per shift, bury the records that matter, and consume the station's disk. Log stream *lifecycle* — connected, disconnected, stability-flag changes — not samples. This is the one place where the obvious logging instinct is wrong.
- Every log line carries `session_id` and `batch_id` where applicable, so a shade-failure investigation (BO-05) can retrieve a whole batch by one key.
