# tutor.training 🏊

**Plan your own swim training. Log it. Get feedback. Watch yourself grow.**

This is YOUR training notebook. Not your coach's, not your parents' — yours.
You talk to Claude, and Claude helps you plan your week, write your log, and
review how it went. Everything gets saved, and at the end of the season it
becomes your yearbook.

---

## 🚀 Getting started (one time only)

1. Open this project in **Claude Code** (ask a parent to help the first time).
2. Say hi and tell Claude you want to register:

   > **You:** I want to register as a swimmer

3. Claude will ask you a few easy questions, one at a time:
   - Your name and where you train (USA or Korea)
   - Your best times (PBs) — it's OK if you only remember one or two!
   - What you want to achieve this season

That's it. You're in. 🎉

---

## 📅 Every week: plan your training

**When:** Sunday evening or Monday, before the week starts.

> **You:** Let's plan my week

Claude will ask:

1. **"Which days are you free?"** — tell it the days you can swim or do dryland
   outside team practice (even one day is fine).
2. **"What should we work on?"** — Claude looks at your last feedback and suggests
   a focus. You can say yes, or pick something else. It's your plan.
3. **Claude proposes the sets** — with target times based on YOUR best times.
   Too hard? Say so. Too easy? Say that too. You build it together.

💡 A plan you can actually finish beats a giant plan you quit halfway.

---

## ✏️ After every practice: write your log

**When:** right after practice, while you still remember. Takes 3 minutes.

> **You:** I want to log today's training

Claude will ask things like:

- "Did you finish the plan?"
- "Tell me a few times you remember" — just 2 or 3 is perfect (first one,
  last one, best one)
- "What went well?" and "What would you do differently?"
- "How did your body feel, 1 to 5?" — **if anything hurt, always say so!**

---

## 🧑‍🏫 End of the week: get feedback

**When:** after your last session of the week.

> **You:** How was my week?

Claude reviews your plan and your logs like a real coach:
what you did well (with your actual numbers!), ONE thing to fix, and
what to carry into next week. Next week's plan starts from there —
that's how you get better every single week.

---

## 📖 Your Yearbook (for parents too!)

Every meet, every big moment of the season gets collected into a yearbook
you can replay like an album.

**Parents:** after a meet, you can add photos and stories directly:

1. Drop photos into:
   `data/athletes/<name>/seasons/<season>/yearbook/photos/`
2. Write a short story in:
   `data/athletes/<name>/seasons/<season>/yearbook/records/2026-08-16-summer-champs.md`

   ```markdown
   ---
   title: Summer Champs — first time under 1:06!
   date: 2026-08-16
   meet: Summer Age Group Championships
   photo: 2026-08-16-summer-champs.jpg
   ---

   What happened, how it felt, what coach said...
   ```

3. Commit and push — the yearbook page updates by itself.

**Season folders:** USA swimmers use `2025-2026` (the season runs Sep 1 – Aug 31).
Korean swimmers use `2026` (calendar year).

---

## 📱 The app

Everything you write shows up in the app:

**https://kyj5482.github.io/tutor.training/**

Five screens, one job each:

| Screen | What it's for |
|--------|---------------|
| **Schedule** | Today's session with the Start button, and the calendar around it |
| **Timer** | Start / pause / finish your training, big enough to read from the water |
| **Log** | Every session you've written, and the ones still missing |
| **Progress** | The long view — week, month, season, year over year |
| **More** | Season plan, yearbook, personal bests, install |

### Install it on your phone

Open the link, then **Share → Add to Home Screen** (iPhone) or
**menu → Install app** (Android). Installed, it opens instantly and the timer
**keeps working with no signal** — which matters, because pool buildings eat wifi.

### The training clock

Tap **Start** when you get in the water and **Finish** when you get out. The
time is kept on your phone, so it survives a locked screen or a reload.

When you're done, tap **Copy for log** and paste the block into the
`training-log` skill. That's what puts your real start time, end time, and
minutes into `logs/<date>.md` — the app times it, the markdown file remembers it.

The site rebuilds automatically when anything is pushed to `main`.
(One-time setup for the repo owner: Settings → Pages → Deploy from a branch →
`main` / `/docs`.)

Preview on your computer:

```bash
node web/build.js
cd docs && python3 -m http.server 3111    # open http://localhost:3111
```

---

## 🗣️ Language

Everything is in **English** for now. Korean support can be added later —
the data format and site are designed so Korean can layer on top.

## For the curious 🤓

- All your data is just markdown files in `data/athletes/` — you can read
  everything with any text editor. It's yours forever.
- The site builder is one dependency-free script: `web/build.js`.
- The look of the app — colours, spacing, screen shapes — is written down in
  `web/DESIGN.md`, including why each colour was allowed.
- The rules Claude follows live in `CLAUDE.md` and `.claude/skills/`.
