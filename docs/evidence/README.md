# Evidence Manifest

One row per artifact named in `Workbook.md`. **All 53 are present.**

The important column is **Provenance**, not Status. These artifacts were produced at two
very different times, and conflating them would misrepresent what the evidence shows.

| Provenance | Meaning |
|---|---|
| 🟢 **Captured** | Taken from the real running system or a real test run, at the time the step was done or re-captured identically since. Shows what it claims to show. |
| 🟡 **Rebuilt** | A document or data artifact rendered from the project's own durable records (memory bank, git, live API). The *content* is real and verifiable; the image was produced later. |
| 🟠 **Reconstructed** | The Workbook asked for a screenshot of a live agent session or approval gate. **That session was not captured at the time and cannot be honestly re-staged.** The image is built from the durable record the step left behind — the inception log, with its approval phrase and timestamp. It is evidence that the step happened, not a photograph of it happening. Each such image carries this warning on its face. |

Nothing here is a mock-up and nothing is invented. Where a moment is gone, the artifact
says so rather than simulating it.

## Part A — Bootstrap

| Step | Artifact | Provenance | Source |
|---|---|---|---|
| 0 | `STEP-00-git.png` | 🟡 Rebuilt | `git log`, branch, remote, commit count |
| 1 | `STEP-01-files.png` | 🟡 Rebuilt | `git ls-files` tree |
| 2 | `STEP-02-installation.png` | 🟡 Rebuilt | `.specsmd/manifest.yaml` + installed tree |
| 2 | `STEP-02-manifest.txt` | 🟢 Captured | Copy of `.specsmd/manifest.yaml` |
| 3 | `STEP-03-master-agent.png` | 🟠 Reconstructed | `master-agent.md` — the definition the activation loads |
| 4 | `STEP-04-dashboard.png` | 🟢 Captured | Live specs.md dashboard. **Shows today's state (100%, 45/45), not the empty project of Step 4** |
| 5 | `STEP-05-context-analysis.png` | 🟠 Reconstructed | Re-run of analyze-context; full output in `STEP-31-project-status.md` |

## Part B — Inception

| Step | Artifact | Provenance | Source |
|---|---|---|---|
| 6 | `STEP-06-intent.png` | 🟡 Rebuilt | Approved Intent framing in `requirements.md` |
| 6 | `STEP-06-intent-file.png` | 🟡 Rebuilt | Intent Overview + Scope sections |
| 6 | `STEP-06-GATE-APPROVED.png` | 🟠 Reconstructed | Inception log — Checkpoint 1, `APPROVE INTENT`, `2026-12-21T06:40:45Z` |
| 7 | `STEP-07-requirements.png` | 🟡 Rebuilt | FR-01…FR-35 / NFR-01…NFR-16 catalogue |
| 7 | `STEP-07-GATE-APPROVED.png` | 🟠 Reconstructed | Inception log — Checkpoint 2, `APPROVE REQUIREMENTS`, `2026-12-21T07:48:30Z` |
| 8 | `STEP-08-ui-analysis/` | 🟢 Captured | The 20-finding prototype analysis |
| 9 | `STEP-09-system-context.md` / `.png` | 🟡 Rebuilt | `system-context.md` |
| 10 | `STEP-10-units.png` | 🟡 Rebuilt | `units.md` — 12 units |
| 10 | `STEP-10-unit-map.png` | 🟡 Rebuilt | Unit dependency graph + five waves |
| 11 | `STEP-11-stories.png` | 🟡 Rebuilt | `story-index.md` — 62 stories |
| 12 | `STEP-12-bolt-plan.png` | 🟡 Rebuilt | `bolt-plan.md` — 45 bolts |
| 12 | `STEP-12-INCEPTION-COMPLETE.png` | 🟠 Reconstructed | Inception log close-out + Checkpoint 4 |

## Part C — Construction

| Step | Artifact | Provenance | Source |
|---|---|---|---|
| 13 | `STEP-13-bolt-list.png` | 🟡 Rebuilt | `bolt-list.md` — 45 rows |
| 14 | `STEP-14-bolt-start.png` | 🟠 Reconstructed | `001-001-weighing-kernel/bolt.md` frontmatter |
| 15 | `STEP-15-plan.png` | 🟡 Rebuilt | `ddd-02-technical-design.md` |
| 17 | `STEP-17-dummy-data.json` | 🟢 Captured | Seed scenario |
| 17 | `STEP-17-api-response.png` | 🟢 Captured | Live `GET /api/batches` on the dummy MES |
| 18 | `STEP-18-api-tests.txt` | 🟢 Captured | Test output |
| 18 | `STEP-18-api-results.png` | 🟢 Captured | Live run of the 85 dummy-device tests |
| 19 | `STEP-19-batch-screen.png` | 🟢 Captured | Live UI, view 1 |
| 19 | `STEP-19-network.txt` / `.png` | 🟢 Captured | Requests the browser actually made — Rule 5 |
| 19 | `STEP-19-test.png` | 🟢 Captured | Live Playwright run |
| 20 | `STEP-20-weigh-screen.png` | 🟢 Captured | Live UI, view 2 |
| 21 | `STEP-21-scale-api.png` | 🟢 Captured | Live `GET /api/scales` — the D-04 input |
| 21 | `STEP-21-scale-switch.png` | 🟢 Captured | Live UI on `SCALE-32KG`, kg and 3 decimals |
| 22 | `STEP-22-tolerance-tests.txt` | 🟢 Captured | Live run |
| 22 | `STEP-22-tolerance-ui.png` | 🟢 Captured | Yellow RGB, the ±0.5 g band |
| 23 | `STEP-23-five-component-demo.mp4` | 🟢 Captured | Real five-component run |
| 24 | `STEP-24-overshoot-decision.md` | 🟢 Captured | D-13 |
| 24 | `STEP-24-overshoot-ui.png` | 🟢 Captured | Live over-tolerance state, confirmation blocked |
| 24 | `STEP-24-overshoot-test.png` | 🟢 Captured | Live run |
| 25 | `STEP-25-confirmation.png` | 🟢 Captured | Live UI, last component confirmable |
| 25 | `STEP-25-transaction.json` | 🟢 Captured | Live `GET /api/status` |
| 26 | `STEP-26-ui.png` | 🟢 Captured | Live completion screen |
| 26 | `STEP-26-request.png` | 🟢 Captured | Station status: link + sync queue |
| 26 | `STEP-26-response.png` | 🟢 Captured | `GET /api/consumption` **at the dummy MES** |
| 26 | `STEP-26-data.png` | 🟢 Captured | `GET /api/active` |
| 27 | `STEP-27-ticket.png` | 🟢 Captured | Live UI after printing |
| 27 | `STEP-27-printer-api.png` | 🟢 Captured | `GET /api/tickets` at the printer |
| 27 | `STEP-27-ticket-test.png` | 🟢 Captured | Live run |

## Part D — Validation

| Step | Artifact | Provenance | Source |
|---|---|---|---|
| 28 | `STEP-28-ui-validation/` | 🟢 Captured | 3 screen comparisons + `validation.md` |
| 29 | `STEP-29-playwright-report/` | 🟢 Captured | Full HTML report |
| 29 | `STEP-29-e2e-video.mp4` | 🟢 Captured | The five-component run |
| 30 | `STEP-30-failure-tests.md` | 🟢 Captured | 11 failure scenarios |
| 31 | `STEP-31-project-status.md` / `.png` | 🟢 Captured | Read-only analysis |
| 32 | `STEP-32-final-dashboard.png` + `STEP-32-dashboard/` | 🟢 Captured | All three dashboard tabs |
| 33 | `STEP-33-final-validation.md` / `.png` | 🟢 Captured | Validation against the five sources |
| 34 | `../../FINAL-EVIDENCE.md` | 🟢 Captured | Traceability matrix |
| 35 | `STEP-35-demonstration/` | 🟢 Captured | Video, transcript, printed ticket |

## Regenerating

Everything marked 🟢 or 🟡 can be rebuilt from scratch:

```bash
pnpm dev                                  # start the stack
node scripts/render-evidence.mjs <in.md> <out.png>
```

The 🟠 items cannot be regenerated as true session captures by anyone, including the
original author. That is the honest position, and it is why they are labelled on their
face rather than quietly filed alongside the rest.

## What the evidence does not show

Stated here because a complete-looking manifest invites the opposite conclusion:

- **The dummies are our own work.** Every integration artifact shows the station talking
  to a device we built to a brief we interpreted. A real SETEX endpoint would be the only
  real test.
- **No operator has used this.** No gloved hands, no dyehouse lighting, no shift.
- **Green suites missed five real defects**, all found by opening the application and
  looking at it. See the defect lists in `STEP-28-ui-validation/validation.md` and
  `FINAL-EVIDENCE.md`.
