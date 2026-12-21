# Evidence Manifest

Submission evidence for the AI-DLC lab, one row per artifact named in `Workbook.md`. Flat files live in this
folder; the three folder-style submissions have their own subfolder.

**Status key**: ✅ captured · ⬜ outstanding · 🟡 source artifact exists, screenshot outstanding

## Part A — Bootstrap

| Step | Artifact | Status | Where to capture it |
|---|---|---|---|
| 0 | `STEP-00-git.png` | ⬜ | `git log --oneline` / `git remote -v` in the terminal |
| 1 | `STEP-01-files.png` | ⬜ | `ls docs/` showing `brief.md` and `customize-weighing-station.html` |
| 2 | `STEP-02-installation.png` | ⬜ | Terminal after `npx specsmd@latest install` completes |
| 3 | `STEP-03-master-agent.png` | ⬜ | Master agent output in the session |
| 4 | `STEP-04-dashboard.png` | ⬜ | specs.md dashboard in the browser |

## Part B — Inception

| Step | Artifact | Status | Where to capture it |
|---|---|---|---|
| 5 | `STEP-05-context-analysis.png` | ⬜ | `analyze-context` output; the three files in `memory-bank/standards/` |
| 6 | `STEP-06-intent.png` | ⬜ | Intent creation output in the session |
| 6 | `STEP-06-intent-file.png` | 🟡 | Preview of `memory-bank/intents/001-.../inception-log.md` |
| 6 | `STEP-06-GATE-APPROVED.png` | ⬜ | The `APPROVE INTENT` exchange |
| 7 | `STEP-07-requirements.png` | 🟡 | Preview of `requirements.md` — FR index or the NFR tables |
| 7 | `STEP-07-GATE-APPROVED.png` | ⬜ | The `APPROVE REQUIREMENTS` exchange |
| 8 | `STEP-08-ui-analysis/` | 🟡 | See below |
| 9 | `STEP-09-system-context.png` | 🟡 | Preview of `system-context.md` — the Mermaid context diagram renders |
| 9 | `STEP-09-system-context.md` | ✅ | `memory-bank/intents/001-.../system-context.md` |
| 10 | `STEP-10-units.png` | 🟡 | Preview of `units.md` — *Requirement-to-Unit Mapping* shows 35/35 coverage |
| 10 | `STEP-10-unit-map.png` | 🟡 | Preview of `units.md` — the Mermaid dependency graph, colour-coded by wave |
| 10 | `STEP-10-GATE-APPROVED.png` | ⬜ | The `APPROVE UNITS` exchange — Checkpoint 3 passed 2026-12-21T09:45:39Z |
| 11 | `STEP-11-stories.png` | 🟡 | Preview of `memory-bank/story-index.md` — *Stories by Unit* table (62 total) or the *UI/UX coverage* mapping |
| 11 | `STEP-11-GATE-APPROVED.png` | ⬜ | Covered by the Checkpoint 4 exchange — stories were approved with the bolt plan |
| 12 | `STEP-12-bolt-plan.png` | 🟡 | Preview of `memory-bank/bolts/bolt-plan.md` — *The 45 bolts* table, or the *Execution waves* section |
| 12 | `STEP-12-INCEPTION-COMPLETE.png` | 🟡 | Preview of `inception-log.md` — the *Artifacts Created* table, now all ✅, plus `status: complete` in the frontmatter |

### `STEP-08-ui-analysis/`

| File | Status | Source |
|---|---|---|
| `screen-inventory.png` | 🟡 | `ui-analysis.md` §1 |
| `component-inventory.png` | 🟡 | `ui-analysis.md` §2 |
| `state-model.png` | 🟡 | `ui-analysis.md` §4 (component state + tolerance zones) and §7 (transition table) |
| `ai-analysis.png` | ⬜ | The agent's Step 8 output in the session |

## Part C — Construction

| Step | Artifact | Status | Notes |
|---|---|---|---|
| 13 | `STEP-13-bolt-list.png` | ⬜ | |
| 14 | `STEP-14-bolt-start.png` | ⬜ | |
| 15 | `STEP-15-plan.png` | ⬜ | |
| 17 | `STEP-17-dummy-data.json` | ⬜ | Seed scenario — unit `002-dummy-integrations` |
| 17 | `STEP-17-api-response.png` | ⬜ | |
| 18 | `STEP-18-api-results.png` | ⬜ | Dummy API test results |
| 19 | `STEP-19-batch-screen.png` | ⬜ | |
| 19 | `STEP-19-network.png` | ⬜ | Browser network tab — proves Rule 5 (data over HTTP, not hard-coded) |
| 19 | `STEP-19-test.png` | ⬜ | |
| 20 | `STEP-20-weigh-screen.png` | ⬜ | |
| 21 | `STEP-21-scale-switch.png` | ⬜ | 3 kg → 32 kg on selecting Sodium Sulphate |
| 21 | `STEP-21-scale-api.png` | ⬜ | |
| 22 | `STEP-22-tolerance-ui.png` | ⬜ | The five boundary cases: 93.4 / 93.5 / 94.0 / 94.5 / 94.6 |
| 23 | `STEP-23-five-component-demo.mp4` | ⬜ | **Continuous screen recording**, all five components |
| 24 | `STEP-24-overshoot-decision.md` | ⬜ | The A-08 decision — currently an open item |
| 24 | `STEP-24-overshoot-test.png` | ⬜ | |
| 24 | `STEP-24-overshoot-ui.png` | ⬜ | |
| 25 | `STEP-25-confirmation.png` | ⬜ | |
| 26 | `STEP-26-ui.png` · `-request.png` · `-response.png` · `-data.png` | ⬜ | OrgaTEX write-back |
| 27 | `STEP-27-ticket.png` · `-printer-api.png` · `-ticket-test.png` | ⬜ | |
| 28 | `STEP-28-ui-validation/` | ⬜ | `screen-1-comparison.png`, `screen-2-comparison.png`, `screen-3-comparison.png`, `validation.md` |
| 29 | `STEP-29-playwright-report/` | ⬜ | Full Playwright HTML report |
| 29 | `STEP-29-e2e-video.mp4` | ⬜ | |
| 30 | `STEP-30-failure-tests.md` | ⬜ | Device and integration failure behaviour |
| 31 | `STEP-31-project-status.png` | ⬜ | |
| 32 | `STEP-32-final-dashboard.png` | ⬜ | specs.md dashboard — needs restarting |
| 34 | `FINAL-EVIDENCE.md` | ⬜ | Requirement × UI × API × Code × Test matrix |

## Capturing screenshots on macOS

| Keys | Result |
|---|---|
| `Cmd+Shift+4`, then drag | Region → saves to Desktop |
| `Cmd+Shift+4`, then `Space`, then click | Whole window, with shadow |
| `Cmd+Shift+5` | Capture panel — set save location to this folder |
| Hold `Ctrl` with any of the above | Copies to clipboard instead of saving |

For markdown artifacts, open the file in VS Code and press `Cmd+Shift+V` for the rendered preview. Mermaid
diagrams in `system-context.md` and `units.md` render there and on GitHub.
