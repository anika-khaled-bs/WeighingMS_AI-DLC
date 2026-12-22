---
bolt: 018-005-scanner-integration
created: 2026-12-22T23:00:00Z
status: accepted
superseded_by: null
---

# ADR-8: Manual credential entry when the scanner is unavailable

## Context

This resolves the open item carried since Checkpoint 3.

**System Context §7** grades scanner failure as a *soft* failure: fall back to touch
selection and carry on. **D-05** makes the operator credential a badge scan plus a
PIN. Taken together they contradict each other — a dead scanner is soft for batch
selection and **total for login**. Nobody can authenticate, so nobody can weigh, and
a £20 peripheral stops a production line.

**NFR-05** does not permit that. A peripheral failure that halts production is not a
soft failure however it is graded on paper.

The uncomfortable part is what the obvious fix costs.

**Badge + PIN is genuinely two factors**: something held (the badge) and something
known (the PIN). A typed operator id is **neither**. Operator ids appear on shift
rosters, on the top bar of the station, and in conversation. They are identifiers,
not secrets.

So the manual path is **one factor**, not two. It is a real reduction in assurance,
and NFR-12 — no shared accounts, every weighing attributable — leans on exactly the
property being weakened.

## Decision

**Manual operator-id entry with the PIN still required, available only while the
scanner is actually unavailable, rate-limited harder, and audited distinctly.**

1. `loginWithOperatorId(operatorId, pin, scannerAvailable)` — **refused** unless the
   scanner is genuinely down. It is not a permanent alternative.
2. **The PIN is never waived.** On this path it is the only real factor, so it
   cannot also be the one that is skipped.
3. **Three failed attempts** before throttling, against five on the badge path.
4. Every success is audited with `method: 'manual+pin', degraded: true`, so an
   auditor can see which logins took the weaker route.
5. The same timing equalisation and generic refusal as the badge path, so an
   unknown operator id is indistinguishable from a wrong PIN.
6. **Touch selection is unaffected** and always available — FR-03 permits scan *or*
   touch, so that was never a degradation in the first place.

## Rationale

The alternative — accept that a dead scanner stops the station — is defensible and
was genuinely considered. It is rejected because the failure is disproportionate:
a scanner is a cheap, frequently-failing consumable, and the cost of its failure
would be an idle dyehouse. Availability wins here, but only because the concession
can be bounded.

**Gating on actual unavailability is the part that makes this acceptable.** Without
it, the manual path becomes the convenient default — faster than finding a badge —
and within a month nobody scans anything. The second factor would then be lost
permanently rather than during an outage, which is a far worse outcome than the
outage itself. The gate is what keeps this a degradation rather than a redesign.

**Harder rate limiting** follows from the arithmetic. With two factors an attacker
needs a badge *and* a PIN. With one, a known operator id plus five guesses per
five minutes is a slow but real search against a six-digit space. Three attempts
is enough for a mistyped PIN and meaningfully less useful for a search.

**Auditing distinctly** is what makes the trade reviewable after the fact. A batch
weighed under a manually-entered identity is not the same evidentiary object as one
weighed under badge + PIN, and the record should say so. Without this the
concession is invisible, and an invisible concession is one nobody can revisit.

The PIN keypad is needed for the badge path anyway, so the marginal UI cost is one
text input. That is not a reason to do it, but it does mean the decision was not
being driven by implementation cost.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| **Scanner is login-critical; a dead scanner stops the station** | No reduction in assurance; simplest to build and reason about | A cheap consumable halts production. Operators under pressure will find a way around it — a shared badge left on the bench is the predictable outcome, which is *worse* than a logged manual entry | Fails NFR-05, and the workaround it provokes defeats NFR-12 more thoroughly than the fallback does |
| **Manual entry always available** | Simplest UX; no device-state coupling | Becomes the default because it is faster. Badges become decorative and the second factor is lost permanently | The gate is the whole reason the concession is bounded |
| **Supervisor must authorise each manual login** | Preserves two-party control | On a night shift the supervisor may be the only person present, or absent entirely. Halts production in exactly the case the fallback exists for | Reintroduces the availability failure it was meant to solve |
| **Longer PIN on the manual path** | Partially compensates for the lost factor | Gloved entry on a touch panel (NFR-07); operators will write a longer PIN down | The usability failure produces a worse security outcome than the entropy gain |
| **Manual entry with no PIN** | Fastest | Zero factors. An operator id is public | Not authentication at all |

## Consequences

### Positive

- A dead scanner degrades the station rather than stopping it (NFR-05).
- The concession is **bounded**: unavailable only, throttled harder, audited.
- The audit trail distinguishes the two assurance levels, so a batch's evidentiary
  weight is visible rather than assumed.
- Touch selection is explicitly *not* a degradation, which removes it from the
  conversation entirely.
- Bolts `018` and `040` are unblocked.

### Negative

- **Authentication is weaker during a scanner outage, and that is real.** One
  factor, not two. No amount of rate limiting changes the category.
- NFR-12's attributability rests on a typed identifier during an outage. An
  operator who knows a colleague's id and PIN can weigh as them — which the badge
  requirement existed to prevent.
- Two login paths to maintain, and the degraded one is exercised rarely, which is
  where bugs survive. Mitigated by testing it as thoroughly as the primary path.

### Risks

- **The gate gets removed.** Someone will eventually find it inconvenient that
  manual entry is unavailable during testing or a demo. *Mitigation*: a test asserts
  `FALLBACK_NOT_AVAILABLE` while the scanner is healthy, so removing the gate fails
  the suite.
- **A faked scanner outage.** An operator who unplugs the scanner can enable manual
  entry at will. *Mitigation*: partial only — the outage and the manual login are
  both audited, so the pattern is visible. Worth raising with FCI; it is a process
  control, not a software one.
- **Nobody reads the audit distinction.** The data is there; whether anyone looks is
  outside this decision. Recorded so the expectation is explicit.

## Related

- **Stories**: `005/003-scanner-unavailable`, `006/001-operator-login`,
  `012/003-login-screen`
- **Requirements**: FR-33, FR-28, **NFR-05**, **NFR-12**, NFR-07
- **Decisions**: D-05 (badge + PIN), **D-12** (this fallback)
- **Previous ADRs**: ADR-5, which established local-only authentication and the KDF.
  This ADR weakens one of its assumptions deliberately and says so
- **Open for FCI**: whether a faked scanner outage is an acceptable residual risk,
  or whether it needs a process control
