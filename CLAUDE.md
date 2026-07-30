# tutor.training — Self-Directed Training Platform for Student Swimmers

Helps student swimmers plan, log, and get feedback on their **own training outside team practice**.
The goal is not to follow a coach's orders passively, but to become an athlete who plans
their own path and builds a self-feedback habit through records.

## Components

1. **Claude Code skills** (`.claude/skills/`) — conversational tools that create the data
   - `athlete-register` — register an athlete (training country, name, PBs by event)
   - `plan-week` — plan this week's training (target times derived from PBs)
   - `training-log` — log a training day (what went well / what to improve / remembered lap times)
   - `training-feedback` — expert swim-coach feedback based on plans and logs
2. **Web app** (`web/`) — static site builder that reads the data and emits an installable PWA.
   Deployed to GitHub Pages from the `main` branch (`docs/` folder). Five app destinations per
   athlete: Schedule / Timer / Log / Progress / More. The **training clock** (start/pause/finish)
   runs in the browser and stores segments in `localStorage`; its "Copy for log" block is what the
   `training-log` skill pastes into a log file, so the markdown stays the only permanent record.
   UI/UX and colour decisions live in `web/DESIGN.md` — read it before changing tokens or layout.

### Guided run (the step-by-step mode)

"Today" on Schedule answers *what* and *when*; on its own it never said what to actually do next.
So the app follows the day the way a fitness app does: today's plan is split into an ordered list
of steps (`web/lib/steps.js`), the current one is on screen with its time counting down, and when
that time runs out the next step comes up by itself.

- **Start never navigates.** The run happens on the screen it was started from — Schedule's
  now-card gets the same step runner the Timer has, and pressing *Start training* there never
  moves the athlete to another screen. Timer holds the full ordered list and is linked, not
  jumped to. (The same `localStorage` record drives every screen, so either one can run the day.)
- **Restart step** sits beside Pause/Finish during a guided run: it gives the current step's
  countdown its full estimate again and **leaves the training clock running** — the athlete
  redoing a set is still in the water, so `duration_min` stays measured and the readout never
  rewinds. It deletes nothing (the earlier stint stays as a second leg on the same step, and the
  step's actual still counts every minute), so it asks no confirmation.
- **Every step time is an estimate**, and the UI always says so. It is the minutes the plan itself
  authored ("Swim 90 min"), divided across that session's sets by the best signal available —
  an explicitly written "12 min" is **pinned** and never rescaled; otherwise reps × cycle time,
  then distance, then an even share. The parts sum to the header total exactly, so the runner can
  never contradict the plan. No total in the header → the UI says "about N min", not "N min".
- **Running late is recorded, not punished.** The clock rolling on to the next step does not mean
  the last one was done. If the athlete is still swimming, they tap *Still on step N* — the time is
  handed back to the step they were really on and flagged `behind`. That flag is the point of the
  feature: it is what tells them, in the log, which sets ran long.
- A step the athlete ticks off is `confirmed`; one the clock walked past is only `rolled over`, and
  the log block never reports the two as the same thing.
- **Safety and coaching lines are never timed steps** ("Stop that set and tell your coach the same
  day" must not become step 4 of 6 with a countdown). They render as session notes below the list,
  and `steps-check.js` fails the build if one leaks into the run.

## Language policy

**English is the default** for all user-facing text: skills, site, README, and generated data files.
Korean may be added later — keep wording easy to localize (no hard-coded string tricks), and if a
`lang` field or Korean variant is introduced, it must layer on top without breaking English defaults.

## Data structure (core contract)

All data is markdown + folders. Both the skills and the site builder follow this.

```
data/athletes/<slug>/
├── profile.md                      # frontmatter: name, slug, country, birth_year, gender + PB table
└── seasons/<season>/
    ├── season-plan.md              # year plan (phases: Winter Age Group / Spring / Summer ...)
    ├── weeks/<YYYY-Www>.md         # weekly training plan (e.g. 2026-W31.md)
    ├── logs/<YYYY-MM-DD>.md        # training log (one file per day)
    ├── feedback/<YYYY-Www>.md      # coach feedback (weekly)
    └── yearbook/
        ├── photos/                 # photos uploaded directly by parents (jpg/png/svg)
        └── records/*.md            # meet results and moments of the year (md)
```

### Season folder naming (differs by country — important)

- **USA-based athlete** (`country: USA`): USA Swimming season runs 9/1–8/31.
  Folder name is `2025-2026` style. Example: training in July 2026 → season `2025-2026`.
- **Korea-based athlete** (`country: KOR`): calendar year. Folder name is `2026` style.

Compute new season folders with this rule. Week numbers are ISO 8601 (`2026-W31`, Monday start).

### Clock fields in a log file (from the app timer)

`logs/<date>.md` frontmatter may carry `clock_in`, `clock_out`, `duration_min`, `clock_pauses`,
and `planned_min`, pasted verbatim from the app's Timer screen. `duration_min` is the only
**measured** duration in the system; `session:` is only what was intended, so the UI shows both
rather than letting one replace the other. If the timer wasn't used, the keys are absent — never
estimated.

### Guided run fields (when the athlete followed the steps)

The app walks the athlete through the day's sets one at a time (see **Guided run** above).
When it was used, the pasted block also carries `steps_total`, `steps_confirmed`, and optionally
`steps_behind` / `steps_missed`, plus a `## Step timing (from the app timer)` table of
`# | Step | Est | Actual | Result`. Reading these:

- **Est** is a share of the plan's own minutes, not a measurement. **Actual** is measured.
- `Result` is one of `on est` / `faster` / `over` / `behind` / `rolled over` / `not done`.
  `behind` means the athlete tapped *Still on step* — they told us that set ran long, which is the
  most useful line in the table for `training-feedback`. `rolled over` means the clock moved on and
  they never confirmed it, so it is **not** evidence the set was done.
- Paste the table verbatim; the per-step actuals always sum to `duration_min`.

### profile.md format

```markdown
---
name: Jaei Kim
slug: jaei-kim
country: USA          # USA | KOR
birth_year: 2013
gender: M             # M | F
registered: 2026-07-28
---

## Personal Bests

| Event | Course | Time | Date | Meet |
|-------|--------|------|------|------|
| 100 Free | SCY | 58.90 | 2026-03-14 | Spring JO |
```

- Course: `SCY` (25yd) / `SCM` (25m) / `LCM` (50m). USA athletes usually SCY+LCM, Korean athletes SCM+LCM.
- Time format: `m:ss.hh` or `ss.hh` (e.g. `1:02.45`, `55.20`).
- When a PB improves, edit the table row and keep the story of the old record in `yearbook/records/`.

### Pace targets — every main set gets PB-based target times

Weekly plans never say just "4 x 100 Free"; each main set carries **target times computed from the
athlete's current PB**. Details live in the `plan-week` skill. Summary:

| Zone | Purpose | Target per 100 (from PB100) |
|------|---------|------------------------------|
| EN1 (aerobic) | distance endurance base | PB + 12–15s |
| EN2 (threshold) | sustained endurance | PB + 7–10s |
| EN3 (VO2max) | race endurance | PB + 4–6s |
| SP (sprint) | speed, 25/50 reps | PB pace ± 1s |

## Web site build & deploy

```bash
node web/build.js                        # reads data/, writes static HTML to docs/
TT_TODAY=2026-07-29 node web/build.js    # pin "today" — makes a build reproducible
node web/test/render-check.js            # every chart draws marks at 320/640/1040px
node web/test/link-check.js              # relative links, five app screens, PWA assets exist
node web/test/clock-check.js             # the clock's elapsed/pause/log-block + step-runner arithmetic
node web/test/steps-check.js             # plan → steps: totals match the plan, safety lines never timed
cd docs && python3 -m http.server 3111   # local preview
```

- Builder is a dependency-free Node script; it parses md frontmatter/tables itself. Modules:

  | File | Responsibility |
  |------|----------------|
  | `web/build.js` | page assembly — 5 app screens per athlete (Schedule / Timer / Log / Progress / More) + a page per source document, plus the manifest, service worker, and icons |
  | `web/lib/dates.js` | UTC-only date math (ISO weeks, season folders, swim time parse/format) |
  | `web/lib/md.js` | frontmatter, inline markdown, tables, escaping |
  | `web/lib/metrics.js` | the KPI engine — timeline, aggregates, comparisons, streaks, retrospective prompts |
  | `web/lib/theme.js` | CSS custom properties + all app CSS; light/dark |
  | `web/lib/chart-runtime.js` | client-side SVG chart drawing (inlined into every page) |
  | `web/lib/components.js` | chart figures, KPI tiles, calendar grids, list rows, session cards, day detail |
  | `web/lib/clock.js` | the training clock — widget markup, the localStorage stopwatch, and the guided step runner |
  | `web/lib/steps.js` | a planned session → an ordered list of steps with estimated minutes |
  | `web/lib/pwa.js` | manifest, icons, cache-first service worker, install prompt |

- **Charts**: the runtime measures real container width and draws at device pixels — never a
  `viewBox`-scaled SVG, which would shrink 11px labels to 5px on a phone. Every chart ships a
  server-rendered `<table>` twin, so no value is hover-only. Palette in `theme.js` was produced by
  the `dataviz` skill's validator — **do not restep the series hues by eye or add a 7th; re-run it.**
- **KPI honesty rules** (documented at the top of `metrics.js`, and they matter more than the
  numbers looking good): nothing is estimated for a day with no log; `completed: partial` marks the
  day `approx` and the UI prefixes `~` rather than inventing a discount; week-over-week compares
  this week *to date* against last week *up to the same weekday*; a delta with no real previous
  value is replaced by prose, never rendered as "↓100%".
- All four tests run in CI before `docs/` is committed. **Run them after any web change** — they are
  the only automated check (no headless browser is available in this environment; `clock-check.js`
  runs `CLOCK_JS` against a small stub of the browser globals it touches).
- **Deploy**: GitHub Pages serves the `main` branch `/docs` folder. On push, the GitHub Actions
  workflow (`.github/workflows/deploy.yml`) rebuilds `docs/` and commits it back to `main`
  (guarded against retrigger loops). Contributors may also run the build locally and commit `docs/`.
- **PWA**: `manifest.webmanifest` uses relative `start_url`/`scope`; `sw.js` precaches the app
  shell (root + every athlete's five screens) cache-first so the timer works with no signal at the
  pool. Its cache version is the build date, so a deploy retires the installed shell. `link-check.js`
  asserts every precached path and manifest icon actually exists.
- All generated links must be RELATIVE (Pages serves under `/<repo>/`; absolute paths break).
  Every path in `build.js` derives from one `depth` value via `shell(depth)` — don't hand-count `../`.
- Node is installed via nvm: `export PATH="$HOME/.nvm/versions/node/v24.18.0/bin:$PATH"`

## Writing principles

- Default language: English. Swim jargon stays standard (Free, IM, EN2, taper...).
- The skills are used by kids (11–13). Keep questions short, friendly, one at a time —
  a back-and-forth conversation, not a form to fill.
- Feedback is encouragement-first — the goal is building a self-coaching habit, so lead with
  what went well (with the actual numbers), then give at most 1–2 specific corrections.
- Any sign of pain/injury in a log must be flagged and escalated to coach/parents first.
