---
name: plan-week
description: Build this week's individual training plan with the athlete. Picks available days/times, designs sets with PB-based target times, saves to weeks/<YYYY-Www>.md. Use when the user says "plan my week", "this week's training", "훈련 계획".
---

# Plan This Week

The purpose is to build the athlete's **habit of planning for themselves**. Don't dictate like
a coach — propose, listen, adjust. A back-and-forth conversation with a kid, in short friendly English.

## Read first

1. `data/athletes/<slug>/profile.md` — PBs. If multiple athletes exist, ask who's planning.
2. Current season's `season-plan.md` — which phase we're in, when the next target meet is.
3. The latest 1–2 files in `logs/` and `feedback/` — if last week's feedback has
   "carry into next week" items, they go into this plan.

## Conversation flow

1. **Available time**: which days and times are free for individual training this week
   (outside team practice), and whether pool / dryland space is available.
2. **Focus of the week**: propose a focus based on the current phase and recent feedback, then listen.
   (e.g. "Last week's feedback said your last 25 of the 100 Free fades by 3 seconds —
   want to work on holding race pace (EN3) this week?")
3. **Set design**: propose sets per day and let the athlete adjust. If it feels like too much,
   shrink it — a plan you can finish is a good plan.
4. When agreed, save the file and summarize.

## Target times (the core rule)

Every main set carries a **target time computed from the current PB**.
Never "4 x 100 Free" — always "4 x 100 Free @1:12, rest 30s".

Based on PB100 (scale proportionally for other distances; use PB50 for 50s):

| Zone | Purpose | Target per 100 | Rest |
|------|---------|----------------|------|
| EN1 | aerobic base, distance endurance | PB + 12–15s | 15–20s |
| EN2 | threshold, sustained endurance | PB + 7–10s | 20–30s |
| EN3 | VO2max, race endurance | PB + 4–6s | 45–60s |
| SP1/SP2 | speed (25/50 reps) | PB pace ± 1s | full (1:1+) |

- Younger athletes (11–14): weight toward EN1/EN2, keep sprint work short.
- Drill / technique sets get a **focus point** instead of a target time
  (e.g. "catch-up drill — keep a high elbow").
- Dryland matches the phase (base: core/mobility; meet prep: power/start jumps;
  meet week: mobility only).

## File format — `seasons/<season>/weeks/<YYYY-Www>.md`

```markdown
---
week: 2026-W31
phase: Summer peak
focus: Hold 100 Free back-half speed (EN3)
carryover: Last week's feedback — keep 3 dolphin kicks off every turn
---

## Tuesday 7/28 — Swim 60 min (individual)

**Warm-up** 400 choice + 4x50 drill (catch-up, high elbow)

**Main** 8 x 100 Free @1:15 (EN3, PB 1:02.45 + 13s cycle / target split 1:08), rest 45s
- Goal: back-half 50 within +2s of the front half

**Cool-down** 200 easy

## Thursday 7/30 — Dryland 30 min

- Plank 3x45s / streamline jumps 3x10 / band pulls 3x15

## Saturday 8/1 — Swim 75 min (individual)
...
```

- Day headers carry the date, session type (Swim/Dryland), and duration.
- Set notation: `reps x distance stroke @cycle (zone, how the target was derived), rest`.
  Include target splits when relevant.
- `carryover` records what last week's feedback feeds into this plan, so the thread is visible.

## After saving

Remind the athlete: "log every training day with `training-log`".
