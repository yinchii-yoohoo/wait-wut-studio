# Wait Wut?! video guidebook

**Every video in this project follows this guidebook. Read it before writing a script, a storyboard
or any code.** It locks in the look and workflow the owner approved. Reference build:
`plane-window-v3` (`src/plane2/PlaneWindow2.tsx`, owner-approved on 4 Dec 2026). Second example:
`src/fuel2/FuelArrow2.tsx`. The reference builds still show the look and the camera rules; their
length, opening and end card are the old format (section 1 and section 8 replace them).

If something here conflicts with an older file (`src/fuel/`, `src/mouse/`, `src/lego/`, `src/plane/`),
the guidebook wins. Those are the first batch, which the owner rejected (dark studio, hard to follow).
Never copy them.

**Retention rules (from 12 Dec 2026).** Sections 1, 2, 4, 5, 7, 8, 11, 12, 13 and 14 to 18 carry the production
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
(`src/common/Outro.tsx`) and the 4.0 s `END_HOLD` in `voice/tts.py`. Real people still get a
documentary credit card and single numbers a FactCard (section 5), inside the explain or payoff beats.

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
- **Credit card** for real people: lower-left at y about 1180, an orange bar, the name (big), the role,
  and a navy chip with the year. Never a photo, unless the owner supplies one he has rights to.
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
- **Not built yet:** the current `Sting` in `src/common/Explainer.tsx` times itself from a voiced
  `sting` line and shows for 1.25 s with an orange flash, and the music drop and sting SFX are keyed to
  that line. A silent 0.5 s stamp needs a small code change first (a way to place the stamp without a
  voice line, plus a shorter `Sting`). Until then, don't build a new clip on this rule.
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
- A small follow overlay may show in the last 2–3 s. It must not cover the answer or the payoff
  visual. (No shared component exists for it yet; never reuse the full `Outro` card for it.)
- After the line, cut straight back so the last frame flows into frame 1 and the Short loops. Match
  the last shot's framing to the opening shot where you can.
- Evidence: [Our data] the steep drops in the last ~5 s of the ashtray, LEGO and traffic light curves
  sit exactly on the silent card. [Creator advice] each loop or replay counts as a new Short view.
- Known gap: `voice/tts.py` still adds `TAIL` (1.2 s of room) after the last line when the job has no
  `seconds`, so a render ends with about 1.2 s of picture after the `cta` line. Keep the last shot
  moving through it and matched to frame 1 until the code is changed.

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
   - For a "5 facts" clip, flag the re-angled contradiction to the owner here (section 16).
   - Send the sheet. **No render until the owner approves.**
5. **Smoothness check (optional, for camera changes):** a local preview clip of the cuts, rendered
   with `--concurrency=1` (higher concurrency tiles frames in the cloud workspace).
6. **Render:** move the job to `jobs/<id>.json` and push. Use `git mv` **then `git add jobs/<id>.json`** (git mv keeps the last
   committed copy, not your latest edits), and check `git show HEAD:jobs/<id>.json` has the final lines before pushing. GitHub renders the video to
   `renders/<id>/`.
7. **Deliver** the MP4 and the post package (section 12). Note the delivery in the
   project doc `claude/video-pipeline.md`, and add the clip's line to `docs/performance-log.md`
   (section 18).

## 12. Post package (`packages/<id>.md`, English only, short)

The owner only posts a hook, so the package is short (owner, 11 Dec: the old long packages went
mostly unused). No long captions, numbered fact lists, accuracy notes or source lists in the post.

- **One hook sentence** for every post: the contradiction as a question, under 60 characters, in the
  style of the current titles (for example "Why Planes Dim the Cabin Lights to Land 🌙").
- **YouTube Shorts:** title = the hook sentence plus `#shorts`. Description, every time = the same one
  sentence. (None of the first 7 Shorts had a description.)
- **TikTok and Instagram/Facebook Reels:** caption = the same one sentence plus 3–5 topic hashtags
  (for example #aviation #planes #didyouknow).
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
- [ ] Credit card for people; FactCard for one number; facts double-sourced
- [ ] Ends on the `cta` line "Now you know. Follow for one of these every day."; no `outro` line, no end card; last shot matches frame 1
- [ ] No cover key in the job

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

## 16. Topics: lead with an aviation series

- Aviation and everyday-object contradictions perform best. Prioritise the aviation dates in the
  calendar (`research/calendar-december.md`): cabin lights (12 Dec), lightning (15 Dec), oxygen masks
  (17 Dec), pilot meals (19 Dec), Concorde (21 Dec).
- The "5 facts about [brand]" clips (BMW, Game Boy, Porsche, LEGO, Volvo, Concorde) have no single
  question to hook on. Re-angle each into one contradiction before scripting, for example one
  surprising fact framed as "So why…?". Flag it to the owner at the storyboard step.
- Evidence: [Our data] plane window had the most views (1.4K) and held 62.0%; ashtray held 67.5%.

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

## 18. Measuring and keeping the system steady

- Judge each new clip 48 hours after posting against the baseline below, and decide only after 5
  clips on these rules. Then change one thing at a time so the effect is visible.
- Keep posting one clip a day. [YouTube] says posting time and volume don't drive traction, quality does.
- Don't delete and repost a weak Short; YouTube says this can look like spam.
- After each render, add one line to `docs/performance-log.md`: date, clip, length, hook text,
  stayed-to-watch, average viewed, views at 48 hours (fill in the numbers at 48 hours).

| Metric (where) | Baseline (11 Dec) | Target for the new clips |
|---|---|---|
| Stayed to watch (YouTube Studio, How viewers engaged) | 45.7% | 55% or higher |
| Average percentage viewed (YouTube Studio) | 44.7–67.5% | 70% or higher |
| Viewers still watching at 2 s (TikTok retention) | 59–65% | 75% or higher |
| Drop in the last 5 s (YouTube retention curve) | Steep on 3 of 6 clips | No step at the end; the curve can pass 100% if people replay |
| Views at 48 hours (YouTube) | 478–1.4K | At least one clip past 3K |

The targets are our own working goals. No stay-to-watch percentage guarantees wider reach, and the
common "60 to 70% stayed" figure is a creator rule of thumb, not an official number. Compare each clip
with Wait Wut?!'s own earlier clips of similar length.
