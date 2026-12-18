# Wait Wut?! visual style guide

The step-by-step rules live in `docs/GUIDEBOOK.md` (it wins where the two differ). Every new video follows this. It comes from the owner's feedback on the
first batch (3 Dec 2026) and his two reference images in `docs/style/refs/`
(reference only; never put them in a video).

## The story shape
1. **Start on the real subject, already moving** (from 12 Dec 2026, GUIDEBOOK section 14):
   frame 1 shows the object the question is about, in its everyday world, mid-move. No
   wide establishing shot, no fade from black. One idea per shot.
2. **Hook on screen and voiced from frame 1:** a 2-line contradiction ("Everyone knows X. /
   So why…?", GUIDEBOOK section 5).
3. **Break it apart** at the reveal (ref 01): the real object comes apart in
   motion, parts flying outward with speed and motion blur while the core
   stays readable.
4. **Explain in "blueprint" mode** (ref 02): the parts become clean glowing
   wireframes floating in space, with small callout labels, measurement lines
   and a grid. Highlight the one part that matters in orange.
5. **Put it back together** as the real object for the payoff, then the spoken call to
   action and a cut back to frame 1 so it loops (no end card, GUIDEBOOK section 8).
- Time jumps (e.g. today's mouse -> 1964) use a rewind / time-machine effect.

## Realism (owner decision 3 Dec: animation only, suitable for all ages)
- No real-world assets: no photos, footage, 3D scans or photoreal models.
  Everything is animated / stylised 3D (clean, friendly, toy-like quality).
- Things that exist must still be recognisable: real proportions and the
  real shape language (an airliner looks like an airliner), rendered in the
  stylised look. Use real dimensions and note the source.
- Models: build in code, or stylised CC0 packs (Kenney, Quaternius) for
  people, kids, props. Record every model and its licence in
  `public/models/LICENSES.md`.
- Real people (inventors): no pop-up name card (owner, 18 Dec); show the name in the world or in voice and caption
  (GUIDEBOOK section 22).
  No photos of real people pulled from the web.

## Look
- Light and friendly: daylight / cream / sky-blue environments. The video is
  one piece: no bands, borders or shaded strips at the top or bottom.
- Text: navy #0E1530 with a light outline. Orange text uses #D63A14
  (4.2:1 on cream); bright brand orange #FF4F28 is for shapes and fills only.
- Blueprint mode colour scheme: decided by the owner's look test (see the
  "Decisions" section below).
- Fonts: Fredoka for all video text.

## Layout, ending, cover (owner, 5 Dec)
- Text stays inside the safe area: y 340-1480, x 70-960 (`SAFE` in Captions.tsx).
- Ending (from 12 Dec 2026): no end card. Straight after the payoff the voice says "Now you know.
  Follow for one of these every day.", then the video loops back to frame 1 (GUIDEBOOK section 8).
- Cover: one template for every video (`src/common/Cover.tsx`): the subject in a light 3D
  scene, the question big at the top with orange key words, an orange-ringed zoom bubble on
  the detail that answers it, and the navy "Wait Wut?!" badge at the bottom. Key content stays
  in the centre 3:4 crop (y 240-1680) so profile grids don't cut it.

## Sound
- Voice: Kokoro `af_heart`. On older videos the sting line keeps the original "Wait..." and
  raises only "what" (`pitchAfterPause`, value per Decisions).
- On-screen sting text reads **"Wait… Wut?!"** (channel name, owner 5 Dec). From 11 Dec it is a
  silent stamp of about 0.5 s with a sound effect, no voice (GUIDEBOOK section 7).
- Subtle background music in every video, ducked under the voice (GUIDEBOOK section 7).

## Quality toolkit (adopted 3 Dec 2026)
- Skills in `.claude/skills`: Remotion (official), three.js (CloudAI-X, MIT), R3F
  post-processing / lighting / materials / loaders / geometry (EnzeD, MIT).
- Build real-proportion models in code (see `src/common/airliner.tsx`: lofted
  airfoil wings, lathe nacelles, real A320 ratios) instead of boxes.
- Light every scene with the soft procedural studio environment
  (`EnvLight` in `three.tsx`) + a warm key light; no tone mapping (`flat`).
- Lessons borrowed from the vox-explainer / title-sequence-3d skills
  (charlie947/motion-graphics-skills, MIT): the opening line promises the
  payoff; every shot moves in depth; one steady camera move per shot; sound
  on every new shot; voice always sits on top of the music.
- Phase 2 option: Blender (via the Blender MCP on the owner's Mac) to model
  hero assets, exported as GLB into `public/models/` and animated here.

## Process
- Storyboard first: 5-6 stills with the line under each, sent to the owner.
  Render on GitHub only after he approves.

## Decisions
- Explain mode: **B, hologram** (deep blue #0B1A3A, cyan wireframe #7FD8FF,
  glow, grid, orange for the part that matters). Used only for the
  break-apart / explain beats; the rest of the video is daylight.
- Sting voice (older videos only; new videos have a silent stamp from 11 Dec): **option 1**: "Wait... what?!" with `"pitchAfterPause": 2,
  "tailGain": 1` at normal speed (1.05), no echo. Owner says it's not yet what
  he imagined, so revisit if a better voice tool appears.
