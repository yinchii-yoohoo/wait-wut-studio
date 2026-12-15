# What the channel makes (owner, 15 Dec 2026)

Same concept as before: "Wait Wut?!", a friend sharing a surprising true story with a friend. What changed on
15 Dec is the scope and the kinds of idea.

## Scope: transportation only
Everything people actually use to get around: cars, planes, trains, buses, bicycles, scooters (kick and
e-scooters), motorbikes, ships and ferries, plus the roads, airports, stations and safety gear around them.
- **Out:** gadgets, toys, computers, AI and general tech, unless the story is about a vehicle.
- **One exception kept by the owner:** "The first text message said Merry Christmas" (Tue 22 Dec, seasonal).
  Seasonal or date-tied stories like it may be slipped in now and then; the owner decides each one.
- Why: his clips about vehicles beat the tech ones on Facebook and Instagram (power symbol and computer bug were the
  lowest), and one clear subject helps the platforms find the right viewers.
- The 10 Dec rule still applies inside the scope: keep a spread across kinds of transport; never let picks turn it
  into an aviation-only channel.

## Five kinds of idea (the owner likes all five; 2 and 4 most)
1. **Hidden detail you see every day** (proven for us: fuel door, ashtrays, windscreen dots, cabin lights).
2. **Inside the machine:** a cutaway of how it works (engine, gearbox, brakes, oxygen generator). Needs the
   strongest visuals; see "Visual look" below.
3. **Scale:** compare its size to something everyone knows (an engine as wide as a plane's body).
4. **What if…?** A calm "what would happen if" with a reassuring, true answer (both engines stop, someone opens a
   door in flight). Never scary, never a crash shown.
5. **Myth vs fact:** "you think X, but actually Y", only when the answer is clear-cut and sourced.

Every idea must pass one test before it is pitched: **would someone send this to a friend?** It also needs one
"wow" shot, the picture people would screenshot.

## Posting
- **One post every day** (owner, 15 Dec: he wants to keep testing things), 19:30–21:00 Bangkok.
- One "5 facts" a week on Fridays, transport subjects only.
- Never two of the same kind of transport back to back.
- Calendar: `research/calendar-december.md` (the project doc `claude/content-calendar.md` mirrors it).

## Visual look: decision open (15 Dec)
The owner wants a cinematic look like his reference (a glowing jet-engine cutaway on a dark background), but not
at a huge effort per video. He also found that our own Blender builds of complex machines don't look like the real
thing and can't be trusted to show facts. Until he decides:
- Keep the current pipeline and rules (CLAUDE.md, GUIDEBOOK).
- Don't build complex mechanisms (jet engines, car engines, gearboxes) from scratch in Blender. Clips that need
  one wait for the decision (marked in the calendar).
- Option on the table: allow detailed, licensed 3D models made by modellers from real drawings (CC0 / CC BY,
  credited), lit in a dark "inside the machine" world with glow and bloom in Remotion, while everyday scenes stay
  bright. This would change the "no realistic models" rule, so it needs his yes.

## Checking videos: the `eyes` skill
`.claude/skills/eyes/` (Claude Eyes, MIT, github.com/moritzkremb/claude-eyes) lets Claude watch a video: contact
sheets, on-screen text, cuts and an "editing DNA" (cuts per minute, shot lengths, hook pacing). Use it on our renders
before delivery and on reference clips the owner supplies. The command line tool installs on first use (the skill
says how). In the cloud workspace there is no local transcriber (whisper.cpp), which is fine for our clips since the
script is in the job file. It cannot fetch Instagram or TikTok links there; ask the owner for the file.
- First reading (15 Dec, `lightning`): 35 s, 3 shots, median shot 15 s, no cut in the first 3 s. Camera moves inside
  one 3D shot don't count as cuts, but it is a sign the picture changes less often than GUIDEBOOK section 15 asks.
