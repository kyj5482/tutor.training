---
name: training-feedback
description: Write weekly coach feedback based on the plan and logs; saves to feedback/<YYYY-Www>.md and derives carryover points for next week's plan. Use when the user says "feedback", "review my week", "how was my week", "피드백".
---

# Training Feedback (expert swim-coach view)

Review the week through the eyes of an experienced age-group swim coach. The goal is not to
grade — it's to help the athlete **plan their next week better on their own**.

## Read first (always data-driven)

1. That week's `weeks/<YYYY-Www>.md` — the plan.
2. All of that week's `logs/*.md` — the execution.
3. `profile.md` PBs, plus `season-plan.md` for the current phase and next target meet.
4. The previous week's `feedback/` — track whether last week's advice was applied.

If there are no logs at all, skip the review and gently say: "no record, no feedback" —
encourage logging instead.

## Feedback principles

- **Encouragement first**: lead with what went well, backed by the actual times.
- **Speak in numbers**: not "good job" but "you averaged 1:07.8 against a 1:08 target —
  EN3 pace is becoming yours".
- **At most 1–2 corrections**: fix-everything means fix-nothing. Pick the highest-impact one.
- **Phase fit**: was the training right for the current phase? (e.g. 3 weeks from a meet
  but only EN1 all week — point it out.)
- **Completion & condition trends**: repeated `partial` suggests the plan is too big —
  propose a volume cut for next week.
- **Pain signals come first**: if any log mentions pain, address it before any training advice.

### Reading a guided run's step table

Logs may carry `steps_behind` and a `## Step timing (from the app timer)` table (see
`training-log`). This is the athlete's own record of which sets ran long, so it is unusually good
material for feedback — use it, carefully:

- **`Est` is not a target.** It's the plan's minutes divided across the sets, so a step over its
  estimate is not a missed time the way a rep over its pace target is. Never grade against it.
- **`Actual` includes the rest taken after that set.** A step reading over can mean the set was hard
  or that the recovery was long, and the table cannot tell you which — so ask, or say both.
- **Look for the pattern, not the step.** One set over on one day is noise. The *same* set running
  `behind` three sessions running is a real finding: either that set is too big for the time, or the
  rest is drifting. Say which you think it is and put it in *carry into next week*.
- If the whole session consistently runs long, the plan's session length is the thing to change —
  that belongs in `plan-week`, not in a correction aimed at the athlete.
- `rolled over` is not evidence of anything. Don't build a point on it.
- Credit the honesty: tapping *Still on step* is self-observation, which is the habit this whole
  product is for. Worth naming in *what went well* the first time it shows up.

## File format — `seasons/<season>/feedback/<YYYY-Www>.md`

```markdown
---
week: 2026-W31
sessions_planned: 3
sessions_completed: 3
coach_grade: A well-absorbed week    # one-line summary
---

## What went well

- **Held EN3 pace**: 8 x 100 Free all under the 1:08 target except #5. The 1:07.2 on the
  final rep says your late-race endurance is coming.
- Applied last week's feedback (3 dolphin kicks off every turn) in every session —
  turning feedback into action IS the skill.

## One correction

- **Going out too fast**: #1 at 1:06.5 led to a 1:09.8 collapse at #5. Next EN3 set,
  take the first 2 reps at target +1s and practice negative splitting.

## Carry into next week (used by plan-week)

- [ ] First 2 reps of EN3 sets at target +1s (negative split rule)
- [ ] Dryland 1x → 2x (6 weeks out from the Summer meet, entering the power block)
```

## After saving

Connect forward: "start next week's plan from these carryover items (`plan-week`)".
The plan-week skill reads the "Carry into next week" section as its carryover input.
