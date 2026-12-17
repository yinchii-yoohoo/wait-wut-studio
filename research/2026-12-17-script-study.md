# Script study: what the breakout transport Shorts actually say (17 Dec 2026)

Why: the owner saw views, hook rate and hold rate falling and asked for scripts that are "more scientific, not so
general, but explained in simple language". Method: vidIQ outlier search (Shorts that beat their own channel's
average, last ~3 months, English, 300K+ views) for aviation, cars, and trains/ships/bikes, then the word-for-word
transcripts of 8 of the strongest explainers. 55 vidIQ credits used (95 left until 11 Jan). Our own retention curves
were not available (the channel isn't connected to vidIQ), so this compares our scripts with theirs, not our numbers.

## The 8 transcripts studied

| Video (channel, subs) | Views · breakout | Length | First line |
|---|---|---|---|
| Why Guardrail Ends Peel Away (Mildly Elsewhere, 135K) `e8vVDuKwd1A` | 9.4M · 46x | 0:35 | "This car just hit the end of a guard rail and the rail peeled away like a ribbon." |
| This Train Changes Its Wheels Without Stopping (Radco Films, 938) `eWxZWps78I0` | 1.1M · 191x | 0:57 | "This train just did the splits, with people on board." |
| Why Plane Windows Aren't Square (Iffy Life, 1.7K) `urZzY2a_aB4` | 1.5M · 679x | 1:05 | "He saw the corners off every window on his new jet." |
| How You Accidentally Invented the Windshield Wiper (Hidden Mechanic, 14K) `hh0RBgePMc8` | 580K · 4x | 0:57 | "Your windshield gets so wet, you can't see a thing." |
| Why Trains Pour Sand on Their Own Tracks (Shkzy Animation, 732) `Cflk88fHtHw` | 476K · 6x | 0:45 | "He poured sand on the rails right in front of his own train." |
| Why Fighter Jets Accelerate While Landing on Carriers (Hindi, 14K) `7tGOA1mmexw` | 669K · 3296x | 1:16 | "When a fighter lands on a carrier, the pilot pushes the throttle full forward instead of braking." |
| Why Is There a Spinning Wheel in the Cockpit? (Danger pays, 1.8K) `GAkx3qOPWQc` | 676K · 27x | 0:59 | "Why is there a wheel in the cockpit that keeps spinning on its own?" |
| How Can a Plane Fly for Hours Without an Engine? (Hindi, 5.8K) `r34C19SCcEM` | 2.7M · 30x | 0:41 | "This aircraft has no engine, yet it can fly for hours." |

Tiny channels (under 2K subscribers) reach a million views here, so the script and the idea carry these videos,
not channel size.

## What they do (and what our scripts do instead)

1. **Line 1 is an event happening now, not a topic.** Pattern: "This [thing] just [did something strange]", with
   the strange part named in plain words ("peeled away like a ribbon", "did the splits"). The question stays
   unspoken; the viewer asks it. Ours often open with a history fact ("Volvo invented this belt, then gave it
   away") or a description ("This mask gives you oxygen, but there's no tank").
2. **The middle is a chain of problems and fixes, joined by "but" and "so".** Guardrail: a plain end spears the car,
   *so* it was bent into the ground, *but* then it's a ramp and cars flip, *so* a steel head slides down and
   flattens it. Wiper: 7 "so"s and 5 "but"s in 57 s, about one turn every 5 s. This is the science: every line is a
   cause and its effect, so the viewer can rebuild the reasoning. Ours list parts ("Inside: a spring, a tiny
   starter, and a block…"): a list explains *what*, a chain explains *why*.
3. **They say what goes wrong without the trick.** "If it hadn't, it would've dropped straight between the
   rails." "It can spear into the car." "It falls into the sea." Stakes make a mechanism worth watching. Ours
   rarely say what would happen without the thing.
4. **Every number is turned into something you can feel.** "17 inches wider", "9 miles an hour", "240 km/h, more
   than 60 metres every second", "stopped in under 100 metres, in 2 to 3 seconds". Ours have numbers ("23
   seconds", "12 to 20 minutes") but don't anchor them.
5. **One everyday comparison carries the hard part.** Peanut bag that tears at the notch = square window corner.
   Kitty litter on an icy driveway = sand on wet rails. Balloon = pressurised cabin. Squeegee on a stick = wiper.
   The comparison comes *before* the technical word, never after.
6. **Names and dates come late or never.** The window story names nobody and gives the real history in one line near
   the end ("In real life, the first jet airliner broke apart…"). The train story ends with "For over a hundred
   years, everybody had to get off here." Ours put the inventor and year at about 5 s, right where viewers
   decide to stay (Volvo: Nils Bohlin, 1959; camera: Steve Sasson, 1975).
7. **They stop the moment the loop closes, and some loop back.** Endings land on the payoff image or a callback
   (peanuts tear at the notch → the window corner does the same). Wiper ends mid-sentence "All because…" so the
   loop restarts. None has a spoken follow line. Ours add "Now you know. Follow for one of these every day."
   (about 3 s after the answer, when viewers have no reason left to stay).
8. **Dense, short sentences.** About 3 words a second (guardrail 2.9, train 3.3, wiper 3.2), most sentences under
   12 words, active verbs, present tense. Ours run nearer 2.5 to 2.8 with longer clauses.
9. **The weakest of the eight is the most textbook.** The cockpit trim wheel clip ("its job is to help the plane
   maintain a stable flying attitude") still did well on a great question, but its middle is passive and abstract.
   Being simple means short concrete causes, not fewer facts.

## Topics that are breaking out right now (inside our scope)
- **Road safety hardware:** guardrail end terminals (three different channels: 9.4M, 8.4M, 5.3M), reflectors that
  want to be run over (1M), runaway truck ramps / brake failure (5.3M).
- **Rail tricks:** gauge-changing wheels (1.1M), sand on rails (476K), rocks under the track (438K), Japan's
  bullet train nose shaped like a bird (526K), a train parked full of rocks on a bridge in a flood (1.1M).
- **Aviation details:** round windows (1.5M; on our calendar 31 Dec), cockpit trim wheel (676K), carrier landing at full
  throttle (669K), gliders (2.7M), why tyres are designed to wear out (2.7M), why the high approach at Luxembourg (2.1M).
- **"How X becomes Y" builds** are the biggest numbers (a crate becomes a plane 14.5M, a plank becomes a car 2.3M),
  but they are a toy/crafting format, not ours.
- **Car mechanisms:** transmissions (616K), why trucks have 18 gears from one stick (719K), engine litres (552K).

## Turned into rules
The rules are in `.claude/skills/hook-writer/SKILL.md` (rewritten 17 Dec) and checked by `scripts/check_pacing.py`
(new checks: problem-fix chain, stakes, names in the opening, sentence length, words per second). GUIDEBOOK
section 19 summarises them.
