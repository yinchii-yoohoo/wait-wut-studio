---
name: hook-writer
description: Write and check the script for a Wait Wut?! Short - an event-now opening, a but/so chain of problems and fixes, stakes, numbers you can feel, one everyday comparison, and an ending that closes the loop. Use before every storyboard, whenever a draft job's lines are written or rewritten, or when the owner says a hook or script feels weak, slow, shallow or hard to follow.
---

# Script writer (Wait Wut?!, rewritten 17 Dec 2026)

Built from the word-for-word scripts of 8 breakout transport Shorts (guardrail ends 9.4M, gauge-changing train 1.1M
from a 938-sub channel, square windows 1.5M from a 1.7K-sub channel, windshield wiper, sand on rails…). Evidence
and sources: `research/2026-12-17-script-study.md`. GUIDEBOOK sections 1, 14, 15 and 19 still win on visuals.

The owner's brief: **scientific, not general, but in simple words.** Scientific here means the viewer can rebuild
the cause and effect in their own head. Simple means short sentences, everyday words, one comparison for the hard
part. It never means fewer facts.

## Inputs
- The topic and its sourced facts (two sources per fact, guidebook section 10). No facts, no script.
- What the object visibly does at its strangest moment (that is frame 1).

## 1. The opening (0-3 s): an event happening now
Write the first line as the strangest moment, in present tense, with the object named:
**"This [thing] just [did something odd], [with a detail that makes it worse]."**
- "This car just hit the end of a guardrail, and the rail peeled away like a ribbon."
- "This train just did the splits, with people on board."
- Variant for things everyone does: "Your windshield gets so wet you can't see a thing."
Rules: 8-14 words; the strange part in plain words (a picture, not a term); no year, no name, no brand first; don't
ask the question out loud when the picture already asks it. The on-screen title is the same idea in 2 lines with one
[orange] word. Write 3 options and pick with the score in step 6.

## 2. Stakes (by about 5 s): what goes wrong without the trick
One line that names the bad outcome the mechanism prevents: "If it hadn't, it would've dropped between the rails."
"A plain end spears into the car." Calm and true (no crash shown, guidebook tone), but concrete.

## 3. The middle: a chain of problems and fixes ("but… so…")
Explain the mechanism as a sequence of design decisions, each one caused by the one before:
problem → **so** a fix → **but** a new problem → **so** a better fix → … → the real design.
- Aim for one turn ("but" or "so") every 4-6 seconds; at least 3 in the clip.
- Each line = one cause and one effect, and one picture on screen (the exploded view or teardown shows the fix).
- No inventories ("Inside: a spring, a starter and a block"). Bring each part in at the moment it solves a problem.
- Second-person design voice works well: "So you add a timer…" ("you" are the engineer).

## 4. Make it feel real
- **Every number gets a feel:** a body, speed or everyday size ("17 inches wider", "240 km/h, 60 metres every second",
  "as hot as an oven on full"). At least 2 numbers per clip.
- **One everyday comparison** for the hardest step, said *before* the technical word (peanut bag tears at the notch →
  square corner; kitty litter on ice → sand on wet rails; a balloon → pressurised cabin).
- **Names and dates last.** People, companies and years go in the last third, one line, as the "and it's real" proof
  ("In real life, the first jet airliner broke apart because of this."). Never before 50 % of the clip.

## 5. The ending: close the loop and stop
- The payoff is one sentence that answers the opening event in its own words, ideally a callback to the opening picture.
- Stop right after it, or end on a line that leads back into frame 1 so the loop restarts.
- The spoken call to action is an owner rule (GUIDEBOOK section 8). If the job keeps it, keep it to the shortest form
  and never add a pause before it.

## 6. Score the three openings (0-2 each, max 12), pick the highest
1. **Event, not topic:** something is happening on frame 1.
2. **Clear by 2 s** without sound.
3. **Gap:** the viewer now needs one specific answer.
4. **Personal or physical:** something they use, see, or can feel (speed, weight, heat).
5. **True:** every word backed by the sources.
6. **Short:** 10 words or fewer = 2; 11-14 = 1; more = 0.
Save all three in the draft as `"hookOptions": [{"kind", "say", "title", "frame1", "score"}]`.

## 7. Voice
Friend to friend: short words, present tense, active verbs, about 3 words a second while talking (cut words, never
speed the voice). No "basically", "actually", "in fact", "interestingly", "its job is to". Sentences under 14 words.

## 8. Sound plan in the same pass
A hit on every line change (`whoosh` on camera moves, `click-firm` / `tick` on small reveals, `pop` on labels,
`impact-soft` on landings). Exploded view: `explode`, a `part*0.5` per part, `assemble` at `assemble` + 0.42.
Roles: `public/sfx/library.json`.

## 9. Check
`python scripts/check_pacing.py drafts/<id>.json` must show no FAIL; it now also checks the but/so chain, stakes,
early names and dates, sentence length and words per second. Fix WARNs or say in the storyboard why one stays.

## Worked example (oxygen masks, 17 Dec rewrite)
Before: "This mask gives you oxygen, but there's no tank." → list of parts → "So the oxygen isn't stored."
After: event ("This mask just dropped, and there's no oxygen tank behind it.") → hint (the can) → stakes/problem
(a tank for every row is heavy and must stay full for years) → so a solid block → but a block needs heat → so the
pull fires a spring starter → it smoulders like a candle → numbers with a feel (12-20 minutes; as hot as an oven) →
payoff callback ("…made right above your seat, the second you pull"). See `drafts/oxygen-masks.json`.

## Test from 17 Dec (GUIDEBOOK section 20, next 4 clips)
No `sting` line and no `cta` line: set `"ending": "payoff"` and end on the payoff (at least ~2.2 s; the follow button
shows during it). Keep the hint and stakes on the real object to about 8 s, and never open the line after the hint
with "First, …".

