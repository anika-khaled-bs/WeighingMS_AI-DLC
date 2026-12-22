---
bolt: 019-006-operator-identity
created: 2026-12-22T19:00:00Z
status: accepted
superseded_by: null
---

# ADR-5: Local-only authentication with scrypt, and one-shot supervisor step-up

## Context

Three requirements constrain this together.

**NFR-03 / A-03 / AC-09** require a full batch to be weighable while OrgaTEX is
unreachable. **NFR-12** forbids shared accounts — every weighing must be
attributable to a named person. **D-05** settles the credential as badge scan plus
PIN, because a badge alone is a bearer token: anyone holding it is the operator.

A badge-and-PIN scheme introduces a problem the brief does not discuss. **A PIN has
very low entropy.** A six-digit PIN is one of a million possibilities — a search
space an attacker exhausts in seconds against a fast hash. There is no password
complexity policy to fall back on, because the credential must be enterable with
gloves on a touch panel (NFR-07).

So the usual defence — "users choose strong secrets" — is unavailable by design.

## Decision

**Local-only authentication, with scrypt at a deliberately expensive cost, and
supervisor step-up as a one-shot grant that leaves no elevated state.**

Specifically:

1. **No external identity provider.** Credentials are verified against the local
   SQLite database. Nothing in the login path reaches the network.
2. **scrypt**, `N = 2^16, r = 8, p = 1` — roughly 64 MB and ~100 ms per
   verification on station hardware. Per-credential random salt.
3. **Constant-time comparison** of derived keys.
4. **A decoy KDF run on unknown badges**, so an invalid badge costs the same time
   as a valid one.
5. **One failure value.** The caller learns `REFUSED`, never which factor failed.
6. **Rate limiting keyed on a digest of the badge**, applied to unknown badges too.
7. **Step-up returns a one-shot grant.** No elevated session is created or stored.

## Rationale

**Local-only follows from NFR-03 and is not really a choice.** AC-09 requires a
complete batch to be weighable during an outage. Any remote verification means a
network partition locks every operator out of a running production line. Recorded
here because the trade is real and should be visible: the station cannot centrally
revoke a credential while offline, and that is accepted.

**scrypt over argon2id** is the one genuine judgement. Argon2id is the better
algorithm and would be the default choice elsewhere. scrypt wins here on one
criterion: it is in **Node's standard library**. Argon2 needs a native module, and
this station is a single-node deployment that must survive being rebuilt by someone
who is not the original developer. A native crypto dependency that fails to compile
on a new Node version is an outage of the whole station, not a degraded feature. The
security difference between scrypt at 64 MB and argon2id at comparable cost is small
relative to that operational risk.

**The cost parameter is the entire defence.** This is the part most at risk of being
quietly weakened: ~100 ms is noticeable at a login prompt, and the obvious
"optimisation" is to lower `N`. Doing so trades the only protection a six-digit PIN
has. `maxmem` must also be raised above Node's 32 MB default or scrypt refuses to
run at this cost — an implementation detail that silently pushes people toward
weaker parameters, which is why it is set explicitly with a comment.

**Timing equalisation matters as much as message wording.** Generic error messages
are standard advice, but they protect nothing if an unknown badge returns in
microseconds while a valid one takes 100 ms. The response time *is* the oracle. The
decoy KDF run closes it, and the rate limiter applies to unknown badges for the same
reason — a lockout that only ever triggers on real badges tells you which badges are
real.

**Step-up as a one-shot grant** is the decision with the clearest failure mode if
got wrong. The convenient implementation elevates the session for a few minutes. Then
a supervisor authorises one override, walks away, and the operator can override every
remaining component unchallenged — exactly the attribution failure NFR-12 exists to
prevent. Returning a value that is consumed immediately and stored nowhere makes that
impossible rather than merely discouraged.

**Self-authorisation is flagged, not blocked.** On a night shift the supervisor may
be the only person present. Making it impossible would either stop production or
teach people to share credentials, which is worse. Making it *visible* in the audit
lets the question be asked later.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| **External IdP (OIDC / LDAP)** | Central revocation; corporate password policy; no credential storage here | A network partition locks out every operator on a running line | Directly contradicts NFR-03 / AC-09. Not available |
| **argon2id** | Stronger against GPU and side-channel attack; the modern default | Native module; a compile failure on a new Node version is a total station outage | scrypt in the standard library is worth more here than the margin argon2id adds. Revisit if a native toolchain becomes a non-issue |
| **bcrypt** | Ubiquitous; well understood | 72-byte input cap; no memory-hardness, so GPU-friendly — precisely wrong against a million-candidate PIN space | Memory-hardness is the property that matters for low-entropy secrets |
| **Badge only, no PIN** | Fastest; no keypad needed | A badge is a bearer token; anyone holding it is the operator | Cannot satisfy NFR-12. Rejected at D-05 |
| **Longer PIN or alphanumeric** | More entropy, less reliance on the KDF | Gloved entry on a touch panel (NFR-07); operators will write it down | The usability failure produces a worse security outcome than the entropy gain |
| **Elevated session after step-up** | Fewer prompts for a supervisor doing several overrides | A supervisor who walks away leaves an elevated terminal | The attribution failure NFR-12 exists to prevent |

## Consequences

### Positive

- The station authenticates with the network entirely absent, which is what makes
  offline weighing real rather than partial.
- A stolen database does not yield PINs cheaply: ~100 ms × 10^6 candidates per
  credential, per salt.
- Badge enumeration is closed on **both** channels — message and timing.
- No elevated state exists for a later action to inherit.
- No native build dependency; the station rebuilds with plain `pnpm install`.

### Negative

- **No central revocation while offline.** A departed operator's credential stays
  valid on a disconnected station until it next syncs. Accepted, and worth stating
  plainly rather than discovering.
- Credential storage is the station's problem, so the database file is now a
  security asset. Disk encryption is a deployment concern this build does not cover.
- ~100 ms login latency, and it must not be optimised away.
- Six-digit PINs remain the weakest link. The KDF buys time against offline attack;
  it does nothing against shoulder-surfing, which is a floor-process concern.

### Risks

- **The cost parameter gets lowered.** The most likely future regression, and it
  would be invisible — logins get faster, nothing fails. *Mitigation*: a test
  asserts `N >= 2^15`, so weakening it fails the suite rather than passing review.
- **A future `maxmem` default change breaks verification.** *Mitigation*: set
  explicitly from the parameters rather than relying on the default.
- **Argon2id becomes clearly necessary** — for instance if PIN length cannot be
  increased and attack hardware improves. *Mitigation*: the `kdf` column stores the
  algorithm name per credential, so a migration can re-hash on next login without a
  flag day.

## Related

- **Stories**: `006/001-operator-login`, `006/002-session-persistence`,
  `006/003-supervisor-step-up`, `006/004-role-authorisation`
- **Requirements**: **NFR-12**, NFR-03, AC-09, FR-28, FR-23, NFR-07
- **Decisions**: D-03 (real login), D-05 (badge + PIN)
- **Open item**: the scanner-failure question (`005/003`) bears directly on this —
  with badge-scan login and no manual fallback, a dead scanner locks out every
  operator. This ADR does **not** settle it
- **Previous ADRs**: ADR-1 … ADR-4
