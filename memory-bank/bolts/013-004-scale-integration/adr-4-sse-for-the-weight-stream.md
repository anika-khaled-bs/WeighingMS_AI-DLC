---
bolt: 013-004-scale-integration
created: 2026-12-22T18:10:00Z
status: accepted
superseded_by: null
---

# ADR-4: Server-sent events for the live weight stream

## Context

**NFR-01** caps the lag between a weight existing at the scale and appearing on the
operator's display at **200 ms**. **IR-10** requires at least **10 readings per
second**.

Those two numbers interact in a way that rules out the obvious design. At 10 Hz the
sampling interval alone is 100 ms, so half the budget is spent before any software
runs. The remaining ~100 ms must cover device-to-station transport, station
processing, station-to-browser transport, and React render.

This is also the most-watched element in the product. The readout is the thing an
operator pours against; a laggy or stuttering number makes the station feel broken
regardless of whether every figure is correct.

`tech-stack.md` already names SSE. This ADR records *why*, because the reasoning is
not obvious from the choice and the first person to hit an SSE limitation will
otherwise reach for WebSockets without knowing what was weighed.

## Decision

**Server-sent events, one-directional, with commands over plain HTTP.**

- The device → station leg consumes the Dummy Scale's SSE stream.
- The station → browser leg re-exposes SSE (bolt 043).
- Tare, zero and scale selection are ordinary HTTP POSTs, **not** messages on the
  stream.
- Disconnection is detected by **sample-arrival timeout**, not by a heartbeat.

## Rationale

**Polling is arithmetically excluded.** A poll interval must be shorter than the
budget it consumes. At 100 ms remaining, a 100 ms poll spends the entire allowance on
interval alone and delivers an average lag of half the interval *plus* request
latency. Shorter intervals turn the station into a request generator for a value
that changes 20 times a second. There is no interval that both meets the budget and
is sane.

**WebSockets would work, and buy nothing here.** The stream is strictly one-way:
weights flow down, and nothing flows up on that channel. A bidirectional protocol
brings a handshake, a sub-protocol to define, manual reconnection logic, and proxy
configurations that silently drop idle sockets. SSE reconnects automatically — which
also serves IR-13 — and is plain HTTP all the way down, so it works through whatever
the dyehouse network puts in the path.

Keeping **commands off the stream** is the detail that makes the one-way choice hold.
The temptation is to send a tare command up the socket once you have one; then the
stream is bidirectional, ordering matters, and a dropped reconnect loses a command
rather than a replaceable sample. Separating them means a lost sample is irrelevant —
another arrives in 50 ms — while a lost command returns an HTTP error the caller can
see.

**Detecting loss by silence** rather than by heartbeat follows from the sample rate
being high. If samples stop at 20 Hz the instrument is gone; a heartbeat would add
traffic to discover something the data already shows. A real scale being unplugged
sends nothing, so silence is also the honest simulation.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| **HTTP polling** | Simplest; no streaming state; trivially debuggable | The interval alone consumes the entire remaining budget; average lag is half the interval plus request latency; generates constant traffic | Arithmetically cannot meet NFR-01. Not a judgement call |
| **WebSocket** | Bidirectional; mature; handles commands and data on one connection | Handshake and sub-protocol to design; manual reconnection; idle sockets dropped by proxies; invites putting commands on the stream | Pays for bidirectionality the stream does not use. SSE's automatic reconnect is the feature that actually matters |
| **SSE for data, WebSocket for commands** | Each leg optimal | Two connection lifecycles to manage and reason about | Commands are infrequent and request/response shaped. Plain HTTP is simpler and already works |
| **Long polling** | Works through anything | Reconnect per message at 20 Hz is absurd | Degenerate at this rate |

## Consequences

### Positive

- The transport half of the NFR-01 budget is **measured, not assumed** — `p95 ≤
  100 ms` is asserted by a test against the real dummy over a real socket.
- Automatic reconnection is free, so a brief network blip self-heals without
  reconnection code to get wrong.
- A lost sample is harmless; another arrives in 50 ms. Nothing on the stream needs
  delivery guarantees, which is why the stream can be this simple.
- Disconnection detection costs no extra traffic.

### Negative

- SSE is text-only. Weights are decimal strings anyway (NFR-16), so this costs
  nothing here, but a future binary payload would need rethinking.
- Browsers historically limit concurrent SSE connections per origin over HTTP/1.1.
  One station watches one scale, so the limit is not reachable — but it is a real
  constraint if the UI ever opens a stream per component.
- Commands being a separate channel means two failure modes to surface rather than
  one.

### Risks

- **The render half of the budget is still unmeasured.** This bolt proves transport
  is not the bottleneck; it does **not** prove NFR-01 is met end to end. Bolt `043`
  owes that measurement, and at 20 Hz a naive re-render of the whole view will miss
  it. Recorded here so that bolt knows the transport allowance it has already spent.
- **Proxy buffering.** An intermediary that buffers responses would destroy the
  latency guarantee invisibly. Mitigated with `X-Accel-Buffering: no` and
  `Cache-Control: no-transform`, but a misconfigured dyehouse proxy could still do
  it. Worth checking on first real deployment.

## Related

- **Stories**: `004/001-live-weight-stream`, `012/006-weigh-readout`
- **Requirements**: **NFR-01**, **IR-10**, IR-13, FR-15, FR-30
- **Standards**: `tech-stack.md` names SSE; this ADR supplies the reasoning
- **Previous ADRs**: ADR-3. The shared theme is choosing the mechanism that makes
  the failure mode visible rather than the one that is most capable
