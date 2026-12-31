# What the channel makes (owner, 15 Dec 2026)

Same concept as before: "Wait Wut?!", a friend sharing a surprising true story with a friend. What changed on
15 Dec is the scope and the kinds of idea.

## Tone and character (owner, 23 Dec 2026; wins over the lines below)
**The four clips that are "what am I the most":** tyre birthday, engines-out glide, windscreen dots, lightning. All passed 5K
on Meta; the tyre clip is the best, so its structure, style and storytelling lead (GUIDEBOOK section 26).
- A car and plane fan calmly telling a friend how something clever works. Not a road-safety advert, not a lecture.
- **Relatable and useful** (owner: "people can relate and it actually provides some useful fact that they can use in daily
  life"): a familiar vehicle, and the viewer leaves with a check to do or finally knowing why.
- **Hook rules (28 Dec, GUIDEBOOK 27):** nine words or fewer, about something the viewer has touched, sat in or seen, words a 10-year-old uses.
- **Line 1 holds a surprise** (not a "yet" sentence any more, 28 Dec). Useful alone isn't enough; never open as a how-to.
- Scale, records and trivia need the same contradiction and a clever reason, or they don't fit.
- **Same mood, fresh ideas (owner, 24 Dec):** "we keep the mood and tone for the content but we don't need to reuse everything so be
  creative." The voice, the story structure and the quality rules stay. The opening event, setting, camera, comparison and way of
  explaining should be new for each clip; reuse a model only when it suits the story, and leave the crash-test dummy out (owner, 31 Dec, GUIDEBOOK 24.29). Scripts still follow GUIDEBOOK 23, 24 and 26.

## Scope: transportation only
Everything people actually use to get around: cars, planes, trains, buses, bicycles, scooters (kick and
e-scooters), motorbikes, ships and ferries, plus the roads, airports, stations and safety gear around them.
- **Out:** gadgets, toys, computers, AI and general tech, unless the story is about a vehicle.
- **"5 facts" series keeps its old rules (owner, 15 Dec):** any subject from the channel's original world (brands,
  aircraft, gadgets, toys, companies), photos allowed as before. Game Boy (18 Dec) and LEGO (1 Jan) stay.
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

## Real knowledge in every story (owner, 15 Dec: "too shallow")
A fun fact alone isn't enough. Every single-fact clip must leave the viewer able to explain it to a friend:
- Explain the **how or why**, not just the what: the mechanism, the force, the rule or the money behind it.
- At least **two concrete, sourced details** a viewer couldn't guess (a number, a named part, a date, a test).
- Show the cause and effect on screen (the teardown or exploded view is where the knowledge lands).
- One clear takeaway sentence before the call to action. Still a friend talking: no jargon without a picture.
- The scan and the script check both ask: "what does the viewer actually learn here?" If the answer is one line of
  trivia, dig deeper or drop it.

## Posting
- **Every other day (owner, 20 Dec; was daily from 15 Dec)**, 19:30–21:00 Bangkok. The owner picks each clip;
  only ideas that might make a hit get made, and the time saved goes into quality.
- One "5 facts" a week on Fridays (old subject rules, see above).
- Never two of the same kind of transport back to back.
- Calendar: `research/calendar-december.md` (the project doc `claude/content-calendar.md` mirrors it).

## Visual look: realistic (owner decision, 15 Dec)
The channel moves to a more **realistic** look for machines and mechanisms, like his reference (a glowing jet-engine
cutaway). Our own scratch builds of complex machines are not trusted for facts any more.
- **Detailed 3D models made by modellers** may be used for teardowns, exploded views and the vehicles themselves
  (airliners, cars, trains, buses, scooters, bikes, ships). **Free models only** (owner, 15 Dec: no paid models).
  Allowed for now: CC0, CC BY, CC BY-SA, free royalty-free, and (owner, 15 Dec, because the channel earns nothing
  and is made to teach) CC BY-NC and free "editorial" licences. Not ND (an exploded view changes the model).
  GPL-2.0 models (FlightGear aircraft, added 17 Dec for the airliners) count like CC BY-SA: free to use and
  change, credit the authors.
  Credit every CC model in the post description. Record every model in `public/models/LICENSES.md` (author, link,
  licence, credit line) and tag NC / editorial ones, so they can be swapped out before the channel monetises.
- Shortlist and how to get models into the repo: `docs/MODELS-SHORTLIST.md`.
- Prefer models with separate parts (so they can explode) and real-world scale. Even good models are "typical", not
  certified drawings: check the parts and the order against a real cutaway diagram before showing them as fact.
- Look: everyday scenes stay bright; "inside the machine" moments can go to a darker, lit-from-within look with glow
  and bloom (`r3f-postprocessing` skill), so the mechanism is the hero.

## Checking videos: the `eyes` skill
`.claude/skills/eyes/` (Claude Eyes, MIT, github.com/moritzkremb/claude-eyes) lets Claude watch a video: contact
sheets, on-screen text, cuts and an "editing DNA" (cuts per minute, shot lengths, hook pacing). Use it on our renders
before delivery and on reference clips the owner supplies. The command line tool installs on first use (the skill
says how). In the cloud workspace there is no local transcriber (whisper.cpp), which is fine for our clips since the
script is in the job file. It cannot fetch Instagram or TikTok links there; ask the owner for the file.
- First reading (15 Dec, `lightning`): 35 s, 3 shots, median shot 15 s, no cut in the first 3 s. Camera moves inside
  one 3D shot don't count as cuts, but it is a sign the picture changes less often than GUIDEBOOK section 15 asks.
