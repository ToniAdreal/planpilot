# PlanPilot

Turn a brief into a day-by-day plan you can actually follow.

## Problem

Most goals fail before they start. People write down a vague intention — "prepare for an exam", "launch a site" — with no breakdown, no time budget per day, and no way to tell whether they are on track. Generic to-do lists do not help: they do not understand a time budget, and they do not adapt the kind of work to the kind of goal.

## Solution

PlanPilot is a client-side planning agent. You type a natural-language brief with a time budget, for example:

> Prepare for a data structures exam in 5 days, 2 hours a day
> Launch a small portfolio site in 3 days, 3 hours a day

PlanPilot parses the brief, generates a typed day-by-day action plan, waits for your approval, then switches to an execution checklist with progress tracking and a timestamped activity log.

## How it works — the agent loop

1. **Brief** — you describe a goal, total days, and hours per day in plain language.
2. **Typed plan** — a deterministic parser extracts the topic, days, and hours per day, classifies the brief as study-type or build-type, and generates steps:
   - Study-type: `learn / practice / review`
   - Build-type: `build / test / ship`
   - Every step has a duration and a concrete checkpoint ("you can explain…", "the link works…").
   - The UI shows total hours and a per-day breakdown, and step counts and types adapt to the brief.
3. **Approve / edit** — nothing executes until you approve. Remove any step, or add a custom step (title, type, day, duration) first.
4. **Execute** — check steps off; a progress bar updates as you go.
5. **Activity log** — every agent action is recorded with a timestamp: brief received, plan generated (with step count), plan approved, step completed, plan completed. The plan is auditable, not a black box.

## Quick start

No build step, no install, no API key.

- **Option A:** open `index.html` in any modern browser.
- **Option B:** serve the folder statically, for example:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

The app is GitHub Pages compatible: publish this folder as-is.

## Features

- Brief input with three preset example briefs
- Deterministic brief parsing (topic, days, hours per day, goal kind)
- Typed plan generation that adapts to study-type vs. build-type briefs
- Total hours and per-day breakdown
- Approve / edit flow: remove steps, add custom steps
- Execute mode with checkboxes and a progress bar
- Timestamped activity log (audit trail)
- "How it works" section explaining the agent loop
- Fully offline core flow: no network calls, no accounts, no paid services

## Tech

- Plain HTML, CSS, and JavaScript — a single page, no framework, no build step
- Inter font with system fallbacks, one accent color
- All state lives in the browser session; nothing is sent anywhere

## Honest AI disclosure

- **AI-assisted development:** this project was built with AI assistance, and that is disclosed here on purpose.
- **Deterministic-first design:** the planning agent itself is rule-based and deterministic. Given the same brief, it produces the same plan, and you can read exactly why in `app.js`.
- **Optional LLM adapter:** an LLM adapter is documented in the code (`LLM_ADAPTER` in `app.js`) and is **off by default**. The full app — parsing, planning, editing, execution, and logging — works with no API key and no network access.

## License

MIT — see `LICENSE`.
