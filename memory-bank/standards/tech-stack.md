# Tech Stack

> **Status**: Approved 2026-12-18
> **Project**: WeighingMS — Assisted Dyestuff Weighing Station
> **Source constraints**: `docs/brief.md` (BRD v1.1 draft), `docs/customize-weighing-station.html`

## Overview

A TypeScript monorepo delivering an on-station industrial weighing terminal: a Fastify API serving SSE weight streams and SQLite-backed traceability records, with a React touch UI reproducing the supplied HMI prototype. The stack is chosen to satisfy three non-negotiable brief constraints — decimal-exact weight arithmetic (NFR-16), sub-200 ms live weight display (NFR-01), and continued operation during an OrgaTEX outage (NFR-03 / A-03).

## Languages

**TypeScript** (strict mode), running on **Node.js 24**.

One language across API, UI and shared domain types. The decisive factor is NFR-16: *"Weight arithmetic uses fixed-point decimal; floating point is not permitted for quantities."* TypeScript lets us encode that as a type — quantities are a branded `Decimal`/string type that a raw `number` cannot satisfy — so the prohibition is enforced by the compiler rather than by reviewer vigilance. Sharing the domain model between API and UI also prevents target/tolerance/UOM drift across the boundary, which would silently break BR-07.

Node.js 24 is the workbook prerequisite and is already installed.

## Framework

**Backend: Fastify** — native SSE support for the weight stream, built-in JSON Schema validation on every route (useful for the dummy integration contracts), and low per-request overhead, which matters because the scale stream is the hot path.

**Frontend: React + Vite** — the prototype encodes genuine state logic, not a static layout: three views, five-step component progression, tolerance state transitions (under / in-band / over), and scale switching between the 3 kg precision and 32 kg floor scales. That is a state machine, and React models it directly. Vite provides the dev server and HMR for the lab loop.

**Weight transport: Server-Sent Events** — `GET /api/scales/:scaleId/stream`. IR-10 requires ≥10 readings/second and NFR-01 caps display lag at 200 ms; at 10 Hz the sampling interval alone is 100 ms, leaving ~100 ms for transport, processing and render. Request polling cannot meet that budget. WebSockets would, but the stream is strictly one-way server→client, so the bidirectional handshake and reconnection complexity buy nothing. SSE reconnects automatically, which also serves IR-13 (detect disconnection within 2 s and block confirmation).

**Decimal arithmetic: decimal.js** — the concrete mechanism for NFR-16. All quantities (`target_qty`, `actual_qty`, tare, tolerance bounds, surplus) are `Decimal` in memory and `TEXT` at rest. `number` is prohibited for any quantity.

**Styling: plain CSS, reusing the prototype's own design tokens** — the prototype already defines a complete token set (`--hmi-bg`, `--hmi-panel`, `--ok`, `--warn`, `--over`, `--steel`) and a dark HMI panel treatment intended to depict a physical terminal. Reusing those tokens verbatim is what makes the Step 28 UI/UX comparison meaningful. A CSS framework would fight them. Per approved decision: **reuse the prototype's CSS and tokens, rewrite its JavaScript logic from the approved requirements** (Workbook Step 20).

### Deliberate non-choices

| Rejected | Reason |
|---|---|
| Next.js / Remix | No SSR or SEO requirement. The station is a single-user kiosk on a local network; SSR adds a server render path with no benefit. |
| WebSockets | Weight stream is one-way. SSE is sufficient and simpler. |
| Tailwind / Bootstrap | Would displace the prototype's token system and degrade UI/UX fidelity. |
| Redux / Zustand | Scope is one station, one active session. React state plus context is sufficient. Revisit only if Unit decomposition proves otherwise. |

## Authentication

**Custom local authentication** — session-based, credentials stored and verified on-station.

No external identity provider. This is forced, not preferred: NFR-03 and A-03 require a full batch to be weighable with the network disconnected (AC-09). Any cloud IdP — Clerk, Auth0, Supabase Auth — makes login a network dependency and breaks that requirement outright. Authentication must therefore resolve entirely against local state.

The brief requires two authenticated behaviours:

- **FR-34** — identify the operator at session start, so every `WEIGHING_RECORD` carries an `operator_id` (BR-19, BR-11).
- **FR-35** — require *supervisor* authentication at the moment of override, manual scale reselection, or calibration bypass. NFR-12 adds that credentials are never shared between roles, so this is step-up authentication against a `SUPERVISOR` principal, not a session role flag.

Passwords/PINs are stored as salted hashes; secrets are never logged (see `coding-standards.md` → Logging). All privileged actions are written to `AUDIT_EVENT` (FR-36).

> **Deferred to Requirements (Step 7)**: the credential *mechanism* — badge scan, PIN, password, or a combination. A-09 is an unconfirmed assumption (brief Q28/Q37) and the choice affects the scanner integration and UI, so it is a requirement decision, not a stack decision. Recorded here as an open item rather than silently assumed.

## Infrastructure & Deployment

**Single-node, on-station deployment.** The API, the SQLite database and the static UI bundle all run on the station terminal itself.

This follows from the brief rather than from preference: C-04 and NFR-10 place the station on a dyehouse floor (dust, humidity, IP54); NFR-03 requires operation through a network outage; NFR-05 requires a confirmed weighing to survive immediate power loss. A cloud deployment would violate the first two. Scales, scanner and printer are physically attached peripherals, so the process that reads them must be local.

For this training build the "station" is the development machine, and the external systems are replaced by the dummy APIs, which are **first-class product components, not UI fixtures** (Workbook Rule 5). They are deployed as part of the application.

- **Dev**: Vite dev server (UI) + Fastify (API), run via pnpm workspace scripts.
- **Config**: scale definitions, tolerance rules, label layout and language are file-based config, loaded at runtime — NFR-14 requires these to change without redeployment, so they must not be compiled constants.

> **Deferred**: production packaging (container, systemd service, or Electron kiosk) and the real hardware target. D-04 — hardware responsibility — is an unresolved dependency in the brief.

## Package Manager

**pnpm**, with workspaces.

The project is a monorepo (`packages/api`, `packages/web`, `packages/shared`) so that the shared domain model — quantities, tolerance evaluation, UOM — is imported by both sides rather than duplicated. pnpm is the specs.md guide default and handles workspace linking and hoisting more predictably than npm for this layout.

## Testing

| Layer | Tool | Purpose |
|---|---|---|
| Unit | **Vitest** | Tolerance boundary arithmetic, decimal handling, scale-selection rule |
| E2E | **Playwright** | Full five-component batch flow (Workbook Step 29), failure scenarios (Step 30) |

Playwright is mandated by the workbook. Vitest shares Vite's transform pipeline, so no second build configuration is needed.

## Decision Relationships

- **NFR-16 → TypeScript + decimal.js + SQLite `TEXT` columns + no ORM.** These four are one decision, not four. An ORM would map a decimal column to a JavaScript `number` and silently reintroduce floating point, defeating the constraint at the persistence boundary. This is the reason `data-stack.md` specifies a raw-SQL client.
- **NFR-01 + IR-10 → Fastify + SSE.** The 200 ms budget drives the transport choice; the transport choice drives the server framework.
- **NFR-03 / A-03 → local auth + SQLite + sync queue.** Offline capability is the single constraint shaping authentication, persistence and the OrgaTEX integration pattern alike. Per approved decision, offline operation and deferred synchronisation (BR-16–18, FR-30–33) are **in scope** for this build.
- **IR-07 → OrgaTEX adapter boundary.** All OrgaTEX interaction is confined to one replaceable component so a change of interface technology (REST → OPC-UA → file exchange) touches one module. The dummy OrgaTEX API sits behind this same boundary, which is what makes it substitutable for the real thing.
- **Prototype tokens → plain CSS.** Retaining the supplied design tokens is a traceability requirement (Step 28 comparison), which rules out any framework that imposes its own.

## Open Items Carried Forward

| Item | Blocked by | Resolve at |
|---|---|---|
| Credential mechanism (badge / PIN / password) | A-09, brief Q28/Q37 | Requirements (Step 7) |
| Production packaging & hardware target | D-04 | Post-training |
| Real OrgaTEX interface technology | A-01, D-01 | Isolated by IR-07 adapter; does not block this build |
