---
name: hook-writer
description: Write and check the script for a Wait Wut?! Short in the required event-chain structure (owner, 19 Dec) - the event on screen, the disaster that should have happened, the constraint, a chain of So-fixes and But-problems shown as visible events, and a payoff that loops into line 1. Use before every storyboard, whenever a draft job's lines are written or rewritten, or when the owner says a script feels weak, slow, shallow or hard to follow.
---

# Script writer (Wait Wut?!, rewritten 19 Dec 2026)

The required structure is GUIDEBOOK section 23. Evidence: a shot-by-shot watch of the guardrail-end Short (9.4M
views) and the gauge-changing train Short (1.1M) against our engines-out glide (`research/2026-12-18-viral-structure.md`),
plus the transcript study `research/2026-12-17-script-study.md`. Only the topic rule (transport, docs/CONTENT.md) is fixed.

**Why it works:** viewers stay while something is going wrong and they can't yet see how it ends. Every line must
either show danger or show a fix that creates the next danger. The answer is the LAST fix, never the second line.

## Before anything: the hook rules (28 Dec, GUIDEBOOK section 27; win over every hook line below)
Write eight hooks, nine words or fewer each, about something the viewer has touched, sat in or seen; words a 10-year-old uses; no "yet" sentence; clear with
the sound off; a new sentence shape. Send the best three.
No metaphors or comparison phrases anywhere in the script (owner, 29 Dec: childish). The answer comes after about 60 % of the script.

## First: the owner's voice (23 Dec, GUIDEBOOK section 26; wins where this file disagrees)
Read `jobs/tyre-birthday.json` before writing: its structure and storytelling lead. Line 1 holds a contradiction ("X, yet Y").
The event may be strange rather than dangerous. A calm friend, plain short sentences, one everyday comparison, no hype.

**Repeated words (owner, 24 Dec: "there is a lot of so and but"):** "so" and "but" at most once each per script, no two lines starting
with the same word. Join with the thing itself ("Even after it stops…", "That's why…", "Of course…") or nothing at all.

## Step 0: the topic test (before writing anything)
Write one sentence: "On frame 1 we SEE ___ happening to the real ___." If the blank isn't strange, dangerous or
seemingly impossible, find the angle where it is (a failure, the moment before disaster, the thing doing something
it shouldn't) or tell the owner the topic doesn't pass.

## Step 1: list the mechanism as a problem chain (research first, facts double-sourced)
Write the real engineering story as: naive design → what goes wrong → fix → what that fix breaks → fix → ... → the
design we have today. Keep ONE mechanism. Each "what goes wrong" must be something a 3D shot can show as an event
(a car flips, a wheel comes loose, a tyre bursts, a person flinches), not a number on a diagram.

## Step 2: write the lines (ids are fixed; the checker reads them)
| id | time | rule |
|---|---|---|
| `hook` | 0-3 s | "This [thing] just [did X]…", describing what's on screen. 6-14 words. No year, name, brand, "why", "did you know". |
| `disaster` | 3-7 s | What should have happened, shown: "If it hadn't, …" / "Normally this would …". Builds danger. Never the answer, never "but it's fine". |
| `constraint` | 7-12 s | Why the obvious fix doesn't work. One line. |
| `fix1` | | the first fix, shown working (join it naturally; not "So …" every time) |
| `problem1` | | what that fix breaks, shown happening (vary the joining word) |
| `fix2`, `problem2`, (`fix3`, `problem3`) | | 2-4 problems in total; a chain may start with a problem (`problem1` then `fix1`) |
| `payoff` | last ~5 s | The final fix = the real answer, shown as the calm version of frame 1 (same framing). Optional before/after contrast. Ends open so it runs into line 1 ("…even though", "…and let the train"). |

Sentence rules: one sentence = one shot of 2-3 s (split anything over 4 s); under 14 words; plain words a 12-year-old
knows, with the technical word only after the plain description ("a little windmill… it's called a ram air turbine"
is optional, never required). Numbers 0-2, only when the picture shows them. No history card, no lists of parts.
At least one shot of a person reacting where the topic has people.

## Step 3: write the shot list next to the lines
For every line add `"shot"`: what we SEE in that 2-3 s (subject, action, camera move). If a problem line's shot is an
arrow, a label or a counter, rewrite it as an event. The storyboard sheet shows one still per line.

## Step 4: job keys and the check
`"structure": "event-chain"`, `"ending": "payoff"`, `"style": "v2"`, `"voice": "af_heart+af_bella:0.35"`, `"speed": 1.05`,
`"delivery": "expressive"`, music `soft` with `"drop": {"beat": "constraint"}`. No `sting`, no `cta` line.
Run `python scripts/check_pacing.py drafts/<id>.json --real` (real voice) and fix every FAIL; explain any WARN you keep.

## Worked example (engines-out glide, rewritten in the structure)
- `hook`: Both fans spin down, the cabin goes quiet. "Both engines on this plane just died."
- `disaster`: The plane drops like a stone into the sea (the imagined outcome). "Most people think it would fall straight out of the sky."
- `constraint`: "But wings don't need engines. They need speed." (shown: air flowing over the wing)
- `problem1`: Stall shudder, a passenger grips the armrest. "But with nothing pushing, the speed drains away, and the wings start to quit."
- `fix1`: Nose tips down, speed comes back. "So the pilots point the nose down and trade height for speed, like coasting a bike downhill."
- `problem2`: The pilot pulls the stick, the flaps don't move. "But the engines also powered the controls."
- `fix2`: A little windmill drops out of the belly and spins; the flaps move again. "So this pops out and spins in the wind to bring them back."
- `payoff`: Touchdown, passengers stand up, same framing as frame 1. "And 306 people walked off a plane where…" → loops into "Both engines on this plane just died."
(Ids here follow the beat meaning; in a job, keep the order hook, disaster, constraint, then fixN/problemN, then payoff.)
