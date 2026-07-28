---
name: athlete-register
description: Register a new athlete. Collects training country, name, and per-event PBs through conversation, then creates data/athletes/<slug>/profile.md and the first season folder. Use when the user says "register", "new athlete", "add a swimmer", "선수 등록".
---

# Register an Athlete

Register a student swimmer. The users are kids — **ask one thing at a time**, in short,
friendly English. Never dump a long form of questions.

## Conversation flow

1. Ask for **name, training country** (training in the USA or Korea?), and **birth year** (gender optional).
2. Ask for **main events and PBs**, one event at a time: course (USA: SCY/LCM, Korea: SCM/LCM),
   time, date, meet name.
   - Events without a PB can be skipped. Get at least one.
   - If a time is ambiguous, confirm it (e.g. "1 minute 2.45" → `1:02.45`).
3. Ask lightly about **this season's goal** (e.g. "break 55 in the 100 Free"). This seeds season-plan.md.
4. Show a summary, get a thumbs-up, then create the files.

## Files to create

Follow the data contract in `CLAUDE.md`. Create:

1. `data/athletes/<slug>/profile.md` — slug is the name in kebab-case (e.g. Jaei Kim → `jaei-kim`)

```markdown
---
name: <Name>
slug: <slug>
country: USA | KOR
birth_year: <year>
gender: M | F        # optional
registered: <today YYYY-MM-DD>
---

## Personal Bests

| Event | Course | Time | Date | Meet |
|-------|--------|------|------|------|
| ... |
```

2. The season folder for today's date, with skeleton:
   - USA: season runs 9/1–8/31, folder `YYYY-YYYY` (July 2026 → `2025-2026`)
   - KOR: folder `YYYY`
   - `seasons/<season>/season-plan.md` — a draft with the goal and target meets. If meets aren't
     known yet, keep the phase structure and mark "update when meets are announced".
   - Directories `seasons/<season>/weeks/`, `logs/`, `feedback/`, `yearbook/photos/`,
     `yearbook/records/` (empty dirs get a `.gitkeep`).

### season-plan.md draft format

```markdown
---
season: 2025-2026
goal: <the athlete's stated season goal>
---

## Target Meets

| Phase | Meet | When | Status |
|-------|------|------|--------|
| Winter Age Group | (TBD) | December | update when announced |
| Spring | (TBD) | March–April | update when announced |
| Summer | (TBD) | July–August | update when announced |

## Phase Plan

Every phase combines swimming + dryland. Details get concrete in weekly plans (plan-week).

### 1. Fall base (Sep–Nov) — aerobic base + technique
### 2. Winter Age Group prep (Nov–Dec) — endurance + race pace
### 3. Spring season (Jan–Apr) — event specialization + Spring meets
### 4. Summer peak (May–Aug) — LCM transition, Summer meets (Elite / Sectional / Future)
```

For a Korean athlete, adapt phase names to the Korean meet calendar (winter training,
National Junior Sports Festival, summer nationals, etc.).

## After registering

Summarize what was created, then suggest planning this week's training with the `plan-week` skill.
