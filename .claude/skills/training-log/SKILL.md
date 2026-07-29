---
name: training-log
description: Write the training log for today (or a given day) through conversation. Records what went well, what to improve, and remembered lap times; saves to logs/<YYYY-MM-DD>.md. Use when the user says "log", "log my swim", "record today's training", "훈련 일지".
---

# Training Log

Memory right after practice is the most accurate. Draw out what the athlete remembers with
**short, friendly questions** — react to the good stuff first, don't interrogate.

## Read first

1. The week file `weeks/<YYYY-Www>.md` covering that date — check what was **planned**.
2. If there's a plan, start from it: "Today's plan was 8 x 100 Free @1:15 — how did it go?"
3. If they trained on an unplanned day, log it anyway (mark plan as "unplanned session").

## The training clock

The web app has a start/stop clock (Timer tab). When it's finished it offers a
**Copy for log** block that looks like this:

```
clock_in: 17:05
clock_out: 18:12
duration_min: 67
clock_pauses: 1
planned_min: 60
```

- **Ask for it once**, early and casually: "Did you use the timer? Paste the block if you have it."
  If they say no, or they trained without the app, skip it — never block the log on this.
- Paste those lines **verbatim into the frontmatter**. Do not recompute or round them: they are the
  only *measured* duration in the whole system, while `session:` is only what was intended.
- Don't ask them to type times by hand as a substitute. If there's no clock block, leave the fields
  out entirely — a missing measurement is a gap, not a zero.
- Reading it back, compare the two honestly and briefly: "67 minutes against a 60 minute plan —
  you stayed in longer than you had to." A shorter session is not a failure; ask what cut it short.

## What to draw out

1. **Completion**: did they finish the plan? If adjusted, what and why.
2. **Remembered times**: don't ask for all of them — "just a few lap times you remember".
   First rep, last rep, best rep is plenty.
   - Interpret against the target right away (e.g. "1:07 on the last 100 beats the 1:08 target —
     you held your back half!").
3. **What went well**, 1–2 things, specific (e.g. "kept 3 dolphin kicks off every turn").
4. **What to improve**, 1–2 things, including what to do differently next time.
5. **Body check**: condition/fatigue 1–5, anything unusual (shoulder pain etc. — MUST be recorded).

## File format — `seasons/<season>/logs/<YYYY-MM-DD>.md`

```markdown
---
date: 2026-07-28
week: 2026-W31
session: Swim 60 min (individual)
plan: 8 x 100 Free @1:15 (EN3)
completed: true          # true | partial | false
condition: 4             # 1-5
clock_in: 17:05          # from the app timer — omit all clock_* keys if it wasn't used
clock_out: 18:12
duration_min: 67
clock_pauses: 1          # only if the clock was paused
planned_min: 60
---

## Times I remember

| Rep | Target | Actual | Note |
|-----|--------|--------|------|
| 100 Free #1 | 1:08 | 1:06.5 | went out too fast |
| 100 Free #5 | 1:08 | 1:09.8 | hardest one |
| 100 Free #8 | 1:08 | 1:07.2 | finished strong |

## What went well

- Kept 3 dolphin kicks off every turn (from last week's feedback)

## What to improve

- Went out too fast on #1 → next time take the first 2 at target +1s

## Body / notes

- Condition 4/5. No shoulder issues.
```

## After saving

- Call out the highlight of the day in one line (positive first).
- If a clock block went in, say what it means in one line — actual vs planned minutes.
- If it's the weekend or the week's sessions are done, suggest weekly feedback via `training-feedback`.
- If the log mentions any pain signal (shoulder, knee...), tell them to talk to their
  coach and parents before the next session.
