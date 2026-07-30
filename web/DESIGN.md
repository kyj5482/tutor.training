# tutor.training — app design guide

The reference for how this product looks and behaves. It exists so that a new
screen can be built without re-deciding anything: pick the layout from
**Screen shapes**, the colour from **Tokens**, and the component from
**Components**.

The visual language is modelled on [Connecteam](https://connecteam.com)'s
employee app — the same problem shape as ours: a person on their feet, phone in
hand, who needs to see *the one thing happening now*, act on it in one tap
(clock in), and only then browse. Its tokens were read from the live
stylesheet (`assets/css/main.css`), not guessed. Where our needs differ —
charts, dark mode, accessibility floors — we extend, and the extension is
validated, never eyeballed.

## 1. Principles

1. **One job per screen.** A screen answers a single question. *My Schedule*
   answers "what am I doing and when"; it does not also show season charts.
   If a screen needs a second question answered, that is a second screen.
2. **The action is the biggest thing on the screen.** Connecteam's whole app
   funnels to one green *Clock in* button. Ours funnels to **Start training**.
   Everything else is context around that button.
3. **Thumb-first.** Primary navigation and the primary action sit in the bottom
   third of the phone screen. Nothing needed mid-session lives in a top corner.
4. **Progressive disclosure.** A day is a row → tap → a sheet with the sets →
   tap → the full document page. Never show step 3 on screen 1.
5. **The numbers stay honest.** Inherited from `metrics.js` and not negotiable
   by design: nothing is estimated for a day with no log, `~` marks approximate
   values, and a delta with no real baseline is replaced by prose. A design that
   needs a fake number to look good is the wrong design.
6. **Kids 11–13 read this.** Short labels, no jargon in UI chrome (swim jargon
   in *content* is fine and correct — EN2, taper, IM), friendly empty states
   that say what to do next.

## 2. Tokens

### 2.1 Brand

Read from Connecteam's stylesheet, then assigned roles here.

| Role | Light | Dark | Notes |
|------|-------|------|-------|
| `--brand` (ink / app bar) | `#201C44` | `#201C44` | their `--color-blue-darker`; 16.0:1 with white |
| `--accent` (primary action) | `#1672C7` | `#6BB4FF` | see 2.4 — the bright blue can't carry white text |
| `--accent-bright` (fills, chips) | `#2998FF` | `#2998FF` | their `--color-blue`; **decoration only** |
| `--accent-quiet` (tint fill) | `#EAF5FF` | `#26224A` | their `--color-blue-lighter` |
| `--highlight` (streaks, PBs) | `#FEC006` | `#FEC006` | their `--color-mustard`; carries `--brand` ink at 9.7:1 |
| `--live` (clock running) | `#0E8F14` | `#89E58E` | their green, stepped to pass text contrast |

Connecteam's own bright blue `#2998FF` is **2.99:1 on white and carries white
text at 2.99:1** — it fails WCAG AA for both. It is kept for large fills, chart
marks, and chips, and `--accent` is the darker `#1672C7` (4.92:1 with white)
wherever text or a small icon must read. This is the one place we deliberately
diverge from the source, and the reason is measured.

### 2.2 Surfaces and text

Navy-tinted neutrals, so the app reads as one family with the `#201C44` bar
rather than a grey app with a blue hat.

| Role | Light | Dark |
|------|-------|------|
| `--page` | `#F2F7FD` | `#181430` |
| `--surface-1` (cards) | `#FFFFFF` | `#211D40` |
| `--surface-2` (wells, rest days) | `#EAF0F8` | `#2A2650` |
| `--text-primary` | `#201C44` (14.9:1) | `#FFFFFF` (16.0:1) |
| `--text-secondary` | `#495057` (7.6:1) | `#B8C4D9` (9.1:1) |
| `--text-muted` | `#436984` (5.4:1) | `#8E9BB5` (5.7:1) |
| `--border` | `rgba(32,28,68,.10)` | `rgba(255,255,255,.14)` |

Every text pair above clears 4.5:1 on its own surface. `--text-muted` is the
floor — nothing lighter is allowed to carry text.

### 2.3 Type

| Role | Family | Size / weight |
|------|--------|---------------|
| Display (timer, hero figure) | Plus Jakarta Sans → system | 2.5–3rem / 650, `-.035em` |
| Headings | Plus Jakarta Sans → system | h1 1.45rem, h2 1.1rem / 700 |
| Body | Inter → system | 16px / 1.6 |
| Labels, chips | Inter → system | .78rem / 600–700 |
| Numerals in any metric | inherit + `tabular-nums` | — |

Both families are declared with a full system fallback stack and **no webfont
is loaded** — the site must work in a pool locker room on hotel wifi, and a
FOIT on the timer screen is worse than a different sans. `"Noto Sans KR"` stays
in the stack for the eventual Korean localisation.

### 2.4 Shape, elevation, motion

From Connecteam's `--tg-*` tokens, extended with a `--radius-lg` for our sheets:

| Token | Value | Used by |
|-------|-------|---------|
| `--radius-sm` | 5px | chips, dots, meters |
| `--radius-md` | 10px | buttons, inputs, calendar cells |
| `--radius-lg` | 16px | cards, tiles |
| `--radius-xl` | 30px | sheets, pills, FAB |
| `--shadow-sm` | `0 10px 20px rgba(11,56,88,.10)` | cards, tiles |
| `--shadow-md` | `0 15px 30px rgba(11,56,88,.15)` | sheets, sticky bars |
| transitions | 100 / 250 / 400ms | fast / medium / slow |

All motion is behind `@media (prefers-reduced-motion: reduce)`.

### 2.5 Chart palette — do not restep by eye

The categorical and sequential values are the **validated reference instance**
from the `dataviz` skill, re-run against *this* guide's surfaces after the
re-theme. Verbatim results:

```
light  #2a78d6,#eb6834,#1baf7a,#eda100,#e87ba4,#008300  on #ffffff
  PASS lightness band · PASS chroma floor
  PASS CVD worst adjacent ΔE 9.1 (protan) · PASS normal-vision ΔE 19.6
  WARN contrast: aqua 2.82, yellow 2.17, magenta 2.69 → relief rule
dark   #3987e5,#d95926,#199e70,#c98500,#d55181,#008300  on #181430
  PASS all five checks, contrast all ≥ 3:1
ordinal light  #86b6ef,#5598e7,#2a78d6,#184f95  on #ffffff  → PASS (light end 2.11:1)
ordinal dark   #256abf,#3987e5,#6da7ec,#9ec5f4  on #181430  → PASS (light end 3.29:1)
```

Two consequences that are **requirements, not preferences**:

- The light-mode WARN is legal only under the **relief rule**: every chart ships
  visible direct labels *and* a server-rendered table twin. Removing either
  makes the palette non-compliant.
- The ordinal ramp is **four tokens** (`--seq-1` … `--seq-4`), because the heatmap
  draws exactly four bins. The old five-step ramps FAILED the ordinal check —
  light end 1.32:1, and a 0.049 ΔL gap in dark — and were replaced with the
  passing four above. Token *n* is bin *n*: keeping the names positional is what
  stops the mapping drifting into an unvalidated step, which is how the failing
  `#cde2fb` end got drawn before.

Brand colours are **not** chart colours. `--accent-bright` never encodes a
series; if a chart needs a 7th hue, re-run
`dataviz/scripts/validate_palette.js` — do not add one by hand.

### 2.6 Status colours

Status is never colour-only; every one pairs with a glyph or a word.

| State | Light | Dark | Glyph |
|-------|-------|------|-------|
| Done / on target | `#0E8F14` (4.2:1) | `#89E58E` (10.4:1) | ✓ |
| Partly done | `#FEC006` | `#FEDF82` | ~ |
| Missed / over target | `#BE3A49` (5.0:1) | `#FF9E9E` (8.1:1) | ! |
| Planned / upcoming | `--text-muted` | `--text-muted` | ○ |
| Body flag (pain) | `#BE3A49` + left rule | same | ⚠ |

## 3. Screen shapes

### 3.1 The shell

```
mobile (<900px)                    desktop (≥900px)
┌──────────────────────────┐       ┌────┬─────────────────────────┐
│ 🏊 Jaei Kim ▾  ●0:42  ☾ │  bar  │    │ 🏊 Jaei Kim ▾ ●0:42 ☾  │
├──────────────────────────┤       │ ▤  ├─────────────────────────┤
│                          │       │ ◷  │                         │
│         content          │       │ ✎  │        content          │
│                          │       │ ▦  │      (max 1080px)       │
│                          │       │ ⋯  │                         │
├──────────────────────────┤       │    │                         │
│  ▤    ◷    ✎    ▦    ⋯  │  tabs └────┴─────────────────────────┘
└──────────────────────────┘         rail
   Sched Timer Log Prog More         ● = live pip, only while running
```

- **App bar** — `--brand`, sticky, 56px. Athlete name (tap = switch athlete),
  the live pip while the clock runs, theme toggle. No page title: the screen's
  own `h1` carries that.
- **Bottom tab bar** — 5 tabs max, icon + label, 56px + safe-area inset, fixed
  bottom, `--surface-1` with a top border. Active tab: `--accent` icon + label
  and a 3px top indicator. This is the primary nav on phones.
- **Side rail** — the same 5 destinations at ≥900px, 76px wide, icon over label.
- Tab set, left to right: **Schedule · Timer · Log · Progress · More**. Timer sits
  second because it is the screen reached mid-session, with wet hands, and the
  thumb should not have to travel past Log to get there. Season plan and Yearbook
  live under *More* — they are browsed monthly, not daily, and a tab is too
  expensive for them.
- The tab bar and rail appear on every athlete page, including the document
  pages, so `../` never becomes the only way back. The athlete list is the one
  page with no tabs — there is no athlete selected yet to have a Schedule.

### 3.2 Schedule (the home screen)

Answers "what am I doing, when, and did I do it".

```
┌ Today, Wed 29 Jul ─────────────┐   ← "now" card, always first
│ Swim · 60 min · EN2 threshold  │
│ 3,000 m planned                │
│ 6 steps, below. Start and the  │
│ one you are on moves to the    │
│ middle of the list             │
│ ┌────────────────────────────┐ │
│ │      ▶  Start training     │ │   ← the one primary action
│ └────────────────────────────┘ │
│ 1  Warm-up 600 choice  est 12:00│  ← the list, readable with JS off
│ 2  Drill 8x50 @1:15    est 14:00│
│ 3  Main A 6x200 @3:20  est 28:00│
└────────────────────────────────┘
      ↓ pressed — same card, no screen change
┌ Today, Wed 29 Jul ─────────────┐
│ ● Training now        00:42:17 │  ← sticks under the app bar all session
├────────────────────────────────┤
│ ┌────────┐ ┌────────┐          │
│ │ Pause  │ │ Finish │          │     session controls, two only
│ └────────┘ └────────┘          │
│ ✓  Warm-up 600      12:04 · on est│  ← done: ticked, receded
│ ✓  Drill 8x50       14:30 · over  │
│ ┏━ 3 ━━━━━━━━━━━━━━━━━━━━━━━━━┓ │
│ ┃ Main A 6x200 Free      4:12  ┃ │  ← THE current step: bigger,
│ ┃ @3:20 (EN1, 2:38)            ┃ │    centred on screen, and the
│ ┃ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░         ┃ │    only row with buttons
│ ┃ 4:12 left of 28:00 estimated ┃ │
│ ┃ ┌──────────────┐ ┌─────────┐ ┃ │
│ ┃ │✓ Done — next │ │↺ Restart┃ ┃ │
│ ┃ └──────────────┘ └─────────┘ ┃ │
│ ┃ Next: Main B 6x50 Fly        ┃ │
│ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
│ 4  Main B 6x50 Fly     est 9:00│  ← ahead: dimmed, still readable
│ 5  Cool-down 200 easy  est 4:00│
└────────────────────────────────┘
      ↓ ✓ Done pressed — step 4 opens RESTING
│ ┏━ 4 ┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┓ │  ← dashed: waiting for you
│ ┇ Main B 6x50 Fly     est 9:00┇ │    nothing counts down
│ ┇ Resting. Tap when you push   ┇ │
│ ┇ off — this time counts on    ┇ │
│ ┇ step 3.                      ┇ │
│ ┇ ┌──────────────┐ ┌─────────┐┇ │
│ ┇ │▶ Start step 4│ │◀ Still 3│┇ │
│ ┇ └──────────────┘ └─────────┘┇ │
│ ┗┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┛ │
[ Week | Month ]        ‹ W31 ›       ← segmented + nav
┌ calendar grid / week strip ────┐
└────────────────────────────────┘
Up next
  Fri 31 Jul  Swim 45 min  ○
  Sat 1 Aug   Dryland 30′  ○
```

Below *Up next* the screen ends with the **day detail** panel for the selected
day: tapping any calendar cell (or an *Up next* card) swaps that panel in place,
so plan and log are read side by side without leaving the screen. A document page
links back as `index.html#day-<iso>` and the hash opens that day.

Rules: the now-card is the only card with a filled primary button. A day with no
session shows "Rest day" as content, never as an empty cell — rest is part of the
plan. Three KPI tiles maximum here (sessions, distance, streak); the rest of the
numbers are Progress's job.

Once *Start training* is pressed the card stays put and becomes the run — the
whole list, the current step enlarged in the middle of it, the total pinned at the
top. Pressing a start button must never change screens (§3.3), so Schedule
carries the same list Timer does rather than sending the athlete somewhere else
to see what step they are on.

### 3.3 Timer

Read at a glance from a pool deck with wet hands. Unplanned days are one number
and two buttons; a **planned** day is a guided run, because a bare stopwatch
never answered "what do I do next".

```
unplanned day                     planned day (guided run)
                                  ┌────────────────────────────────┐
    Swim · 60 min planned         │ ● Training now       00:42:17  │ ← sticky
         00:42:17   ← 3rem        ├────────────────────────────────┤
    started 6:02 PM               │ ┌────────┐ ┌────────┐          │
 ┌──────────┐ ┌──────────┐        │ │ Pause  │ │ Finish │          │
 │  Pause   │ │  Finish  │        │ └────────┘ └────────┘          │
 └──────────┘ └──────────┘        │ ✓ Warm-up 600   12:04 · on est │
   (no steps, so no list, no      │ ✓ Drill 8x50    14:30 · over   │
    Restart, and no rest — a      │ ┏━ 3 ━━━━━━━━━━━━━━━━━━━━━━━━┓ │
    stopwatch is all there is     │ ┃ Main A 6x200 Free    4:12  ┃ │
    to be honest about)           │ ┃ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░░      ┃ │
                                  │ ┃ 4:12 left of 28:00        ┃ │
                                  │ ┃ ┌────────────┐ ┌────────┐ ┃ │
                                  │ ┃ │✓ Done—next │ │↺Restart│ ┃ │
                                  │ ┃ └────────────┘ └────────┘ ┃ │
                                  │ ┃ Next: Main B 6x50 Fly     ┃ │
                                  │ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
                                  │ 4  Main B 6x50 Fly    est 9:00│
                                  └────────────────────────────────┘

landscape (max-height:560px) — the same row, laid sideways
┌──────────────────────────────────────────────────────────┐
│ ● Training now                                  00:42:17 │
│ ┏━ 3 ━━━━━━━━━━━━━━━━━┳━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓ │
│ ┃ Main A 6x200 Free   ┃ ▓▓▓▓▓▓▓▓▓▓▓▓░░░░              ┃ │
│ ┃ @3:20 (EN1, 2:38)   ┃ 4:12 left of 28:00            ┃ │
│ ┃               4:12  ┃ ┌────────────┐ ┌────────┐     ┃ │
│ ┃                     ┃ │✓ Done—next │ │↺Restart│     ┃ │
│ ┗━━━━━━━━━━━━━━━━━━━━━┻━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
└──────────────────────────────────────────────────────────┘
```

Buttons are ≥48px tall and ≥120px wide. While running, the app bar shows a
`● live` pip so the state is visible from any screen.

Rules specific to the guided run:

- **The list is the runner.** There is no separate current-step panel: the row
  being swum grows, takes the controls, and is scrolled to the middle of the
  screen (`scrollIntoView({block:'center'})`, only on a step change — re-centring
  every tick would drag the buttons out from under a wet thumb). Restating the
  step in a second place is what split the athlete's attention on a phone.
- **The total is pinned, once.** `.clock .head` sticks under the app bar for the
  whole session and bleeds out to the card edge, so the elapsed time is in the
  same top-right place all session and the steps pass behind it, not through it.
- **The step is the action, so it takes the primary.** `Done — next step` is the
  only filled button on screen and `Finish` drops to the stop outline. Two
  primaries side by side is a coin toss with wet hands, and finishing early by
  accident costs the whole session's record. Session controls are **two**, never
  three: Pause and Finish. Everything belonging to the step is on the step.
- **Resting is a state with its own look.** After a tick-off the next step opens
  waiting: dashed border, `--surface-2`, no progress drawn, and the badge shows
  the *estimate* rather than a countdown, because nothing is counting. Its words
  say where the time is going — *"this time counts on step 3"*. Per §2.6 the
  border style and the sentence both carry it, never colour alone.
- `Still on step N` appears **only** while the current step is unstarted — the one
  moment the athlete needs to say "I wasn't done" — in the warning outline, never
  red. Running long is information, not a failure.
- Over the estimate reads `+5:20` in the badge and `5:20 over the 28:00 estimate`
  below it, meter in `--warning`. It never turns red and never scolds. The sign is
  load-bearing: `5:20` alone reads as time *left*.
- The step list is server-rendered in plan order and readable with JS off; the
  runtime only decorates. `is-now` and `is-done` pair their colour with a chip
  glyph, per §2.6.
- Every step time is labelled an **estimate** (§ CLAUDE.md *Guided run*), and the
  screen states once where those minutes come from. A measured number and a
  derived one must never look alike.
- **Start never navigates.** The run begins on whichever screen the athlete
  pressed Start on, and both Schedule and Timer carry the list. A screen change is
  disorienting when you press a button expecting a clock. This is the one place
  §1.1 yields: Schedule's question is "what am I doing", and mid-session that
  answer *is* the step.
- **Restart step** puts the current step's countdown back to its full estimate and
  **leaves the training clock running** — `duration_min` stays a measurement and
  the readout never rewinds. Nothing is deleted, so there is no confirm. Where the
  time goes depends on who was swimming: an unstarted step (the usual case) hands
  it to the step before, a started one keeps it as a first stint. In that second
  case the row adds `· 15:00 on it in total`, so a fresh countdown can never imply
  the earlier minutes did not happen. Plain outline, never `stop` red; offered only
  during a guided run.
- **Landscape has to work too.** Under `max-height:560px` the live row lays the set
  and its controls side by side, the readout shrinks, and `Next:` is dropped — a
  *Done* button below the fold is a *Done* button that does not get pressed. Keyed
  on height, not orientation, because a short laptop window has the same problem.

### 3.4 Log, Progress, More

- **Log** — leads with today (written, or a prompt to write it), then the planned
  days still missing a log, then every session reverse-chronologically. Each row
  is date, type, clocked minutes, condition, distance, status badge; the row links
  to the full log document.
- **Progress** — the chart screen. Unchanged in content; charts inherit §2.5.
- **More** — list rows first (Season plan, Yearbook, Switch athlete), then
  personal bests, then Install. Theme lives in the app bar, not here — it is a
  one-tap toggle, not a settings page.

## 4. Components

| Component | Rules |
|-----------|-------|
| **Button, primary** | `--accent` fill, white text, `--radius-md`, ≥44px tall, 600 weight. One per screen. |
| **Button, secondary** | transparent fill, `--border` outline, `--text-primary`. |
| **Button, danger/stop** | `#BE3A49` outline; filled only for an irreversible action. |
| **FAB** | *Not built.* Reserved for *Start training* when the now-card scrolls off; the live pip in the app bar covers the same need at no layout cost, so add it only if the pip proves insufficient. |
| **Card** | `--surface-1`, `--radius-lg`, `--shadow-sm`, 1px `--border`, 16–20px pad. |
| **Session card** | Card + type badge + duration + distance + status; clock control when the date is today. |
| **List row** | 56px min, label left, value/glyph right, whole row is the tap target. |
| **Chip / badge** | `--radius-sm`, .75rem, 700. Filled = state; outline = metadata. |
| **Segmented control** | `--surface-2` track, `--surface-1` active thumb + shadow, `aria-pressed`. |
| **Sheet** | *Not built.* Day detail is an inline panel on Schedule instead: no focus trap to get wrong, it survives JS being off, and it prints. Revisit only if a screen needs to interrupt. |
| **Clock** | State bulb + label and a `tabular-nums` readout on one row (`.head`), which sticks under the app bar while running; then the meta line, then exactly the buttons the state allows (idle → Start; running → Pause + Finish; paused → Resume + Finish; done → the copy block). **Two session buttons, never three** — step controls belong to the step. Never shows a disabled button. |
| **Step runner** | *Not a component.* The run happens **in the step list** — the current row is the runner. A page with a steps-carrying clock must render that day's step list, exactly one of them; the runtime pairs them by `slug` + `date`. |
| **Step list** | Ordered, one row per step: number chip, set text, coaching notes, and a right-aligned time — the estimate, becoming `actual · result` once run. During a session it is the runner: `.is-running` dims every row, `.is-now` enlarges the current one and fills its `[data-step-live]` slot with meter + status sentence + controls + next step, `.is-resting` marks it waiting. Not-timed session lines (safety rules) render below the list as plain notes, never as rows. |
| **KPI tile** | Label, value, optional meter/delta/sparkline. Delta obeys the honesty rules. |
| **Timer display** | `tabular-nums`, `aria-live="polite"` on minute change only — not every second. |
| **Empty state** | One sentence saying what to do, naming the skill that does it (`plan-week`, `training-log`). Never a bare "No data". |

## 5. Accessibility floors

Non-negotiable, and cheaper to keep than to retrofit:

- Text ≥ 4.5:1, non-text/UI ≥ 3:1. `--accent-bright` never carries text.
- Every tap target ≥ 44×44px, including calendar cells.
- Keyboard: every control reachable and visibly focused. Calendar cells with a
  session are real `<button>`s; empty ones are `<div>`s and are not focus stops.
- Status is never colour-alone (§2.6).
- Charts: direct labels + table twin (§2.5); the table is the fallback with JS
  off, so no value is hover-only.
- Timer announces at minute granularity; a per-second live region is
  unusable with a screen reader.
- `prefers-reduced-motion` disables all transitions.

## 6. Implementation map

| Concern | File |
|---------|------|
| Tokens + all app CSS | `web/lib/theme.js` |
| App shell, tabs, rail, screens | `web/build.js` |
| Cards, tiles, calendar, sheets, the step list | `web/lib/components.js` |
| Chart drawing | `web/lib/chart-runtime.js` |
| Clock (start/stop, localStorage) + the run painted into the step list | `web/lib/clock.js` |
| Plan → ordered steps with estimated minutes | `web/lib/steps.js` |
| PWA manifest, service worker, icons | `web/lib/pwa.js` |

Every link the builder emits is **relative** — Pages serves under `/<repo>/`.
After any change here: `node web/build.js && node web/test/render-check.js &&
node web/test/link-check.js && node web/test/clock-check.js &&
node web/test/steps-check.js`.
