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
2. **Web site** (`web/`) — static site builder that reads the data. Deployed to GitHub Pages
   from the `main` branch (`docs/` folder).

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
cd docs && python3 -m http.server 3111   # local preview
```

- Builder is a dependency-free Node script (`web/build.js`); it parses md frontmatter/tables itself.
- **Deploy**: GitHub Pages serves the `main` branch `/docs` folder. On push, the GitHub Actions
  workflow (`.github/workflows/deploy.yml`) rebuilds `docs/` and commits it back to `main`
  (guarded against retrigger loops). Contributors may also run the build locally and commit `docs/`.
- All generated links must be RELATIVE (Pages serves under `/<repo>/`; absolute paths break).
- Node is installed via nvm: `export PATH="$HOME/.nvm/versions/node/v24.18.0/bin:$PATH"`

## Writing principles

- Default language: English. Swim jargon stays standard (Free, IM, EN2, taper...).
- The skills are used by kids (11–13). Keep questions short, friendly, one at a time —
  a back-and-forth conversation, not a form to fill.
- Feedback is encouragement-first — the goal is building a self-coaching habit, so lead with
  what went well (with the actual numbers), then give at most 1–2 specific corrections.
- Any sign of pain/injury in a log must be flagged and escalated to coach/parents first.
