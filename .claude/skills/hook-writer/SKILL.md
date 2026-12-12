---
name: hook-writer
description: Write and score the script for a Wait Wut?! Short in the Zack D. Films pattern - 3 hook options, a dripped answer, an action beat, payoff and cta. Use before every storyboard, when a draft job's lines are being written or rewritten, or when the owner says a hook or script feels weak, slow or hard to follow.
---

# Hook writer (Wait Wut?!, 13 Dec 2026)

The script decides whether anyone stays past second 2. Our analytics on 12 Dec: about half of viewers
swiped away in the first 1-2 s, and every clip stalled near 1,000 views. This skill turns a sourced
topic into lines for `drafts/<id>.json`. It works with `docs/GUIDEBOOK.md` (sections 1, 5, 14, 15, 18),
which still wins on anything visual.

## Inputs
- The topic and its sourced facts (two sources per fact, guidebook section 10). No facts, no script.
- The hero object and what it can visibly DO on frame 1 (models in CLAUDE.md, props in code).

## 1. Write three hooks, each a different kind
Each hook = the voice line (`hook`) + the 2-line on-screen title + what frame 1 shows.

| Kind | Voice / title shape | Frame 1 |
|---|---|---|
| **Contradiction** (our best: ashtray 67.5% viewed) | "[Everyone knows X.] / So why [the opposite]?" | the object doing the "wrong" thing |
| **You, right now** (Zack style) | "You do this every day. / [One part] does all the work." / "If you [action], this happens." | the viewer's own hand-level action, already moving |
| **Cold open on the strange moment** | name the weird thing in 6 words; the title asks it | the strangest frame of the story, mid-motion, then the camera pulls out |

Rules for every hook:
- Voice line 6-14 words, readable title in under 1.5 s, one surprising word in [orange].
- A concrete object the viewer can picture. Never "Did you know…", a topic label or a year first.
- Opens a gap that the next 3 s start to close but do not finish.
- Frame 1 is motion of the real subject (not a wide establishing shot, not a static room).

## 2. Score them (0-2 each, max 12) and pick the highest
1. **Stop power:** would frame 1 + the first 4 words stop a thumb mid-scroll?
2. **Clear by 2 s:** question and object both obvious without sound?
3. **Gap:** is there a specific thing the viewer now needs to know?
4. **Personal:** does it touch something the viewer uses, sees or does?
5. **Truthful:** is every word supported by the sources (no clickbait we cannot pay off)?
6. **Short:** voice line 10 words or fewer scores 2; 11-14 scores 1; more scores 0.

Write the three hooks and their scores into the draft job as `"hookOptions": [{"kind", "say", "title",
"frame1", "score"}]`, so the owner can pick another one at the storyboard. Tie: prefer contradiction,
then "you".

## 3. Lines after the hook (Zack pattern)
- **Hint (by 3 s):** under 6 words, points at the part ("It's this little hole.").
- **Sting:** `{"id": "sting", "say": "", "silent": true}` right after the hint.
- **Explain lines:** one idea per line, 8-14 words, each ending on a reason to keep watching
  ("…but that's not the weird part."). Split anything over about 5 s so a new shot lands on each part.
  Second clue around the middle.
- **Action/mechanism beat (style v2):** when the answer is a mechanism, plan an exploded view: one line
  with id `explode` (parts come apart, named by labels, not by the voice) and one line with id
  `assemble` (snap back + the action carries on). Guidebook section 18.
- **Payoff:** one plain answer sentence in the last fifth to third, with `"gap": 0`.
- **cta:** "Now you know. Follow for one of these every day."

Voice style: friend telling a friend. Short words, present tense, "you". No "basically", "actually",
"in fact", "interestingly". Never speed the voice to fit; cut words instead.

## 4. Sound plan in the same pass
For every line change, add a hit: `{"beat": "<line id>", "kind": "whoosh"}` on camera moves,
`"click-firm"` / `"tick"` on small reveals, `"pop"` for labels and fact cards, `"impact-soft"` for
landings. Roles and aliases: `public/sfx/library.json`. Exploded view: `explode`, a `part*0.5` per part,
`assemble` at `assemble` + 0.42. Keep one sound per event (the `sfx-sync` skill explains placement).

## 5. Check before sending the storyboard
`python scripts/check_pacing.py drafts/<id>.json` must show no FAIL. Fix WARNs or say in the
storyboard message why one stays.
