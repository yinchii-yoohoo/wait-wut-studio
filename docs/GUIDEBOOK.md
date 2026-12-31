# Wait Wut?! video guidebook

**Every video in this project follows this guidebook. Read it before writing a script, a storyboard
or any code.** It locks in the look and workflow the owner approved. Reference build:
`plane-window-v3` (`src/plane2/PlaneWindow2.tsx`, owner-approved on 4 Dec 2026). Second example:
`src/fuel2/FuelArrow2.tsx`. The reference builds still show the look and the camera rules; their
length, opening and end card are the old format (section 1 and section 8 replace them).

If something here conflicts with an older file (`src/fuel/`, `src/mouse/`, `src/lego/`, `src/plane/`),
the guidebook wins. Those are the first batch, which the owner rejected (dark studio, hard to follow).
Never copy them.

**Retention rules (from 12 Dec 2026).** Sections 1, 2, 4, 5, 7, 8, 11, 12, 13, 14, 15 and 17 carry the production
rules from the 11 Dec performance analysis (Claude Doc "Wait Wut?! performance analysis and render
hand-off"). Clips stalled at about 1,000 views because viewers left in the first 1 to 2 s (YouTube:
54.3% swiped away; TikTok: 35 to 41% gone by 2 s), the middle had nothing pulling people forward, and
the 4 s silent end card cost the finish and the loop. Everything else (the real-world and hologram looks, models, Kokoro
`af_heart` at 1.05, the safe area, two sources per fact, the drafts → storyboard → owner approval →
render workflow) stays as it was. Evidence tags used below: **[Our data]** = Wait Wut?!'s own
analytics; **[YouTube]** = YouTube staff or help pages; **[TikTok]** = TikTok's creative guide;
**[Creator advice]** = third-party guides, an opinion and not platform policy.

---

## 1. The story (the content sets the length)

Tell it to a friend who knows nothing about the topic. One idea per shot.

- **Length (owner, 11 Dec):** no fixed length. The content sets it: say what the story needs, cut any
  line that adds nothing, and don't pad. Never speed up the voice to make a clip shorter.
- **Dropped beats:** no "1–2 everyday lines" beat and no bonus/history beat. A bonus fact stays only if
  it is one line and leads back into the hook.
- Evidence: [Our data] the best-held clips ran 39–46 s (ashtray 0:42 held 67.5%, plane window 0:39
  held 62.0%, LEGO 0:46 held 56.9%); only the 0:49 and 1:01 clips held badly (44.7% and 53.8%), and
  the 0:49 one also had a weak opening. Seven clips is a small sample, so the opening, pacing and ending
  rules matter more than the length. [YouTube] says there is no ideal length and the story should set it.

Beat order. Only the first 4–5 s have fixed times; everything after runs as long as the content needs:

| Time | Beat (line id) | What the viewer sees | Rules |
|---|---|---|---|
| 0.0–2.0 s | `hook` | The real subject, already in motion (section 14) | 2-line contradiction hook title (section 5) from frame 1; the voice reads it from frame 1. No music intro. |
| 2.0–4.0 s | first hint | Close-up on the part that holds the answer | A partial answer, e.g. "The answer is right here." This line ends the hook title. |
| about 4 s | `sting` stamp | A quick "Wait… Wut?!" stamp (about 0.5 s) over the cut into explain mode | No voice line and no pause: the narration runs straight from the hint into the first explain line, and the picture keeps moving under the stamp. A short sound effect marks it (section 7). |
| from 5 s | 3–4 explain lines | **Explain mode**: hologram blueprint or a 2D insert drawn in code | Each step reveals part of the answer; second clue around the middle of the clip (section 15). Orange marks the part that matters. |
| after the explain lines | payoff | Back in the real world: one clear answer sentence with visual proof | Full answer near the end (roughly the last fifth of the clip), never squeezed into the final seconds. Give this line `"gap": 0` so the call to action follows with no pause. |
| straight after the payoff | `cta` | Spoken call to action, then a cut back to frame 1 | "Now you know. Follow for one of these every day." No end card (section 8). |

The hook line is `captions: false` (the hook title shows it).
Name the last line `cta`, never `outro`: the `outro` id switches on the old orange end card
(`src/common/Outro.tsx`) and the 4.0 s `END_HOLD` in `voice/tts.py`. Single numbers get a FactCard
(section 5), inside the explain or payoff beats. Real people: no pop-up name card any more (section 22).

## 2. The worlds (look)

There are two looks, used in this order:

1. **Real world**, for the opening and the payoff:
   - daylight `DaySky` + `Clouds` (`src/common/env.tsx`)
   - light, friendly ground and props
   - trees and soft colours
   - the Blender hero model in its real paint
2. **Explain mode**, between the sting and the payoff:
   - hologram blueprint: `HoloEnv` (deep blue `#0B1A3A`, grid, specks), cyan lines `#7FD8FF`, blue fill `#2A7FD4`, brand orange for the answer
   - 3D objects go see-through: `HoloShape`, or the model's `holo` prop (`<BlenderHatchback holo={1} />`)
   - **2D inserts** (gauges, icons, dials, diagrams, maps) are drawn in code (SVG inside Remotion) in the same hologram palette. Don't model them in 3D when 2D reads better. Example: `Gauge` in `FuelArrow2.tsx`.

The bright orange end card (`src/common/Outro.tsx`) is retired for new videos (section 8). The
component stays in the repo for re-renders of older jobs.

**Never:**
- the dark studio backdrop (`Studio` in `three.tsx`: dark radial gradient + glowing floor); it's the rejected first-batch look
- dark grey voids
- boxes standing in for hero objects
- photos, footage, scans or photoreal assets
- real brand logos, badges or grilles
- bands or borders at the top or bottom of the frame

## 3. 3D models

- **Hero objects come from the Blender library**, one file per object (`blender/<Name>.blend` →
  `public/models/<name>.glb`). Each has its own component:
  - `Airplane` → `<BlenderAirplane>` (`src/common/airplane3d.tsx`)
  - `Hatchback Car` → `<BlenderHatchback>` (`src/common/hatchback3d.tsx`)
  - `Cabin Window` → `<BlenderCabinWindow>` (`src/common/models.tsx`)

  New hero objects get built in Blender first: see the "Blender" section of `CLAUDE.md` and the
  project doc `claude/3d-build-handoff.md`.
- Small one-off props (pumps, canopies, trees, desks) are built in code from rounded boxes,
  cylinders and tubes, in light friendly colours.
- Animate model parts only through their controls (doors, wheels, hinges), driven by
  `useCurrentFrame()` time. Never `useFrame()`.

## 4. Camera and transitions (the "smooth" rules)

- Build every camera from moves with `movesToKeys` + `keysPose` + `float` (`src/common/three.tsx`).
  - Back-to-back moves flow into each other with no stop.
  - Moves after a pause start and stop softly.
  - `float` keeps held shots gently alive.
  - Never use `chainCamera` (stop-and-go).
- Zooms onto a detail use `logZoom`: steady perceived zoom speed, swinging round to face the subject
  head-on.
- Moving objects that the camera zooms onto: move the camera with them (see `bob` in PlaneWindow2),
  so close-ups never jitter.
- **Cuts between worlds are dolly-through cross-fades**, never hard cuts or white flashes:
  - both layers render for ±0.32 s (`XF`)
  - the leaving layer keeps moving in, scales 1 → 1.35 and softens (CSS blur up to about 9 px)
  - the arriving layer is already moving (pass a starting velocity `v` on its first key)
  - a soft sky-white bloom (opacity 0.2) peaks mid-cut
  - examples: `Scene`/`Layer` in both reference builds
  - Remotion's `zoomBlur` effect blanks one of two WebGL layers, so don't use it there.
- Camera shake only on the sting.
- Each shot has one clear camera move. Move in depth, and keep the subject inside the safe area.
- Change the shot, angle or zoom every 2–3 s (section 15).
- The last shot cuts straight back into frame 1 so the Short loops: match its framing to the opening
  shot where you can (section 8).

## 5. Text on screen

- **Safe area:** `SAFE` in `src/common/Captions.tsx`. Text stays within y 340–1480 and x 70–960
  (Reels covers the top, TikTok the bottom and the right side).
- **Hook title** (`HookTitle`): 2 lines, white with a navy outline, [orange] key word, at
  `SAFE.top`, on screen from frame 1. It disappears when the second line starts. Keep it clear of
  TikTok's side buttons and caption area.
  - Formula: line 1 states a familiar rule or fact (6 words or fewer); line 2 breaks it, starting
    with "So why" or "Yet" (7 words or fewer). Both lines read in under 1.5 s. Put the one surprising
    word in orange.
  - Pattern: "[Everyone knows X.] / So why [the opposite thing]?" The ashtray clip is the model.
  - Never a plain "Did you know…?" or a topic label. The computer bug clip opened with no
    contradiction and lost about half its viewers by ~10 s.
  - Evidence: [Our data] ashtray 67.5% average viewed vs computer bug 44.7%. [TikTok] text overlays
    sustain engagement, and suspense early in a story is linked to +16% watch time.
- **Captions:** word by word, at most 4 words per page, emphasised words in orange, position
  `top` for most lines so they never cover the subject.
- **Pinned labels:** pills on 3D points (`labels`), orange (`accent`) for the answer. In 2D
  inserts, draw the same pills yourself.
- **FactCard** for one number (big number plus a short line).
- **Credit card: retired (owner, 18 Dec: "it looks so AI").** Name real people the way section 22 says. Never a
  photo, unless the owner supplies one he has rights to. (`Credit` stays in the code for old re-renders only.)
- Orange **text** uses `#D63A14` when it sits on cream (contrast); bright `#FF4F28` is for shapes,
  and for orange words with the navy outline.

## 6. Colours and type

Colours: navy `#0E1530`, orange `#FF4F28` (text on cream: `#D63A14`), cream `#F4F1EC`, blush
`#FFE1D9`, hologram palette as in section 2. Font: Fredoka 600/700 for everything.

## 7. Voice, music, sound

- Kokoro `af_heart`, speed 1.05, gap 0.3 s (the payoff line uses `"gap": 0`, section 1).
- The voice starts reading the hook on frame 1. No music intro before it.
- **The sting is a silent stamp (owner, 11 Dec):** the spoken "Wait... what?!" cost time and lost
  viewers. The on-screen **"Wait… Wut?!"** (channel name) now pops for about 0.5 s with a short sound
  effect, laid over the action: no voice line, no gap, the visuals and the narration never pause.
  The old voiced line (`"say": "Wait... what?!", "pre": 0.2, "gap": 0.5, "pitchAfterPause": 2,
  "tailGain": 1`) stays only for re-renders of older jobs.
- **How to place it:** put a silent line right after the hint line:
  `{"id": "sting", "say": "", "silent": true}`. `voice/tts.py` gives it no voice, starts it where the
  hint ends (add `"offset": s` to move it, or `"at": s` for a fixed time), keeps it 0.5 s long (`"dur"`
  to change) and does not push the next line back, so the narration carries straight on. `Explainer`
  shows the quick pop with only a faint orange flash, and the music doesn't duck for it. The music drop
  and the SFX hit keep working with `{"beat": "sting"}`. Older jobs with a voiced `sting` line still
  get the 1.25 s version.
- **Subtle background music in every video** (owner, 5 Dec): `music/compose.py` style `soft` (warm pad + pluck,
  light pulse after the drop on the sting stamp), job `"music": {"seed": N, "drop": {"beat": "sting"}, "volume": 0.35, "style": "soft"}`.
  `Explainer` ducks it under every voice line (`duckAt`, -45 %) and lets it come up in the gaps.
- SFX: a short hit on the sting stamp, the explain "pop", and the `cta`, plus a soft whoosh or click
  on each cut (section 15).

## 8. Ending: spoken call to action, no silent card

- **No end card and no silent hold.** Don't end a new job on a line with id `outro` (that turns on
  the orange `Outro` card and the 4.0 s `END_HOLD`). The voiced comment question is gone too.
- Straight after the payoff sentence, in the same breath with no pause and no new card, the last line
  (id `cta`) says: **"Now you know. Follow for one of these every day."** Use "follow" only, so one
  voiceover works on every platform.
- **Rule (owner, 11 Dec): every video ends with the follow button.** `src/common/FollowOverlay.tsx`,
  drawn automatically by `Explainer` when the job has a `cta` line, so every new job must end on `cta`.
  YouTube-Shorts look on every platform: our real logo as the round avatar (`public/brand/avatar.png`,
  cut from the owner's W?! logo `public/brand/logo-square.png`; never redraw it in text) + @WaitWut + a
  red "+ Follow" pill. Big and clear, centred across the frame at y about 1250 (inside SAFE). It pops up
  0.5 s before the `cta` line (`FOLLOW_LEAD`), gets tapped on the word "follow" but never sooner than
  1.2 s after it appears, and the press, ripple and "✓ Following" change play slowly enough to read.
  It fades out just before the loop. Never reuse the full `Outro` card for it.
- After the line, cut straight back so the last frame flows into frame 1 and the Short loops. Match
  the last shot's framing to the opening shot where you can.
- Evidence: [Our data] the steep drops in the last ~5 s of the ashtray, LEGO and traffic light curves
  sit exactly on the silent card. [Creator advice] each loop or replay counts as a new Short view.
- A job that ends on `cta` keeps only 0.3 s after the line (`LOOP_TAIL` in `voice/tts.py`; owner,
  11 Dec), so the loop back to frame 1 has no dead pause. Older jobs that end on `outro` keep their
  1.2 s plus the 4.0 s hold.

## 9. Cover

**No cover image** (owner, 6 Dec): he picks a frame from the video. Don't add a `cover` key to the job.
Instead, the post package names the best frame to use (usually the hook frame around 1 s, with the
question on screen). The template `src/common/Cover.tsx` stays in the repo in case he asks again.

## 10. Facts

Only facts confirmed by a primary source or two independent reliable sources; no rumours. When
sources disagree, say it softly ("one of the first", "credited to"). Every job carries its
`sources` list.

## 11. Workflow (in this order)

1. **Script:** draft job in `drafts/<id>.json` (copy `jobs/plane-window-v3.json` for the format, but
   use the beat map in section 1 and end on a `cta` line). Let the story set the length (section 1).
2. **Estimate timeline:** `python voice/tts.py drafts/<id>.json - src/<dir>/default-timeline.json --estimate`.
   Read it through and cut any line that adds nothing; no padding (section 1).
3. **Build the composition:** copy the structure of `src/plane2/PlaneWindow2.tsx` /
   `src/fuel2/FuelArrow2.tsx`: `beats()`, the scenes, poses, `Scene` with cross-fade `Layer`s, and
   `<Explainer>`. Register it in `src/Root.tsx` with `metadataFromTimeline`. In `beats()`, map the
   `payoff` and `cta` lines where the reference builds use `outro`. With no `outro` line the `Outro`
   card never shows (`Outro.tsx` returns nothing); `Explainer` still asks for a `question` prop, which
   is then unused.
4. **Storyboard:** render stills at each beat from the real composition
   (`npx remotion still <Comp> out/x.png --frame=N --browser-executable=$(which google-chrome) --gl=swangle`).
   - Make one sheet with `python scripts/storyboard.py drafts/<id>-storyboard.json out/<id>-storyboard.jpg`
     (a 3×3 grid on cream, with the title "<topic> · storyboard vN"; example spec:
     `drafts/fuel-arrow-v2-storyboard.json`).
   - Under each still: the beat title in orange `#D63A14`, one line of what we see, then the
     voice line in quotes.
   - Include a still of frame 1 (it must show the subject moving and the hook title).
   - Send the sheet. **No render until the owner approves.**
5. **Smoothness check (optional, for camera changes):** a local preview clip of the cuts, rendered
   with `--concurrency=1` (higher concurrency tiles frames in the cloud workspace).
6. **Render:** move the job to `jobs/<id>.json` and push. Use `git mv` **then `git add jobs/<id>.json`** (git mv keeps the last
   committed copy, not your latest edits), and check `git show HEAD:jobs/<id>.json` has the final lines before pushing. GitHub renders the video to
   `renders/<id>/`.
7. **Deliver** the MP4 and the post package (section 12). Note the delivery in the
   project doc `claude/video-pipeline.md`.

## 12. Post package (`packages/<id>.md`, English only, short)

The owner only posts a hook, so the package is short (owner, 11 Dec: the old long packages went
mostly unused). No long captions, numbered fact lists, accuracy notes or source lists in the post.

- **One caption line, NOT the video's first line** (owner, 29 Dec: "more catchy and clickbait… create curiosity in very
  simple terms"). The title on screen already says the hook; the caption asks a second question that only the video answers.
  1. Never repeat or reword the `hook` line.
  2. About the viewer or something they have felt, heard or touched ("your pedal", "that roar after landing") where it fits.
  3. Twelve words or fewer, under 60 characters if possible, words a 10-year-old uses, one emoji.
  4. Open a gap, don't close it: never give the answer in the caption.
  5. The tease must be true and the video must answer it. No "you won't believe", no "wait for the end", no invented danger.
  Example: hook "His brakes keep letting go. On purpose." -> caption "Your brake pedal kicks back. Do you lift your foot? 😳"
  Write three, mark the best one; the owner picks when he posts.
- **YouTube Shorts:** title = the caption line plus `#shorts`. Description = one short line that adds something, plus required credits.
- **TikTok and Instagram/Facebook Reels:** the caption line comes first and alone, then required credits, then 3-5 topic
  hashtags (for example #aviation #planes #howitworks).
- **First comment** (owner, 31 Dec: "give it along side the title"), on every clip, written right under the title/caption line: one short question
  the owner posts as the channel's first comment, pinned where the app allows. Why: 2-3 comments on our biggest hits.
  1. Ask about the viewer's own experience, or a check they can do and answer in five seconds. Drivers and passengers, not experts.
  2. Different from the caption line, answerable without watching again, 15 words or fewer, words a 10-year-old uses.
  3. No fights or divisive takes, no "comment YES", no made-up story from us, nothing that makes someone check a thing while driving.
  Examples: "Has your brake pedal ever kicked back? What did you do?" / "Go check yours. Too low, or just right?"
- **Cover frame:** the time in seconds of the frame to use as the cover (usually the hook frame with
  the question on screen).
- **Sources** stay in the job's `sources` list in the repo, not in the post.
- Exception: a "5 facts" clip with CC BY or CC BY-SA photos still adds a short photo credit line to
  the description, because those licences require it (`public/photos/<id>/CREDITS.md`).
- Evidence: [YouTube] custom thumbnails matter little for Shorts and hashtags can help but are hard to
  generalize. A one-line description is cheap search context; this is our recommendation.

## 13. Checklist before sending a storyboard

- [ ] Every line earns its place; nothing padded, no line that restates the question
- [ ] Frame 1 shows the real subject already moving; no fade from black, no establishing hold, no empty sky
- [ ] 2-line contradiction hook title and voice both start on frame 1; question and object clear by 2 s
- [ ] First hint by about 3 s, silent sting stamp (about 0.5 s, no voice) at about 4 s, second clue around the middle, full answer in roughly the last fifth, follow line straight after with no dead time
- [ ] A shot, angle or zoom change every 2–3 s; no static shot over 3 s; no line restates the question
- [ ] No dark studio, no boxes for hero objects, no brand logos
- [ ] Hero object from the Blender library; props in code, light colours
- [ ] Sting cut is a dolly-through cross-fade; explain mode is hologram or 2D in code
- [ ] Every camera built with `movesToKeys` / `keysPose` / `float` / `logZoom`
- [ ] All text inside `SAFE`; captions at `top` unless the subject is up there
- [ ] No pop-up name card (section 22); FactCard for one number; facts double-sourced
- [ ] Ends on the `cta` line "Now you know. Follow for one of these every day."; no `outro` line, no end card; last shot matches frame 1
- [ ] No cover key in the job
- [ ] Script written with the `hook-writer` skill; `python scripts/check_pacing.py drafts/<id>.json` shows no FAIL
- [ ] `"style": "v2"` set unless the owner wants this clip in the old look; a mechanism story uses the exploded view (section 18)

## 14. Frame 1 to second 2: the opening

- Frame 1 shows the real subject, already moving. No fade in from black, no establishing hold, no
  empty sky. Start the camera mid-move (a dolly, zoom or the action itself) with `movesToKeys`
  starting at t=0. The subject can sit in its everyday world, but skip the wide "set the scene" shot
  that used to come first.
- The hook text is on screen from frame 1, and the voice starts reading it on frame 1. No music intro.
- By 2 s the viewer must know the question and see the object it is about.
- Evidence: [Our data] 54.3% swiped away on YouTube; TikTok lost 35 to 41% by 1 to 2 s; curves fall
  from 2 to 3 s. [TikTok] "the first six seconds are vital" and fast scene changes early raise the
  chance of an impression. [YouTube] counts a Short as viewed only after the viewer stays past the
  first seconds. [Creator advice] make the topic clear in the first 1 to 3 s.

## 15. Pacing through the middle, and dripping the answer

- Change the shot, angle or zoom every 2–3 s. In a 15 s explain section that is 5 to 7 visual
  changes. A static shot longer than 3 s is a bug.
- Put a soft whoosh or click on each cut. Keep captions at 4 words or fewer per page.
- Cut any line that restates the question.
- Drip the answer instead of saving it (owner, 11 Dec: timed to the clip, not to fixed seconds):
  - first hint within about the first 3 s
  - a second clue around the middle of the clip ("But here's the strange part…")
  - the full answer near the end, roughly the last fifth of the clip, with its visual proof
  - then the follow line and the loop straight after, so nothing drags after the payoff
- Each clue should make the viewer want the next one. Never hold the whole answer to the very last
  seconds, and never leave dead time after it.
- Evidence: [Our data] retention slides steadily through the middle of every clip. [TikTok] fast
  scene changes and movement keep the story moving. [Creator advice] cut slow intros and pauses, move
  the answer ahead of background detail and give the payoff earlier.

## 16. Two formats, side by side

- The owner is testing two formats against each other (11 Dec): some days a single-question clip
  (the contradiction pattern in sections 1 and 14), some days a "5 facts about [brand]" clip in its
  current format. A "5 facts" clip keeps its five-fact structure and is not turned into one question.
- `docs/performance-log.md` has a Format column (`question` or `5-facts`) for comparing the two. It is
  optional: nothing requires filling it in.

## 17. Drafted openings for the next three clips

Each is built on the ashtray contradiction pattern: motion and the subject in frame 1, a first hint
by 3 s, the silent sting stamp at about 4 s, and the spoken call to action and the loop at the end. Facts in the
explain section still need two sources before render. The hint lines are working drafts; keep each
under 6 words and change them if the sourced facts point elsewhere.

| Date | Clip | Frame 1 (0–2 s) | Hook title (orange word in [brackets]) | First hint (2–4 s) |
|---|---|---|---|---|
| 12 Dec | Cabin lights dim for landing | Cabin interior; the lights are already dimming | You need light in an emergency. / So why turn it [off] for landing? | Camera pushes to a window: "It's about your eyes." |
| 14 Dec | Black dots on your windscreen | Extreme close-up of the dot band, already zooming in | Every car has these dots. / Almost nobody knows [why]. | Dots fade into the black edge band: "They're hiding something." |
| 15 Dec | Planes get hit by lightning | Lightning strikes the plane in flight | Lightning just hit this plane. / So why is everyone [fine]? | Current flashes along the skin: "Watch where it goes." |

Note: `cabin-lights` was already rendered on 10 Dec in the old format (36 s, silent end card). Using
this opening for 12 Dec means a new version and the owner's approval of its storyboard first.

## 18. Style v2 (from 13 Dec 2026): exploded views, thin text, real sound effects

Everything in this section is **opt-in per job** with `"style": "v2"`, so the owner can compare and go
back. A job without `style` renders exactly as before (v1). Full code revert: the branch `pre-v2` on
GitHub is `main` as it was before v2 (`git checkout pre-v2 -- src scripts music voice`).

**Look (v2):** `src/common/look.ts`. Captions and the hook title keep Fredoka but get a thinner navy
outline (4-5 px instead of 7-8); pinned labels lose the filled pill and become a small ringed dot, a
2 px leader that draws out, and bare text (orange for the answer). Labels lead downwards when going up
would run into the captions. Demo: composition `ExplodeDemo`.

**Exploded view** (`src/common/exploded.tsx`, owner idea 12 Dec: "explode, slow-mo camera turn,
explain, put it back, action carries on"). Use it when the answer is a mechanism inside an object.
- Two line ids drive it: `explode` (parts come apart; the voice explains the key part) and `assemble`
  (snap back; the next line is the action carrying on). Keep `explode` to 2-3 s of voice.
- Build the object from parts in code (or a Blender glb split by node), each with an `offset` (where it
  flies to), optional `spin`, `label` and `anchor`. Inner parts slide out sideways so they are seen;
  the shell parts move along the long axis. Keep the spread inside the frame's middle 70 %.
- `slowmo()` gives the scene time for the action around it (20 % speed), `orbitBlend()` swings the camera
  round the object in one slow continuous move and hands back to the main camera, `explodeLabels()`
  names the parts one by one after they land and clears them before the snap. Mark the answer part
  `accent`.
- Sound, in the job: `{"beat": "explode", "kind": "explode"}`, a `{"beat": "explode", "offset": 0.3 + 0.07 n,
  "kind": "part*0.5"}` per part, `{"beat": "assemble", "offset": 0.42, "kind": "assemble"}` and a
  `click-firm` on top of it.

**Sound effects library** (`public/sfx/`, CC0, credits in `public/sfx/CREDITS.md`). A job hit's `kind` can
be any role in `public/sfx/library.json` (`whoosh`, `click-soft`, `click-firm`, `tick`, `pop`, `drop`,
`impact-soft`, `impact`, `confirm`, `open`, `close`, `key`...) or an alias (`cut`, `explode`, `assemble`,
`part`, `label`, `land`, `reveal`, `stamp`). Add `*0.6` for a quieter hit. Variants rotate so repeats
never sound the same; whooshes are lined up so they peak just before the hit, everything else starts on
it. Hits without a `kind` keep the old code-made whoosh. Check timing with the `sfx-sync` skill:
`python .claude/skills/sfx-sync/scripts/audio-check.py public/audio/<id>-sfx.wav --events 4.2:explode:0.15,6.1:assemble`.

**Script:** write it with the `hook-writer` skill (three hook kinds, scored), then run
`python scripts/check_pacing.py drafts/<id>.json` before the storyboard (no FAIL allowed).

**People (coming):** rigged Mixamo characters for "a person doing the everyday action" shots, loaded in
code. Until they are in `public/models/characters/`, use the Victorian `Person` or leave people out.

**Measuring it:** log v1 vs v2 clips in `docs/performance-log.md` (Stayed to watch, average viewed). If v2
does worse over 4-5 clips, drop `"style": "v2"` from new jobs; nothing else needs to change.

**Audio pick (owner, 13 Dec 2026):** voice sample C for every new job: `"voice": "af_heart+af_bella:0.35"`,
`"speed": 1.05`, `"delivery": "expressive"`. Music stays `"style": "soft"` (the `bright` style exists but the owner
preferred soft).

## 19. Script rules from the breakout study (17 Dec 2026)

Owner, 17 Dec: views, hook rate and hold rate were dropping; scripts should be "more scientific, not so general, but
easy to understand". Study of 8 breakout transport Shorts (vidIQ transcripts; `research/2026-12-17-script-study.md`).
The full method is the `hook-writer` skill; `scripts/check_pacing.py --real` checks it with the real voice.

1. **Open on an event happening now:** "This [thing] just [did something odd]…", 8-14 words, no year, name or brand.
2. **Stakes by about 5-7 s:** what would go wrong without the trick, in one calm, concrete line.
3. **Explain as a chain of problems and fixes joined by "but" and "so"**, one turn every 4-6 s, each part brought in
   when it solves a problem. No part lists ("Inside: a, b and c").
4. **Every number gets a feel** (speed, size, a body, a kitchen oven); at least 2. **One everyday comparison** for the
   hardest step, before the technical word.
5. **Names and dates in the second half only**, one line, as proof.
6. **End when the loop closes**, ideally calling back to the opening picture.
7. Real voice C runs about 3.2-3.6 words a second, already in the breakout range (2.9-3.3), so the fix is structure,
   not speed. The `--estimate` timing runs about 35 % long; trust `--real`.

## 20. Test from 17 Dec 2026: real object first, no stamp, no spoken cta (next 4 clips)

Owner, 17 Dec: "let's test all three changes." Why: our own retention curves (`research/2026-12-17-own-retention.md`)
hold everyone to about 4.4 s, then lose 25-60 % between 4.5 and 10 s, exactly where the hook title ends, the stamp
pops and the picture leaves the real object for the hologram world; the spoken cta then loses another 20-30 points.
For the next 4 clips (from Sat 19 Dec, oxygen masks first) these replace sections 1, 7 and 8 where they disagree:

1. **Real object until about 8 s.** The hint and the stakes line play on the real thing. Explain on the object itself
   (close-ups, the exploded view, labels on it); a hologram or 2D insert only as a short cutaway inside the but/so chain,
   never as the cut that follows the hint.
2. **No "Wait… Wut?!" stamp:** no `sting` line. Move the music drop to the first explain line (`"drop": {"beat": "<id>"}`).
3. **No spoken cta.** Set `"ending": "payoff"` in the job and end on the `payoff` line (no `"gap": 0` needed). `Explainer`
   shows the follow button during the payoff (pops 0.4 s in, tapped 1.8 s in), so keep the payoff at least about 2.2 s.
   The payoff calls back to frame 1 and the last shot matches the opening, so the loop is seamless.
4. The hint leads straight into the next line: no "First, …" list opener after it.

`check_pacing.py` checks 2 and 3 when the job has `"ending": "payoff"`. Measure after 4 clips: retention at 25 % and
at the end, average viewed and engaged/views against the 12-16 Dec clips. Revert = drop `"ending"` and put the
`sting` and `cta` lines back; no code needs to change.

## 21. A full world in every frame (17 Dec 2026, after the owner rejected glide v1)
Owner: "Too few elements. Not even a single cloud… we already changed the style to semi-realistic." The visual study of
four breakout Shorts (`research/2026-12-17-visual-study.md`, notes per video in `research/visual-refs/`) gives the rules:
- **Environment in every frame:** ground or sea AND sky with clouds or haze. No empty single-colour area bigger than about
  a third of the frame. Outdoor scenes use `src/common/world.tsx`: `PhotoSky` (Poly Haven CC0 HDRIs in `public/env/`; they
  also light the model), `Ocean`, `CloudField` (cumulus + their shadows on the sea), `Terrain` (massif, island), `Runway`,
  `Ground`, all under one height-based haze. Canvas: `<SceneCanvas far={4e5} logDepth>`. Reference build: `src/glide/`.
- **Scale and depth:** a clean hero object inside a big landscape; foreground, subject and a moving background with haze between.
- **Explain on the real thing:** x-ray the real model (`ghost`), glowing lines and moving parts in the real scene. No
  separate hologram world unless it makes the transition smooth (owner).
- **Numbers move with the picture:** counters and readouts tied to what is happening (height unwinding while it glides).
- **Something new every 1.5-2 s, nothing ever still:** air streaks, spinning parts, drifting clouds, labels, counters.
- **"Then" looks different:** past events get the warm, faded grade (`grade: 1` in the world's atmosphere), never a title card.
- **Units:** the voice says units in full ("kilometres", never "km": Kokoro reads letters). Aviation heights in feet, as
  pilots say them (owner, 17 Dec); distances on the ground in kilometres.
- **Text stays long enough to read (owner, 17 Dec: "the text pops up and is gone too fast"):** every label, counter and card
  stays on screen at least 2 s. Bring a label in when its thing appears, not on the last word of the line; if the line
  ends on it, hold the shot about 0.5 s into the next line (a J-cut) rather than cutting the label short.
- **One lighting per canvas:** a prefiltered sky map belongs to the canvas that made it (`PhotoSky` caches per WebGL
  context). Sharing one across shots made the plane go grey for part of a shot in the first v3 render.
Grade every storyboard still against the checklist in the study before it goes to the owner.

## 22. Owner feedback on the Game Boy video (18 Dec 2026; not posted)
The owner rejected the rendered Game Boy 5 facts (47.7 s, 13 shots). He said the look was not the problem; these were:
- **Story or script.** Five facts in a row with only the hook as a thread. Working fix (our call, not his words): every
  fact must be a turn in one story that the hook asks about, so each one makes the viewer need the next.
- **Too slow, it dragged.** Most shots were a slow push or drift for 3-4 s, with a counter or a card doing the work.
  Working fix (our call): something must happen on screen at least every 1.5-2 s (the object moves, opens, falls,
  lights up, the camera does something with intent), and cut every word that is not a fact or a turn.
- **The pop-up name card is retired** ("honestly I hate it for a while. It looks so AI. I need something more natural
  and creative"). No lower-third cards with a name, a role and a year chip. Show a name the way the world would show it,
  and pick a fresh idea each time instead of a template: written on something real in the shot (a name tape on a suit,
  a page in a logbook, a sign, a label on a box), or said in the voice with the caption only. Counters and number cards
  that slide in are on notice too: use them only when the number can't be shown in the world.
- **Topic:** only the Game Boy was wrong. The 5-facts series stays on Fridays (Porsche 25 Dec, LEGO 1 Jan).


## 23. THE STORY STRUCTURE (owner, 19 Dec 2026): required for every new single-topic clip

Owner, 19 Dec: "make it a structure… we will start fresh." Built from a shot-by-shot watch of two breakout transport
Shorts against our engines-out glide (`research/2026-12-18-viral-structure.md`): guardrail end (9.4M views, 34 s,
13 shots) and gauge-changing train (1.1M, 56 s, 18 shots). **This section wins over sections 1, 15, 17, 19 and 20
wherever they disagree** (the no-stamp, no-spoken-cta ending of section 20 stays). The 5 facts series keeps its own form.
Only the topics rule (transportation, docs/CONTENT.md) is fixed; everything else here may change when the data says so.

**Before writing: the topic test.** Can frame 1 SHOW something going wrong, or looking impossible, happening to the
real object? If not, find that angle or pick another topic.

| Beat (line id) | Time | What's on screen | What's said |
|---|---|---|---|
| 1 `hook` | 0-3 s | The strange or dangerous event HAPPENING to the real object, already in motion | "This [thing] just [did X]…", describing exactly what we see. 6-14 words. |
| 2 `disaster` | 3-7 s | The disaster that should have happened, shown as an event (a crash, a drop, a fall, a burst) | "If it hadn't, …" / "Normally, this would…" Never the answer, never a calming line. |
| 3 `constraint` | 7-12 s | Why the obvious fix doesn't work, shown | One line. |
| 4 the chain: `fix1`, `problem1`, `fix2`, `problem2`, (`fix3`, `problem3`) | 12 s to the last ~6 s | Each fix shown working; each new problem shown as a VISIBLE consequence (something fails, flips, comes loose; a person reacts) | The lines still turn on each other, **with "so" and "but" at most once each** (owner, 24 Dec) and no two lines starting with the same word. 2-4 problems. |
| 5 `payoff` | last ~5 s | The final fix = the real answer, shown as the calm version of frame 1, same framing | Optional before/after contrast ("For 100 years, everyone…"). The last line runs grammatically into line 1 so the clip loops (end open or on "…"). The follow button shows here (`"ending": "payoff"`). |

Rules for every beat:
- **One sentence = one shot of 2-3 s** (4 s max). A new angle or a new action on every line.
- **Problems are events, not diagrams.** No arrow, bracket, counter or label as the main picture; at most one short
  label on top of the action. Holograms only as a 1-2 s cutaway inside the chain.
- **People react** where the topic allows (Mixamo characters: surprised, gripping a seat, then calm at the end).
- **One mechanism per clip.** A second system is a second clip. 25-48 s.
- **Numbers are optional, 0-2,** and only when the picture shows them. No history card; a name or a year only as the
  before/after contrast in beat 5.
- Job keys: `"structure": "event-chain"`, `"ending": "payoff"`, `"style": "v2"`, voice C, soft music. No `sting`, no `cta`.
  `python scripts/check_pacing.py drafts/<id>.json --real` checks the beat order, repeated words, shot length,
  length and the open ending. No FAIL allowed.
- The storyboard sheet shows one still per line, so the owner can check that every problem is something you SEE.

All scripts not yet posted were removed on 19 Dec (oxygen masks, Game Boy); every new clip starts from this section,
first the tyre birthday clip.

## 24. CHECK BEFORE SENDING (owner, 20 Dec 2026, after the tyre clip was not posted)
Owner: "The video flash and some part are missing like the sky. You need to check clearly every time." The tyre render
had a flat green block over the picture on 45 frames and a sky that stopped in a hard edge in the bend shot; both were
missed because only 18 stills were looked at. Nothing goes to the owner (storyboard or video) until all of this is done:
1. **Every frame scanned:** `python3 scripts/qa_scan.py out/final/<id>.mp4`. Any flash frame = FAIL: fix and render
   again, never send.
2. **Every half second looked at:** the scan's contact sheets (one frame per 0.5 s), every sheet, as a viewer on a
   phone: sky and ground complete edge to edge, no plain bands or holes, nothing passing through anything, every
   shot readable in 2 s (what am I looking at?), text inside the safe area and on screen long enough.
3. **Storyboards too:** the same viewer check on every still, and a list of what is still weak goes in the message.
   If I would not post it myself, it is not sent as "ready".
4. The message to the owner says what was checked and what was found.
Causes fixed on 20 Dec: the photo sky now wraps round (`fract` in PhotoSky; a yaw ran it off the photo's edge), and
the `Ground` backdrop writes no depth (on the cloud render's browser it sometimes covered everything).

Added 22 Dec after three plane-door renders failed this check (every still in the storyboard had looked right):
5. **Test moving shots as a short video, not only stills,** before the cloud render (6-10 frames,
   `npx remotion render <Comp> out/seg.mp4 --frames=A-B --concurrency=1 ...`). A cutaway that worked only on the first
   frame of each render piece and fingers that changed pose every frame can't be seen in a still.
6. **The action lands on its word.** The thing the voice names happens while it is said (the door comes in on "pull
   it in"), timed from the word, not from a fixed number of seconds.
7. **Follow every moving object along its whole path:** through seats, people, walls and the door frame. Nothing passes
   through anything, not even for a few frames.
8. **No `Math.random()` in textures or props** (use a seeded generator): each render machine draws its own version and the
   picture jumps where the pieces join.
9. **Captions against what is behind them:** no orange word over a red part, no white word over a white plane or cloud.

Added 22 Dec after the owner watched the plane-door video ("almost perfect"):
10. **A real event needs its context in the same line:** when and where ("In 2023, a passenger in South Korea..."), and the
    outcome is SHOWN (the plane touching down), not only said. A bare "one man really opened it" confuses.
11. **No shot where a person just stands:** 2 s at most, and they must be doing something. This includes the last shot.
12. **Hands get a close-up check** (full size crop of every shot with a hand). Hold things with `wrap` (people.tsx), wrist in
    line with the forearm, knuckles up. The old `grip` with `gripAxis "z"` bent the fingers sideways: don't use it.
13. **Look at outside shots at full size round every opening:** a luggage bin stuck out of the skin and was missed on the sheets.
14. **The loop is a sentence AND a picture** (owner, 22 Dec: "the script doesn't match, it won't loop"). Read the last line
    and line 1 aloud as one sentence: "...it doesn't matter that / this man is pulling a plane door handle...". If it isn't
    one correct sentence, rewrite the last line. The camera ends exactly on frame 1's framing, moving the same way at the same
    speed; job `"tail": 0.1` keeps the pause short. Check: the change from last to first frame is no bigger than between two
    normal frames.
15. **An explain shot over 2.5 s needs something new inside it** (owner: the six cars were "stale"): the thing builds up on
    the words (cars dropping in pair by pair), it doesn't just hang there.
16. **Small fix after a render: use the "Patch video" workflow** (about 20 min instead of 40): it renders only the named
    frames again and splices them in. Inputs: job, run id of the full render (kept 2 days), frames like `552-696,936-end`.
    (Jobs rendered before the two-layer change of 22 Dec only.)
17. **Text is its own layer** (22 Dec): v3 videos render as a clean picture plus a text layer, and both are published
    (`<id>-picture.mp4`, `<id>-props.json`). A change to captions, title, labels or orange words never needs the 3D again:
    put the three files in `out/layers/` and run `python3 scripts/retext.py jobs/<id>.json out/final/<new>.mp4`.
18. **No "…" on screen** (owner, 22 Dec): the open ending of the last line is for the voice; captions drop the dots.
19. **Numbers are checked the way the voice reads them** (owner, 22 Dec: "isn't the year read as twenty twenty-three?").
    `voice/tts.py` writes years out for the voice ("twenty twenty-three", "nineteen seventy-five"); the caption still shows
    2023. Before a render, look at the pronunciation of every line with a number, name or unit
    (`python3 scripts/say_check.py jobs/<id>.json`); a line's `"speak"` key changes only what is said.

Added 23 Dec from the train-wheels clip (owner: "sound effect will be really important"):
20. **A clip can have its own sound script** (job `"sfx": {"script": "music/<id>_sfx.py"}`, example `music/train_sfx.py`): the script gets
    the word timings and writes the whole effects track. Tie sounds to the picture (the crash bangs come from the physics run) and use
    recordings, not synthetic noise, for anything that rolls or grinds. Sources stay CC0 (`public/sfx/train/CREDITS.md`).
21. **Check the mix by numbers, since it can't be heard here:** voice at least about 10 dB above the effects in the speech band
    (450-5200 Hz) on every line; no steady whistle in the spectrogram; loudness done with one fixed gain and a limiter (one-pass
    `loudnorm` made the crash no louder than the quiet shots); nothing over full scale before the limiter.
22. **Fix a few seconds without a full render:** workflow "Finish again" (`refinish.yml`): inputs job, run id of the earlier render, and the
    pieces to redo (piece = frame / 27 since 26 Dec, 54 before). Empty `parts` = new sound or text only, about 6 min. The voice timing must be unchanged.
23. **Look at the last second as closely as the first:** the train stood sunk in the ground in the run-up to the loop, which no storyboard
    still had shown. Contact sheets at 4 frames per second, not only one per half second.
24. **The text on frame 1 is what the voice is saying** (owner, 23 Dec: "it doesn't align with the speech"). The hook title quotes the
    hook line and changes with it (`titles` prop of `Explainer`: one part per sentence, `lineAt` for a line that waits for its word).
    Never a separate slogan over the spoken hook.
25. **A comparison says what the likeness is and why it matters** (owner, 23 Dec, on "shaped like tin cans": "will this metaphor work for
    everyone?"). Not only "like X": "like tin cans: straight sides, so they only roll straight", and the picture shows it happening.
26. **No "test train" or similar signs on a vehicle** (owner, 23 Dec: viewers can see it is 3D). The caption says "simulation" when a clip
    opens on a crash.
27. **What one shot says fails may never look fine in a later shot** (owner, 23 Dec: "it should skid and then go off the track, but it
    remains on the track"). A straight wheel can't take a bend in any shot; if something new holds it (a lip), the line says so first.
    Then read each line right after the one before it: if it doesn't answer or break the last line, it skips, so rewrite it.
28. **If the owner has to ask what a word means, viewers scroll past** (owner, 23 Dec, on "tiny explosive charge": "if I have no idea, will
    others get it?"). Say what the thing DOES, or tie it to something everyone knows ("like the one that fires your airbag"); show the part,
    don't name it. A comparison that needs its own explanation (coffee sloshing) is worse than none.
29. **No hand-posed people touching things** (owner, 23-24 Dec: "the movement will look weird and not real"; the person went through
    the wheel, the door and the airbag). When a body has to grip, reach, sit or crash, use the crash-test dummy with the pink wig
    (approved 24 Dec): `src/belt/driver.tsx`, moved only by simulation (`physics/run_all.sh`), then `physics/check_through.py`
    measures every part against the car (nothing deeper than about 1 cm). New movement: a short moving test
    (`.github/workflows/clip.yml`) goes to the owner before a full render.
    **Not the dummy by default any more** (owner, 31 Dec: "The clip with dummy crash doesn't perform well so we need to use something else"). The seatbelt
    lock clip had the lowest average viewed of our six December YouTube Shorts (42 %) and its biggest drop, about 23 points, fell on the seconds
    the dummy flies forward (that fits his view, it doesn't prove the cause). Use the dummy again only if he asks for it. The rule against hand-posed people stays.
30. **Every shot shows its subject from its first frame** (24 Dec, seatbelt): the crash shot opened on an empty road for a second before the
    car came in. Start the camera on the subject and move with it. And **what the voice asks for happens on that word**: "one quick yank" needs
    a yank, also in the last shot.
31. **A dark shape in the sky for one frame is a hole in the sky dome,** not a random glitch (fixed 24 Dec in `PhotoSky`: the dome sat at the
    camera's far limit). The frame scan doesn't see it; search each frame for the page's navy (14,21,48) in outdoor shots.
32. **White captions over shiny metal or cream need the dark halo:** `brightLines={["<line id>"]}` on `Explainer`, and look at them at full size.

33. **Machines must survive an expert's look** (owner, 25 Dec: "very similar to the real thing so that captain or engineer watch it and
    won't comment that it is fake"). Before modelling a real part: find a training manual, a maker's patent or an accident report that says
    where it sits, how many there are and how it is fixed, and at least one real photo. Then count: bolts, pistons, grooves, discs. Example:
    the plane wheel's first version had 7 pistons (real: 14), 5 tread grooves (real: 4) and loose round plugs (real: hexagon, threads, seal).
    Cut open the REAL model in the scene, not a loose block, so the part is seen where it lives. Add wear (brake dust): nothing is that clean.
34. **Not only the vehicle** (owner, 25 Dec: "most of the scene is airplane... the airport environment is so lonely"). At least a third of the
    shots show something else that belongs to the line: a passenger's view, a real car for "your car's", a candle for "like wax", a board in
    the gate. Every outdoor place has life far behind it: lit buildings, parked vehicles, lamps, something moving (`src/planetyre/airfield.tsx`).
35. **A moving test before every full render (26 Dec, ABS clip):** stills hid five faults that motion showed: cushions flying before the car hit
    the sofa, a car that never got past the thing it steers around, wheels turning so fast they strobed (keep a turning wheel under about 25 degrees
    a frame), a shake too small to see, and daylight inside the wheel arches. Check that the cause comes before the effect in every event.
36. **The loop is one sentence with a reason in it** (owner, 26 Dec, on "just like...": "doesn't really loop"). End on a cause that line 1 answers:
    "Wheels that roll can steer, which is why... / this driver is stamping on the brake, yet his car keeps letting go." The last shot is the second
    BEFORE frame 1: same street, same clock, same camera path, ending on frame 1's exact picture (`slip` in `src/abs/AbsBrakes.tsx`).
37. **Explain a system by its whole path, not the inside of one box** (owner, 26 Dec: "the fluid pump part is hard to understand"). Say what the
    thing does before what goes wrong with it, show start, middle and end in ONE picture (foot, pipe, box, brake), and let one glowing thing travel it.
38. **Abbreviations are written plainly for the voice** ("ABS", never "A. B. S.": the full stops put a pause before the S). `voice/tts.py` now also moves
    a word that follows a pause to where the voice really starts, so captions and sounds land on it.
39. **Text and voice match, word for word and in time** (owner, 26 Dec: "the first frame, the voice and text doesn't match"). The hook title is the
    spoken hook line itself, never a shorter version ("This driver is", not "He's"). Before sending: run the workflow "Listen" (`listen.yml`, input id), which
    writes down what is really heard in the finished video, then `python3 scripts/heard_check.py <heard.json> <timeline.json>`: no different words, and look
    into every word more than 0.25 s apart. Fix a late or early caption with the line's `"captionAt": {"<word index>": <second>}` (text only, no 3D).
40. **After changing a shared shader, compare the picture before and after** (29 Dec): a shader that doesn't compile is silently left out, so the frame scan
   still passes (the whole sea was missing from a render). `scripts/stills.mjs` now ends with FAIL when a shader breaks; look for it, and check one frame per place.
41. **No flicker (30 Dec):** large areas must not swing bright and dark again and again. Causes found: white runway paint rushing past the camera
    every 0.4 s, and spray puffs drifting right in front of the lens (use `clear` on `Plumes`/`Wash`). One pass is fine, three is a flicker.
    `qa_scan.py` now lists such seconds as LOOK: watch them frame by frame. Anything added after the moving test gets its own moving test.
42. **Look at EVERY frame, not samples (30 Dec):** single-frame faults (a dark band across the ground, water lines blinking off) hid between samples 0.2 s
    apart. Before sending: `ffmpeg -i F -vf "select='between(n,A,B)',scale=125:-1,tile=16x8" -vsync 0 -frames:v 1 sheet.jpg`, 120 frames a sheet, all of them.
    Cause here: GitHub's software graphics gets the depth of kilometre-long triangles slightly wrong (the same frames are fine locally). Anything lying
    millimetres above the runway needs `mid={x}` on `World`/`Coast` (a fine ground mesh there).

## 25. PREMIUM LOOK (owner, 20 Dec 2026, after the tyre clip): one consistent world, documentary type, a hook you SEE
Feedback the owner received on the tyre clip: "Consistent visual style maintains immersion and prevents the viewer's
brain from registering a drop in quality." "Maintain the 3D animated style consistently throughout instead of shifting
to human character models in storage rooms." The owner also wants a more documentary, premium font.
1. **Type: look v3** (owner picked option C "modern clean"): job `"style": "v3"`. **One text style in the whole video**
   (owner, 22 Dec: "the font on the first frame and every frame isn't the same size and format"): the hook title and every
   caption use Inter Tight 700, 84 px, tight tracking, the same place, the same shadow, one orange key word per line
   (`titleStyle` in `src/common/look.ts`). Labels use the same font, smaller; the follow button keeps Inter. White text with a
   soft shadow, **no cartoon outline**; words fade in, no bounce; orange only for the one key word. Fonts are OFL
   (Fontsource) in `public/fonts/`. Text printed in the world (tyre codes, placards, signs) uses a plain realistic
   font (Inter), never the rounded brand font. v1/v2 stay for re-renders of older jobs.
2. **One world, one quality level:** every shot uses the same realistic 3D world, light and grade. No plain-wall rooms
   or stage sets; an interior gets real detail (materials, depth, things in it) or the shot is reframed so it doesn't
   show.
3. **People only as part of the shot, never the star** (owner, 20 Dec): hands on a handle, an arm, passengers half
   hidden by seats, a silhouette at a distance. No full-body characters walking through empty rooms.
4. **The hook shows the whole event** (owner, 20 Dec: "the car drifts but the camera moves and we don't see the car
   leave the road"). In the first ~7 s (hook + disaster) the climax happens IN FRAME and stays there: lock or track the
   camera so the viewer sees the event start, happen and finish (the car leaving the road, the door blasting out).
   Camera moves serve the event; they never pan away from it. Check it on the storyboard stills: one still must show
   the climax itself.
5. **No arrows, ever** (owner, 21 Dec: "didn't we mention that arrows won't help"): section 23's "events, not
   diagrams" covers explain shots too. Show the force as something happening in the world (the door jamming against
   its lips, six cars hanging off a cable), never as arrows, counters or icons.
6. **Nothing may poke through a model** (owner, 21 Dec): anything we build inside a licensed model (a cabin, an
   engine bay) is fitted to the model's measured shape (planes: `src/planedoor/skin-section.json` + `fitInside()` in
   `src/planedoor/cabin.tsx`). Before sending, look at every outside shot for parts sticking out, at every door, the
   crown and the nose.
7. **Explain cutaways stay whole** (owner, 21 Dec: the top-down cut made the door "seem half way"): cut so the object
   the line is about is seen complete (e.g. the plane cut across in front of the door, not the door cut in half).

## 26. THE TYRE PATTERN (owner, 23 Dec 2026: "we follow that structure clearly")
The tyre clip is our first breakout (about 68K Meta, 22.7K TikTok; YouTube stayed at 1.3K). Full breakdown and the comparison
with the plane door: `research/2026-12-23-tyre-breakout.md`. Section 23's skeleton stays; the plane door used the same
skeleton and started slowly, so **what fills the beats matters more**. Reference script: `jobs/tyre-birthday.json`.

**The owner's four (23 Dec): tyre, engines-out glide, windscreen dots, lightning** are "what am I the most", and all four passed
5K views on Meta. The tyre clip did best, so its structure, content style and storytelling lead; the other three show the range.

**Topic gate (replaces the first version of 23 Dec, which would have rejected three of these four):**
1. **Familiar:** a car, plane or other vehicle people drive, ride or sit in.
2. **A contradiction in line 1, "X, yet Y":** almost new tread, yet it peeled apart / both engines lost, yet still flying /
   hit by lightning, yet everyone's fine / on every car, yet nobody knows why.
3. **Clever engineering is the answer:** something hidden that a car or plane nerd would love to explain.
4. **They leave with something:** best = a check they can do (tyre code); also good = knowing why they're fine (lightning).
Danger is optional: it can be strange or surprising. Not every clip is a safety warning.

**Storytelling, as in the tyre script:** a friend explaining calmly; short plain sentences, one idea each; each line answers the
last and opens the next; one everyday comparison (old rubber band, rolling down a hill); the technical word only when they
need it (DOT); no lecturing, no hype, no forced jokes. The beats bend to the topic: with no check to teach, `read` shows the
clever part working up close.

**Beats (about 33 s, 9 lines, 3-4 s each):**
| Share of clip | id | Job | Tyre line |
|---|---|---|---|
| 0-11 % | `hook` | an everyday object fails on screen + why it shouldn't have | peeled apart, with almost new tread |
| 12-20 % | `disaster` | what it would do to the driver | thrown the car off the road |
| 21-30 % | `constraint` | the check they trust doesn't catch it | no tread check would have caught it |
| 30-41 % | `problem1` | the hidden cause + one everyday comparison | dried out, like an old rubber band |
| 41-54 % | `fix1` | the secret already on their own vehicle | the code that starts with DOT |
| 55-66 % | `read` | teach how to use it, close-up, with a real example | 48 is the week, 20 is the year |
| 67-78 % | `fix2` | the rule to judge by | ten years old, it comes off |
| 79-89 % | `problem3` | a second twist that widens the danger | a brand-new tyre can already be years old |
| 90-100 % | `payoff` | the action, running into line 1 | read the birthday before you buy, because one day… |

Title on screen = the event as a statement ("This tyre just peeled apart"), not a question. The post caption is different: a second, simple
question (section 12, owner 29 Dec).
Never twist facts to create fear: the danger must be real and sourced. Judge a clip at 72 h, not on the first evening.

## 27. THE HOOK RULES (owner, 28 Dec 2026: "I accept the new hook rules"): win over 14, 23 and 26 where they disagree
Owner: "gear toward engineering… isn't user friendly. The word use in the script is hard… We need to stop audience in 3 second." Evidence and the three
viral-hook skills we read: `research/2026-12-28-hook-study.md` (people who stay now watch 74 %, but no more people stay at the opening).
1. **Start with something the viewer has touched, sat in or seen.** Not a part, a process or a place they never noticed (runway grooves failed this).
2. **Nine words or fewer.** The surprise stays, never as a "yet / while / although" sentence. Two tiny sentences are fine ("Don't panic. Your engine just split open.").
3. **Words a 10-year-old uses, in every line of the script**, not only the hook. Say it aloud to a friend.
4. **The first frame shows it with the sound off**, big and already happening.
5. **Dramatic, and new:** a statement of the event beats a question; don't reuse an earlier clip's sentence shape ("Why do planes… to land?").
6. **Hook first:** write eight, send the best three; the owner picks before the storyboard.
7. **No metaphors and no comparison phrases** (owner, 29 Dec: "I don't like your metaphor or comparison phrases, it makes content look more childish"). Nothing
   "is like" or "as wide as" something else ("a stone skipping across a lake", "as wide as a pencil", "your shoes do the same"). Say plainly what happens, or give one
   real, sourced fact. This wins over the "one everyday comparison" in sections 19, 24.25, 24.28 and 26. The same thing happening in the viewer's own car is not a
   comparison and stays welcome.
8. **The answer comes late:** not before about 60 % of the script (owner, 29 Dec: "the answer came too early"). First the danger, then what it is, then its real name
   (hydroplaning), then why the obvious fix fails.
9. **The star gets the screen time** (owner, 29 Dec, runway lines: "mentioned very little… not so clear and not attractive"): the thing the clip is about gets about
   half the clip and its own beautiful pictures, close, big and lit from behind. Check it in seconds before the storyboard. A long problem half is what steals it.
10. **No test or number the viewer can't picture** (owner, 29 Dec: "I still don't really understand the NASA test part"). Show the difference instead: the same event
   side by side, with and without. No long close-up of a part that only sits there ("the wheel closeup shot is boring").
11. The cinematic finish (`src/common/film.tsx`) has his OK ("good animation style", 29 Dec): use it in new clips.
Engineering stays, after the hook: it is the answer, never the opening.
