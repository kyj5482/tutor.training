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

### If they followed the steps (guided run)

On a planned day the Timer walks them through the sets one at a time, and the copied block then
also carries `steps_total` / `steps_confirmed` (plus `steps_behind`, `steps_missed` when they
apply) and a `## Step timing (from the app timer)` table:

```
| # | Step | Est | Actual | Result |
|---|------|-----|--------|--------|
| 1 | Warm-up 600 choice, easy and long | 12:00 | 13:20 | over |
| 2 | Main A 6 x 200 Free LCM @3:20 | 28:00 | 33:10 | behind |
```

- Paste the frontmatter keys and the whole table verbatim, keeping the table as its own section.
  Don't retype the numbers into your own words in the file.
- **`Est` is not a measurement** — it's the plan's minutes divided across the sets. Never present a
  step as "5 minutes late" as if the estimate were a deadline. `Actual` is the measured part.
- **`Actual` includes the rest they took after that set**, because that's when it was spent. So it's
  how long that part of the session took, not swim time — never read it as a pace.
- **`behind` is the useful one.** It means they tapped *Still on step* — they told the app that set
  ran long. That's a self-observation worth a question: "Main A took 33 against an estimated 28 —
  was that the rest, or were the 200s just hard today?" It goes in *what to improve* only if they
  say it should.
- **`rolled over`** means the clock moved on and they never confirmed the step. Don't record it as
  done, and don't assume it was skipped either — just ask.
- **`not done`** with `–` for an actual means they never started that step. Ask what happened before
  writing anything: running out of pool time and choosing to skip a set are different days.
- Lead with what the table shows going *right*: steps confirmed, anything at or under estimate.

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
steps_total: 6           # guided-run keys — only when they followed the Timer's steps
steps_confirmed: 5
steps_behind: 1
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
