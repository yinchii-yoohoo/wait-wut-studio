# Wait Wut?! studio

Pipeline for the Wait Wut?! short-form channel (FB, IG, TikTok, YouTube Shorts).
Owner: Yinchii. Content (from 15 Dec 2026): **transportation only** (cars, planes, trains, buses, bikes,
scooters, ships…), told like a friend sharing a story with a friend (never an expert lecturing). One post every
day. The "5 facts" series keeps its old subject rules. Scope, the five kinds of idea, the "real knowledge" rule
and the realistic look (owner, 15 Dec): **docs/CONTENT.md**, which wins over older lines below.

## How the chats work together (owner, 15 Dec)
The owner keeps separate chats: one makes videos, one analyses performance, one plans the posting calendar, plus a
weekly idea scan (scheduled task, Saturdays 08:00 Bangkok). They share no memory of each other, so **this repo is
the one place the rules live**. Every chat pulls `main` first and writes its changes back here.

| What | Source of truth (repo) | Phone copy (project "Wait Wut?!") | Who updates it |
|---|---|---|---|
| Video rules | `CLAUDE.md`, `docs/GUIDEBOOK.md`, `docs/STYLE.md` | `claude/video-guidebook.md`, `claude/video-pipeline.md` | video chat |
| What we make | `docs/CONTENT.md` | `claude/video-pipeline.md` (summary) | any chat, when the owner decides |
| Posting calendar | `research/calendar-december.md` | `claude/content-calendar.md` | calendar chat; video chat updates status |
| Results and lessons | `docs/performance-log.md` | — | analysis chat |
| Ideas and picks | `research/YYYY-MM-DD-scan.md`, `research/picks-log.md`, `research/five-facts-series.md` | — | weekly scan |
| Post captions | `packages/<id>.md` | — | video chat |

**The video chat follows the calendar as it is** (owner, 29 Dec: "we won't drop anything yet… follow the calendar… no need to adjust"): it updates a
clip's status only and never moves, swaps or drops a topic; it may say what it would change, the owner and the calendar chat decide.

When a rule changes, change the repo file first, then its phone copy, in the same turn. If two files disagree,
the newest dated owner decision wins; fix the other file.

## How a video gets made
1. A job file in `jobs/` describes the video: composition, length, voice lines
   with start times, music seed, sound-effect hit times.
2. Pushing a job file to `main` triggers `.github/workflows/render.yml`.
   It renders on GitHub's servers and publishes the MP4 to the `renders`
   branch (`renders/<job id>/`) and as a downloadable artifact.
   Split render (5 Dec): `prep` (voice, music, props) -> `chunk` matrix (pieces of `CHUNK_FRAMES`
   frames on parallel machines, muted) -> `finish` (join, Remotion audio-only mix, loudness, cover,
   publish). The car model is heavy (~5 s/frame on CI), so one machine can't finish in 2 h.
   Re-run by hand: `gh workflow run render.yml -f job=jobs/<id>.json`. Failed-job logs: `ci-logs` branch.
   v3 jobs render as a clean picture + a text layer (22 Dec): text-only changes use `scripts/retext.py`, about 6 min, no 3D; new sound or a few pieces: workflow "Finish again", GUIDEBOOK 24.20-23
   (GUIDEBOOK 24.16-18).
3. `scripts/run_job.py` does the work: `voice/tts.py` (Kokoro AI voice) ->
   `music/compose.py` (original music + SFX made in code) -> Remotion render ->
   loudness to -14 LUFS.

## READ FIRST: docs/GUIDEBOOK.md (every video follows it; reference build plane-window-v3)
The guidebook locks the approved look and workflow: the real subject already moving on frame 1 with a
2-line contradiction hook -> first hint -> a silent 0.5 s "Wait… Wut?!" stamp at about 4 s -> hologram / 2D-in-code explain
mode -> back to the real world for the payoff -> spoken call to action -> loop back to frame 1.
No fixed length: the content sets it (retention rules from 12 Dec 2026, guidebook sections 1, 8 and 14–17). Never the dark `Studio` backdrop, `chainCamera`, or the first-batch files
(`src/fuel/`, `src/mouse/`, `src/lego/`, `src/plane/`), which the owner rejected.

## PREMIUM LOOK from 20 Dec 2026 (owner): GUIDEBOOK section 25
New jobs use `"style": "v3"` (Inter Tight title, Inter text, soft shadow, no outline; brand rounded font only for old
re-renders). One realistic world and grade in every shot, no plain rooms; people only partly (hands, arms, seated);
the hook and disaster show the whole event in frame, the camera never pans away from the climax.

## CHECK BEFORE SENDING from 20 Dec 2026 (owner): GUIDEBOOK section 24
Run `python3 scripts/qa_scan.py out/final/<id>.mp4` (every frame: any flash = FAIL) and look at EVERY contact sheet
(one frame per 0.5 s) as a viewer before anything goes to the owner; storyboards get the same check. Never send
something I would not post myself.

## REAL PARTS, LIVING PLACES from 25 Dec 2026 (owner): GUIDEBOOK 24.33-34
Real machine parts are built from a manual/patent/photo and must survive an engineer's look; a third of the shots show something other than
the vehicle; every outdoor place has life in the distance (lit terminal kit: `src/planetyre/airfield.tsx`; airliner wheel: `src/planetyre/wheel.tsx`).

## STORY STRUCTURE from 19 Dec 2026 (owner): GUIDEBOOK section 23 wins over every older story rule
Every new single-topic clip: 1 `hook` (the strange/dangerous event happening on screen) -> 2 `disaster` (show what
should have happened; never the answer) -> 3 `constraint` -> 4 chain of `fixN` and `problemN` (owner, 24 Dec: "so"/"but" at most once each, vary the joins; each problem a
VISIBLE consequence) -> 5 `payoff` (the real answer = calm version of frame 1, last line runs into line 1). One sentence
= one 2-3 s shot, events not diagrams, one mechanism, 25-48 s, numbers optional. Job `"structure": "event-chain"`.
Unposted scripts were deleted 19 Dec; start fresh. Evidence: `research/2026-12-18-viral-structure.md`.

## THE HOOK RULES from 28 Dec 2026 (owner): GUIDEBOOK section 27 wins over older hook rules
Nine words or fewer, about something the viewer has touched, sat in or seen; words a 10-year-old uses in every line; no "yet" sentences; the first
frame works with the sound off; send three hooks for the owner to pick. Engineering is the answer, never the opening.
**No metaphors or comparison phrases** (owner, 29 Dec: "childish"): say plainly what happens or give one real fact. The answer comes after about 60 % of the script;
name the real thing ("hydroplaning") once, after showing it.

## THE TYRE PATTERN from 23 Dec 2026 (owner: "follow that structure clearly"): GUIDEBOOK section 26
The owner's four clips that feel most like him, all over 5K on Meta: tyre (best, ~68K), engines-out glide, windscreen dots,
lightning. The tyre clip's structure, style and storytelling lead. Topic gate: a familiar vehicle, a contradiction in line 1
("X, yet Y"), clever engineering as the answer, the viewer leaves with something. Danger is optional; calm friend, no hype.
Reference script `jobs/tyre-birthday.json`; breakdown `research/2026-12-23-tyre-breakout.md`.

## VISUALS from 17 Dec 2026: GUIDEBOOK section 21 (a full world in every frame)
Owner rejected the empty-sky glide v1. Every frame needs an environment (ground/sea + sky with clouds or haze), depth,
constant motion and explanation on the real model. Outdoor kit: `src/common/world.tsx` (photo skies from `public/env/`,
ocean, cumulus with shadows, terrain, runway, haze). Voice says units in full; aviation heights in feet.

## OWNER FEEDBACK 18 Dec 2026 (Game Boy rejected, not posted): GUIDEBOOK section 22
Story and pacing missed and it dragged; the pop-up name card is retired; 5-facts series stays (only Game Boy was wrong).

## TEST from 17 Dec 2026 (owner yes), next 4 clips: GUIDEBOOK section 20 wins over the stamp/cta lines below
Real object on screen until about 8 s (explain on it; holograms only as short cutaways later), **no** "Wait… Wut?!"
stamp (no `sting` line), **no** spoken cta: job `"ending": "payoff"`, end on the `payoff` line, and `Explainer` shows the
follow button during it. Why and the numbers: `research/2026-12-17-own-retention.md`. Revert: remove `"ending"`, add
back the `sting` and `cta` lines.

## Style v2 (13 Dec 2026, opt-in per job with `"style": "v2"`): guidebook section 18
Thin text and minimal labels (`src/common/look.ts`), exploded views (`src/common/exploded.tsx`, demo
`ExplodeDemo`), CC0 sound library (`public/sfx/`, job hit `kind` = a role in `public/sfx/library.json`),
`hook-writer` skill for scripts, `scripts/check_pacing.py` before every storyboard. Revert point: branch `pre-v2`.
- Scripts (17 Dec, GUIDEBOOK section 19, `research/2026-12-17-script-study.md`): event-now opening, stakes by ~6 s,
  a but/so chain of problems and fixes, numbers with a feel, names and dates in the second half, end on the callback.
  Check with `python scripts/check_pacing.py drafts/<id>.json --real` (real voice; the estimate runs ~35% long).
- People: `src/common/people.tsx` -> `<Person who="remy|pete|megan|kate|louise" t={t} acts={[{clip: "Walking", from: 0}]} />`,
  14 shared Mixamo clips (Idle, Walking, SittingIdle, SittingTalking, Typing, Talking, TalkingOnPhone, Pointing (seated),
  Surprised, PickingUpObject, LookingAround, Tripping, Driving, Thinking), cross-faded, scaled to `height` (1.75 m).
  Test comp `PeopleTest`. Licence notes in public/models/LICENSES.md (keep the repo private). More clips: the owner's
  Mixamo account in Chrome, FBX Binary, Without Skin, 30 fps; convert in Blender into mixamo-animations.glb (NLA clips).
- Voice: `"delivery": "expressive"` in a job (voice/delivery.py): speed/pitch by role (hook, hint, payoff, cta),
  presence EQ + compression; `"voice": "af_heart+af_bella:0.35"` blends voices. Missing = the old delivery.
- Music: `"music": {"style": "bright"}`: mallet hook with call-and-response, plucky bass, snaps and shaker, a stop +
  riser into the payoff (default: the line before `cta`), bell button at the end. `soft` stays the default.

## Visual style: docs/STYLE.md (owner's references in docs/style/refs/)

## Storytelling rules (from owner feedback on the first batch)
- Tell it to a friend who knows NOTHING about the topic. Frame 1 shows the real subject
  itself, already moving, in its everyday world (no wide establishing shot, no fade from black);
  the hook question and the object must both be clear by 2 s (guidebook section 14).
- One idea per shot, fast shot changes (every 2–3 s). Drip the answer: a first hint within about 3 s,
  a second clue around the middle, the full answer in roughly the last fifth, then the follow line
  straight after with no dead time (guidebook section 15).
- Before rendering, send the owner a storyboard: 5-6 preview stills with the
  line under each. Render only after he approves (renders take 15-20 min).
- People who are credited (inventors etc.): NO pop-up name card (owner, 18 Dec: "it looks so AI"); show the name
  in the world itself or in voice and caption, a fresh idea each time (GUIDEBOOK section 22). Do not pull photos of
  real people from the web; leave a photo slot only if the owner supplies a photo he has rights to.
- Look: light and friendly (cream / sky-blue backgrounds), navy text.
  Brand orange #FF4F28 is only 2.9:1 on cream, so orange TEXT uses #D63A14
  (4.2:1); bright orange stays for shapes and fills. Check contrast.
- No photos or footage (all ages). From 15 Dec (owner): detailed, realistic 3D models made by modellers are
  allowed for vehicles, machines and teardowns (free models only; CC0/CC BY/BY-SA, and for now also BY-NC and free
  editorial, tagged; never ND), see docs/CONTENT.md and docs/MODELS-SHORTLIST.md. Licences in public/models/LICENSES.md.
- Exception (owner, 8 Dec): the "5 facts" series only may mix REAL photos with the animation for
  history facts (too many objects to model in 3D). Every other video stays animation only.
  Real photos: free licences only (public domain, CC0, CC BY, CC BY-SA from Wikimedia Commons etc.),
  each file's licence and credit recorded in `public/photos/<id>/CREDITS.md` and a short credit line in the post description;
  never Google images, other creators' clips, press-site "editorial use" photos or a brand's own ads/videos.
  No photo appears twice in a video, and no photo stays on screen long: about 2-2.5 s each, always with
  movement (slow push/pan, parallax cut-out), broken up with animated labels, counters and 3D/2D inserts.
  A brand logo may be shown plainly when the fact is about it (identifying use), never distorted or
  used to make the video look official.

## Rules
- Format: 1080x1920, 30 fps, 9:16. No fixed length: the content sets it (cut lines that add nothing, no padding). Hook title
  and voice from frame 1, a silent "Wait… Wut?!" stamp (about 0.5 s, sound effect only) at about 4 s, the spoken call to action at the end.
- Safe area (owner, 5 Dec, after testing on the apps): no text above y 340 or below y 1480,
  nothing right of x 960 (TikTok buttons). `SAFE` in `src/common/Captions.tsx` drives the hook
  title, captions and labels; keep new text inside it.
- Follow button (owner rule, 11 Dec): every video ends with the follow overlay (`src/common/FollowOverlay.tsx`,
  shown by `Explainer` on the `cta` line): our real W?! logo as the avatar (`public/brand/avatar.png`),
  @WaitWut, red "+ Follow" pill; big, centred (y about 1250), pops up 0.5 s before the line, tapped on
  "follow" (at least 1.2 s after it appears), slow readable change to "✓ Following". Guidebook section 8.
- Ending (from 12 Dec 2026): no end card and no silent hold. Straight after the payoff, with no pause,
  the last line (id `cta`) says "Now you know. Follow for one of these every day.", then the video cuts
  back to frame 1 so it loops (guidebook section 8). Never end a new job on an `outro` line: that id
  turns on the retired orange `Outro` card (`src/common/Outro.tsx`) and the 4.0 s `END_HOLD` in
  `voice/tts.py`, which stay only for re-renders of older jobs.
- Music: subtle background music in every video (`style: soft`, volume 0.35, ducked under the voice). Owner confirmed soft over bright, 13 Dec.
- Cover: NOT needed (owner, 6 Dec: he uses a frame of the video as the cover). Don't add a `cover` key to
  new jobs; the post package names a good frame time instead. `src/common/Cover.tsx` stays for if he asks again.
- Post package per video (`packages/<id>.md`): English only (no Thai post), short. The caption line is NOT the video's first
  line (owner, 29 Dec): a second, very simple question that makes people curious and that the video answers (rules and example:
  guidebook section 12). It is the YouTube title (+ `#shorts`) and the first line of the TikTok/Reels caption, then required
  credits and 3-5 hashtags, plus the cover frame time. Offer three, mark the best.
  Right under it, always a ready **first comment** to pin (owner, 31 Dec): one easy question about the viewer's own experience (section 12).
  Send the title and the first comment together. Sources stay in the job.
- Facts: only facts checked against a primary source or two independent
  reliable sources. No leaks or rumours. Keep a source list per video.
- Visuals: 3D motion graphics built in code (Remotion + three.js). No footage
  or images taken from other creators or news sites.
- Audio: Kokoro voice (Apache-2.0) and music from `music/compose.py` only, so
  everything is owned and cross-posts to all platforms without claims.
- Brand colours in `src/brand/brand.ts`. Video fonts (look v3, owner 20 Dec): Inter Tight (titles) and Inter
  (everything else), both OFL; Fredoka only for re-renders of v1/v2 jobs. The logo font is Canva-licensed, so the
  logo itself is used as an image.
- Remotion skills are in `.claude/skills` (3D rules: `remotion-markup/3d.md`). For the 2D layer
  (hook title, captions, fact cards, labels) use the `impeccable` skill's polish/typeset/
  colorize passes; it does not apply to 3D models.
- Airliner detail (doors, window surrounds, cheatline, panel seams, flap lines) is painted on
  canvas textures in `src/common/airliner.tsx`; clouds are noise-textured billboard puffs.
- Animate only from `useCurrentFrame()`; never `useFrame()`.

## Making a new topic video (the library)
- Follow docs/GUIDEBOOK.md section 11. Copy the structure of `src/plane2/PlaneWindow2.tsx` (reference) or
  `src/fuel2/FuelArrow2.tsx`: a beats() map from line ids, real-world and explain scenes, cameras from
  `movesToKeys` + `keysPose` + `float` (+ `logZoom` for zooms), a `Scene` that cross-fades `Layer`s between
  worlds, wrapped in `<Explainer>` (hook title with [orange] words, sting, captions, pinned labels,
  FactCards, audio; new videos end on the `cta` line, guidebook section 1). Register it in `src/Root.tsx` with `metadataFromTimeline` and a
  `default-timeline.json` made by `python voice/tts.py drafts/<id>.json - src/<dir>/default-timeline.json --estimate`.
- Shared parts: `src/common/three.tsx` (smooth camera paths, logZoom, projection, rounded boxes; `Studio` is retired),
  `src/common/Explainer.tsx`, `src/common/Captions.tsx`, `src/common/Outro.tsx`.
- Preview stills before pushing: `FRAMES="60,300" RENDER_FLAGS="--browser-executable=$(which google-chrome) --is-production=false" python scripts/run_job.py jobs/<id>.json --estimate`
- Line ids `sting` and `outro` are special (sting art "Wait… Wut?!"; from 11 Dec the sting is a silent 0.5 s stamp,
  `{"id": "sting", "say": "", "silent": true}` with no voice, guidebook section 7; `outro` = the
  retired end card, so new jobs end on a `cta` line instead). The first voiced line after the hook ends the hook title.
- No shaded bands at the top/bottom of the frame: the video is one piece.
- Draft jobs live in `drafts/` (not watched by GitHub). Move a job into `jobs/` only after the
  owner approves the storyboard; that push starts the render.
- New reusable parts: `src/common/env.tsx` (DaySky, Clouds, HoloEnv, HoloShape),
  `src/common/airliner.tsx` (stylised airliner). Reference build: `src/plane2/PlaneWindow2.tsx`.

## Blender (hero models only)
- MCP for Blender runs on the owner's MacBook (Blender 5.3, add-on enabled, server on
  localhost:9876, telemetry off). Tools appear as `blender__*` only while his Mac, the Claude
  app and Blender are open.
- Use it for big reusable models (airliner, car, mouse); small one-off props stay in code.
- Owner, 15 Dec: our own builds of complex mechanisms (jet engine, car engine, gearbox) don't look real enough to
  show facts. Use a detailed licensed model instead (docs/CONTENT.md, "Visual look").
- Workflow: model in Blender -> save `.blend` + export `.glb` to `~/WaitWut-3D/models/` on his
  Mac (folder granted to Claude) -> stage it into the repo `public/models/` -> load with
  `useGLTF` in Remotion. GitHub renders never need the Mac.
- One object = one Blender file named after the object (owner's rule), e.g. `Airplane.blend`,
  `Cabin Window.blend`, next `Hatchback Car.blend`, `Computer Mouse.blend`, `Wooden Mouse 1964.blend`,
  `Toy Brick 1958.blend`. Scene and top collection carry the same name; the glb is the kebab-case
  version (`hatchback-car.glb`). Copies of every .blend go in `blender/`.
- Each hero model is built to real dimensions and checked against an owner-approved side/top
  reference: ortho render in Blender laid over the reference, outlines must coincide (see the
  Airplane v3 notes). Real products: keep the proportions, never the brand (no logos, badges,
  grilles or lamp graphics of a real maker); our own colours.
- Car reference (proportions only): `docs/style/refs/hatchback-car-side.png` (a current compact
  premium hatchback; published size 4361 x 1800 x 1459 mm, wheelbase 2670 mm, 19 in wheels).
- No AI 3D/image/video generators. Sketchfab / Poly Haven models only as allowed in docs/CONTENT.md, and
  the add-on's import stays off until the owner switches it on.

## Realistic model library (17 Dec 2026, free models from Fab)
On the owner's Mac in `~/WaitWut-3D/models/`, one .blend per vehicle, scaled to real size (metres), centred, wheels on
the ground, textures packed, the scene's custom property `credit` holds the credit line. Originals and licences:
`~/Downloads/WaitWut Models/` (README) and `docs/MODELS-SHORTLIST.md`. Export a .glb into `public/models/` only when a
video uses it (files are 3-94 MB). Credit CC BY models in the post description.
| File | Size L x W x H (m) | Notes |
|---|---|---|
| `Sedan Car.blend` | 4.95 x 2.16 x 1.50, wheelbase 2.90 | generic full-size sedan, rigged (Rigacar), separate parts; CC BY MMCWorks |
| `SUV.blend` | 5.05 x 1.95 x 1.95, wheelbase 3.02 | boxy overland SUV, opening doors (keyframed); its wheels needed their transforms restored on import |
| `Motorbike.blend` | 2.10 long | photoscan, one mesh; CC BY sixonetwo |
| `Electric Scooter.blend` | 1.12 long | one mesh; CC BY Gesta2 |
| `Bicycle.blend` | 1.85 long | separate frame, wheels, crank, pedals, chain, steering |
| `City Bus.blend` | 12.2 long | low detail; CC BY 3D SHOP |
| `Subway Car.blend` | 23.0 long | full interior; materials rebuilt from its texture set |
| `Steam Locomotive.blend` | 11.96 long (native, not checked) | 160 named parts (good for exploded views); materials import as chrome, need fixing; CC BY cjhosken |
| `Light Aircraft.blend` | 8.21 x 11.0 span x 2.72 | Cessna 172 numbers; 2 meshes only; CC BY VivaRelei |
| `Jet Engine.blend` | 4.97 x 1.99 | 10 named parts (blades, combustion chambers, nozzle, cone...) |
| `Airliner A320neo.blend` | 37.6 x 35.8 span x 12.2 | **main narrow-body** (17 Dec): 59k faces, LEAP-1A engines with fan blades, doors, placards, gear, sharklets; our white paint; GPL-2.0 FlightGear A320-family |
| `Airliner 787-8.blend` | 56.7 x 59.6 x 16.3 | wide-body twin, flaps/slats/spoilers as separate parts; white paint from its paint kit; GPL-2.0 FlightGear |
| `Airliner 777-300ER.blend` | 74.4 x 64.8 x 18.1 | wide-body twin, low detail (12k faces): wide or mid shots only; white paint from its blank kit; GPL-2.0 FlightGear |
| `Airliner 747-8i.blend` | 76.6 x 68.4 x 20.0 | four-engine jumbo, low detail: wide/size-comparison shots; plain white; GPL-2.0 FlightGear |
| `Airplane.blend` (ours) | A320, see below | backup narrow-body; keep for cutaways (its Structure/Cabin/Systems layers) |
Airliners (17 Dec): nose +X, up +Z, centred, wheels on z 0. Sources and authors: `~/Downloads/WaitWut Models/11-FlightGear-Airliners/`
(converted from the FlightGear .ac files) and docs/MODELS-SHORTLIST.md. GPL-2.0 = free to use and change; credit the authors in the
post description (the scene's `credit` property). No airline liveries or tail numbers. A higher-detail wide-body (attben's "Commercial
Long-Range Aircraft", Fab, Unreal format only) needs Unreal Engine on the Mac to export; not done yet.

## The Airplane model (our traced A320, backup since 17 Dec: hero shots use `Airliner A320neo.blend`; keep this one for cutaways)
- `src/common/airplane3d.tsx` -> `<BlenderAirplane layers={...} controls={...} glow fanSpin />`, file
  `public/models/airplane.glb` (parts list: `airplane-parts.json`, windows/doors: `airplane-meta.json`).
- Built to Airbus AC A320 numbers (length 37.57, span 35.80, height 11.76, wheelbase 12.64, track 7.59,
  door stations, 22.9 x 31.2 cm windows at 21 in pitch). Livery is ours, not a real airline.
- Layers (hide for cutaways): Exterior, Doors, ControlSurfaces, LandingGear, EngineCowls, EngineCore,
  Structure (frames, stringers, floor, spars, 27 ribs/wing, fuel tanks, bulkheads), Cabin (seats, bins,
  galleys, lavs, LD3 containers), Cockpit (seats, sidesticks, displays, pedestal, avionics bay), Systems
  (servo actuators, flap tracks/screw jacks, slat tracks, THS screw jack, APU).
- Controls: flaps, slats, spoilers, aileron, elevator, rudder, ths, gear, gearDoors, doors, reversers,
  fanCowls. Each moves on a `Hinge_*` node (rotate about local X). Per wing: 5 slats, 2 flaps,
  1 aileron, 5 spoilers; THS + 2 elevators; 1 rudder. Sign rules are in the component.
- v3 (2026-12-04): fuselage outline, cockpit glazing, door/exit/window stations, fin + dorsal fillet, sharklets,
  wing height (root -0.95 m, dihedral 6.2, LE sweep 29.5) and belly fairing were traced from the owner's A320 side
  elevation (`blender/a320_v3.py`; overlay check = ortho side render vs the reference, outlines must coincide).
  Cabin windows centre z 0.655 at 40 stations (meta `windowXs`), Door 1 centre 4.90 m from the nose, nacelles neo-size.
- Details layer: 3 pitots, 3 AOA vanes, 2 TAT probes, static-port plates, VHF/ATC/DME/ELT/TCAS/GPS
  antennas, beacons, landing/tail lights, static wicks, fuel vents, pack inlets, drain masts, wipers.
- HARD RULE (owner): nothing inside may cross the skin. After any interior change run the Blender text
  block `containment.py` -> `enforce()` (clamps every interior vertex into its fuselage / wing / tail
  envelope) and check `enforce(apply=False)` returns (0, 0, 0.0, '') before exporting.
- Rebuild/extend in Blender: open `Airplane.blend`; text blocks inside it (`a320_lib.py`, `a320_v3.py`,
  `pose_airplane.py`, `export_airplane.py`, `containment.py`); copies in `blender/`.

## The Hatchback Car model (use this for anything car)
- `src/common/hatchback3d.tsx` -> `<BlenderHatchback layers={...} controls={...} lights arrowGlow paint holo />`, file
  `public/models/hatchback-car.glb` (layers/hinges: `hatchback-car-parts.json`, key points: `hatchback-car-meta.json`).
  Units are METRES (scale it yourself); three axes: nose +x, roof +y, car's right side +z. `HATCHBACK.fuelDoor`,
  `.fuelGaugeArrow`, `.cluster`, `.steeringWheel` give world points for labels and camera targets.
- Proportions of a BMW M135i (F70): 4361 x 1800 x 1459, wheelbase 2670, 235/40 R19. Our design details and deep metallic
  blue paint; no badges or brand graphics. Right-hand drive. Fuel door on the RIGHT rear; the gauge arrow points right.
- Layers: Body, Doors, Glass, Lamps, Trim, Wheels, Interior_Seats, Interior_Cockpit, Interior_Console, Interior_DoorCards,
  Interior_Trim, Mech_Fuel (filler cap, pipe, saddle tank). Controls: doorFL/FR/RL/RR, bonnet, tailgate, fuelDoor (0..1),
  distance (metres driven, rolls the wheels), steer (-1..1). Test views: `HatchbackTest` composition.
- Known gaps (v5, 5 Dec): front end not yet M135-like (nose tall/flat, no side intakes), plain 5-spoke wheels, no plate/
  exhausts/diffuser detail, empty engine bay, interior is the simple v1. Keep hero close-ups on the side, rear quarter,
  fuel door and the gauge until the next model pass. State and plan: project doc `claude/3d-build-handoff.md`.
- Rebuild in Blender: `Hatchback Car.blend`, run `_build/hatchback_v5.py` then `_build/hatchback_interior.py` (text blocks
  inside the file, copies in `blender/`); the interior script prints the containment check, which must be (0, 0, 0.0, '').

## The Victorian set v1 (7 Dec): Horse, Carriage, Person (traffic-light video, reusable for anything before ~1900)
- Files on the Mac: `~/WaitWut-3D/models/Horse.blend`, `Carriage.blend`, `Person.blend` (scene + top collection named the same). Copies in `blender/`. Exports: `public/models/horse.glb`, `carriage.glb`, `person.glb` + `*-meta.json`. Component: `src/common/victorian3d.tsx` (`BlenderHorse`, `BlenderCarriage`, `BlenderPerson`, `HansomCab`). Test comp `VictorianTest` (views 0-4).
- Builders are text blocks inside each .blend: `horse_build.py` + `horse_tack.py`, `carriage_build.py`, `person_build.py`.
- **Horse:** bay cab horse, withers 1.60 m, length 2.50 m. Body traced on the owner's reference photo (side overlay). Lofts + muscle ellipsoids, voxel remesh 11 mm, decimated to about 26k verts. Bay colouring in vertex colours (black points, dark muzzle). Armature (Body, Neck1/2, Head, Tail1-3, 4 bones per leg), auto weights. Clips: `Walk` (32 frames, 4-beat, 1.15 m per cycle), `Stand`. Harness bone-parented: collar, hames, saddle and girth, terrets, tugs, back strap, crupper, breeching, hip strap, traces, bridle with blinkers, bit, reins.
- **Carriage:** London hansom cab, 1860s. Science Museum example: 4.10 m long incl. shafts, 1.82 m wide, 2.45 m high. 1.50 m wheels (14 spokes) on `Hinge_WheelL/R`. Driver's high seat behind the roof, rein rail, front folding doors, lamps, leaf springs, shafts. Attach points: horse origin (2.45, 0, 0), driver seat, rein rail. Default colours: green body, yellow wheels (recolour via `paint` / `wheels`).
- **Person:** one rigged adult, 1.76 m. Skin kept only for the head and neck (every outfit covers the rest). Outfits by name prefix: `Base_` (hair, moustache, eyes, brows, trousers, boots, gloves), `Coachman_` (caped box coat, scarf, top hat), `Police_` (1860s Met tunic, belt, buttons, custodian helmet, badge). Clothes take weights from the body via Data Transfer. Clips: `Stand`, `Sit` (60 frames), `Crank` (30), `Walk` (32).
- **Coach Carriage** (`Coach Carriage.blend` -> `coach-carriage.glb`, `FourWheelerCab` / `BlenderCoach`): London four-wheeled cab ("growler", a working Clarence), body after the Carriage Foundation's Clarence (8 ft x 4 ft 7 in x 6 ft 2.75 in). Driver on a box seat at the FRONT; the hansom's driver sits on the high seat at the BACK (Science Museum, Britannica). Hansom now has the roof trapdoor (fares and directions).
- **Motor Car 1886** (`Motor Car 1886.blend` -> `motor-car-1886.glb`, `BlenderMotorCar1886`): generic three-wheeled motor car, proportions of the first petrol car (2.70 x 1.40 x 1.45 m, wheelbase 1.45 m), tubular frame, wire wheels, rear engine + horizontal flywheel, chain drive, tiller; no badges.
- Traffic-light video uses all of these; London scenes render with shadows (`SceneCanvas shadows`) and `Building` blocks with real trim depth. Don't render stills in parallel locally (Chrome aborts, exit 134).
- Gotchas: switch files with save_as + strip (never `open_mainfile`). Export skinned models with `export_apply=False` and `export_animation_mode='NLA_TRACKS'` (one NLA track per clip).
- Known gaps for v2: blinkers stand 2-3 cm off the head; small skin specks at the person's shoulders; the coachman's coat skirt balloons when he sits; the tail is a single shape; no faces in detail (fine at street distance); person.glb is 5.3 MB (compress with meshopt later).
- Status: owner approved the models 7 Dec ("very good, almost there"); traffic-light storyboard v2 sent 7 Dec.

## Voice settings
- OWNER'S PICK (13 Dec 2026, sample C): every NEW job uses `"voice": "af_heart+af_bella:0.35", "speed": 1.05,
  "delivery": "expressive"` with `"music": {"style": "soft"}` (he kept the soft music; `bright` stays available
  but is not the default). Older jobs keep what they have.
- Voice `af_heart`, speed 1.05 (the old setting, for re-renders of older jobs). New videos have no spoken sting (guidebook section 7). For re-renders of older jobs, the "Wait... what?!" line uses
  `"pitchAfterPause": 2, "tailGain": 1, "pre": 0.2, "gap": 0.5` (owner's pick, option 1).

## Rendering in the cloud workspace (not GitHub)
Remotion's own browser and the Kokoro model can't be downloaded there, so
preview renders use the installed Chrome and skip the voice:
`npx remotion render <Comp> out/x.mp4 --browser-executable=$(which google-chrome) --gl=swangle --is-production=false`
