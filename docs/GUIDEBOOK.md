# Wait Wut?! video guidebook

**Every video in this project follows this guidebook. Read it before writing a script, a storyboard
or any code.** It locks in the look and workflow the owner approved. Reference build:
`plane-window-v3` (`src/plane2/PlaneWindow2.tsx`, owner-approved on 4 Dec 2026). Second example:
`src/fuel2/FuelArrow2.tsx`.

If something here conflicts with an older file (`src/fuel/`, `src/mouse/`, `src/lego/`, `src/plane/`),
the guidebook wins. Those are the first batch, which the owner rejected (dark studio, hard to follow).
Never copy them.

---

## 1. The story (35–45 seconds)

Tell it to a friend who knows nothing about the topic. One idea per shot. Familiar thing first,
detail second.

| # | Beat (line id) | What the viewer sees | Rules |
|---|---|---|---|
| 1 | `hook` | The everyday world (plane in the sky, car at a petrol station, kid playing, a desk) | The question appears on screen in the first second as the hook title, with the key words in [orange]. The voice reads the same question. |
| 2 | 1–2 everyday lines | The same world, camera moving closer; the subject gets a pinned label | Relatable moment ("you pull up on the wrong side"). |
| 3 | tease line | Camera starts the zoom into the detail | "But…" / "It's not a mistake." |
| 4 | `sting` | "Wait… Wut?!" art over the cut into explain mode | Voice settings are fixed (section 7). |
| 5 | 2–4 explain lines | **Explain mode**: hologram blueprint or a 2D insert drawn in code | One idea per line; orange marks the part that matters. |
| 6 | bonus / history | Back in the real world. An inventor gets a documentary credit card; numbers get a FactCard | Facts need two sources (section 10). |
| 7 | `outro` | Pull back out, then the end card | A voiced comment question, then the silent follow hold (section 8). |

The hook line is `captions: false` (the hook title shows it). The sting and outro lines are also
`captions: false`.

## 2. The worlds (look)

There are three looks, used in this order:

1. **Real world**, for the opening, the history part and the pull-out:
   - daylight `DaySky` + `Clouds` (`src/common/env.tsx`)
   - light, friendly ground and props
   - trees and soft colours
   - the Blender hero model in its real paint
2. **Explain mode**, between the sting and the return:
   - hologram blueprint: `HoloEnv` (deep blue `#0B1A3A`, grid, specks), cyan lines `#7FD8FF`, blue fill `#2A7FD4`, brand orange for the answer
   - 3D objects go see-through: `HoloShape`, or the model's `holo` prop (`<BlenderHatchback holo={1} />`)
   - **2D inserts** (gauges, icons, dials, diagrams, maps) are drawn in code (SVG inside Remotion) in the same hologram palette. Don't model them in 3D when 2D reads better. Example: `Gauge` in `FuelArrow2.tsx`.
3. **End card**: bright orange with sun rays, white lockup, navy bubble, pulsing white follow button (`src/common/Outro.tsx`, section 8).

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

## 5. Text on screen

- **Safe area:** `SAFE` in `src/common/Captions.tsx`. Text stays within y 340–1480 and x 70–960
  (Reels covers the top, TikTok the bottom and the right side).
- **Hook title** (`HookTitle`): 2 lines, white with a navy outline, [orange] key words, at
  `SAFE.top`. It disappears when the second line starts.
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

- Kokoro `af_heart`, speed 1.05, gap 0.3 s.
- The `sting` line is always
  `"say": "Wait... what?!", "pre": 0.2, "gap": 0.5, "pitchAfterPause": 2, "tailGain": 1`.
  On-screen text reads **"Wait… Wut?!"** (channel name); the voice still says "Wait... what?!" (owner, 5 Dec).
- **Subtle background music in every video** (owner, 5 Dec): `music/compose.py` style `soft` (warm pad + pluck,
  light pulse after the drop on the sting), job `"music": {"seed": N, "drop": {"beat": "sting"}, "volume": 0.35, "style": "soft"}`.
  `Explainer` ducks it under every voice line (`duckAt`, -45 %) and lets it come up in the gaps and on the end card.
- SFX hits on the sting, sting +0.9 s, the explain "pop", the history fact, and the outro.

## 8. Ending

The voiced `outro` asks the comment question. The end card (owner, 5 Dec v2) is **bright orange**
with slowly turning sun rays: the white Wait Wut?! lockup (navy "?!"), the question in a navy bubble,
"Tell us in the comments", then a white **"+ Follow / Subscribe"** button with "for more" under it.
The button **pulses** (heartbeat: two quick pumps every 1.1 s) with white ripple rings. The card
**holds silently for 4.0 s** (`END_HOLD`); no voice on the follow, music keeps playing softly.

## 9. Cover (every video)

Use the one template, `src/common/Cover.tsx`:
- the subject in the light real-world scene
- the question big at the top, with orange key words (break lines so no line holds a single word)
- an orange-ringed zoom bubble on the detail that answers it, with a connector line
- the navy "Wait Wut?!" badge at the bottom
- everything inside the centre 3:4 crop (y 240–1680)

Register `<Still id="<Name>Cover">` and add `"cover": "<Name>Cover"` to the job. CI writes
`<id>-cover.png`. Example: `src/plane2/Cover.tsx`.

## 10. Facts

Only facts confirmed by a primary source or two independent reliable sources; no rumours. When
sources disagree, say it softly ("one of the first", "credited to"). Every job carries its
`sources` list.

## 11. Workflow (in this order)

1. **Script:** draft job in `drafts/<id>.json` (copy `jobs/plane-window-v3.json` for the format).
2. **Estimate timeline:** `python voice/tts.py drafts/<id>.json - src/<dir>/default-timeline.json --estimate`.
3. **Build the composition:** copy the structure of `src/plane2/PlaneWindow2.tsx` /
   `src/fuel2/FuelArrow2.tsx`: `beats()`, the scenes, poses, `Scene` with cross-fade `Layer`s, and
   `<Explainer>`. Register it in `src/Root.tsx` with `metadataFromTimeline`.
4. **Storyboard:** render stills at each beat from the real composition
   (`npx remotion still <Comp> out/x.png --frame=N --browser-executable=$(which google-chrome) --gl=swangle`).
   - Make one sheet with `python scripts/storyboard.py drafts/<id>-storyboard.json out/<id>-storyboard.jpg`
     (a 3×3 grid on cream, with the title "<topic> · storyboard vN"; example spec:
     `drafts/fuel-arrow-v2-storyboard.json`).
   - Under each still: the beat title in orange `#D63A14`, one line of what we see, then the
     voice line in quotes.
   - Send the sheet. **No render until the owner approves.**
5. **Smoothness check (optional, for camera changes):** a local preview clip of the cuts, rendered
   with `--concurrency=1` (higher concurrency tiles frames in the cloud workspace).
6. **Render:** move the job to `jobs/<id>.json` and push. Use `git mv` **then `git add jobs/<id>.json`** (git mv keeps the last
   committed copy, not your latest edits), and check `git show HEAD:jobs/<id>.json` has the final lines before pushing. GitHub renders the video and its cover to
   `renders/<id>/`.
7. **Deliver** the MP4, the cover and the post package (section 12). Note the delivery in the
   project doc `claude/video-pipeline.md`.

## 12. Post package (`packages/<id>.md`, English only)

- **Facebook / Instagram Reels:**
  - the first line is the hook (the question plus 1 emoji)
  - 2–3 short sentences with the payoff
  - end with the comment question
  - 3–5 hashtags at the end
- **TikTok:**
  - one-line hook in under 100 characters, plus the comment question
  - 4–6 hashtags: a mix of broad tags and topic tags
  - suggested on-screen cover text
- **YouTube Shorts:**
  - Title: the question with the keyword up front, under 60 characters, plus `#shorts`
  - Description: 2–3 sentences that use the search words, then the sources
- **Posting setup:**
  - the cover file and its title text
  - first-hour actions (pin a comment, reply to early comments)
  - suggested posting time
  - keywords for the caption
- **Sources:** copied from the job.

## 13. Checklist before sending a storyboard

- [ ] Opens in the bright real world; the hook question is on screen in the first second
- [ ] No dark studio, no boxes for hero objects, no brand logos
- [ ] Hero object from the Blender library; props in code, light colours
- [ ] Sting cut is a dolly-through cross-fade; explain mode is hologram or 2D in code
- [ ] Every camera built with `movesToKeys` / `keysPose` / `float` / `logZoom`
- [ ] All text inside `SAFE`; captions at `top` unless the subject is up there
- [ ] Credit card for people; FactCard for one number; facts double-sourced
- [ ] Outro question + silent follow hold; cover registered in the job
