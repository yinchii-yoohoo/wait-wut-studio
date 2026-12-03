# Wait Wut?! visual style guide

Every new video follows this. It comes from the owner's feedback on the
first batch (3 Dec 2026) and his two reference images in `docs/style/refs/`
(reference only; never put them in a video).

## The story shape
1. **Start in the real, everyday world** (a plane flying, a kid playing, a desk
   with today's mouse, a car at the pump). The viewer knows nothing; show the
   familiar thing first, then zoom in. One idea per shot.
2. **Hook question on screen in the first second.**
3. **Break it apart** at the reveal (ref 01): the real object comes apart in
   motion, parts flying outward with speed and motion blur while the core
   stays readable.
4. **Explain in "blueprint" mode** (ref 02): the parts become clean glowing
   wireframes floating in space, with small callout labels, measurement lines
   and a grid. Highlight the one part that matters in orange.
5. **Put it back together** as the real object, then the end-card question.
- Time jumps (e.g. today's mouse -> 1964) use a rewind / time-machine effect.

## Realism
- Things that exist must look like the real thing: real proportions, real
  materials. Prefer real models over shapes built from boxes.
- Model sources, in order: Smithsonian Open Access (CC0 scans of real
  historical objects), Poly Haven (CC0, realistic models + HDRI lighting),
  Sketchfab Creative Commons models (credit the author in the description),
  Kenney / Quaternius (CC0, stylised fillers such as people).
- Record every model and its licence/credit in `public/models/LICENSES.md`.
- When building from scratch, use real dimensions and note the source.
- Real people (inventors): documentary credit card with name, role, year.
  No photos of real people pulled from the web.

## Look
- Light and friendly: daylight / cream / sky-blue environments. The video is
  one piece: no bands, borders or shaded strips at the top or bottom.
- Text: navy #0E1530 with a light outline. Orange text uses #D63A14
  (4.2:1 on cream); bright brand orange #FF4F28 is for shapes and fills only.
- Blueprint mode colour scheme: decided by the owner's look test (see the
  "Decisions" section below).
- Fonts: Fredoka for all video text.

## Sound
- Voice: Kokoro `af_heart`. The sting line keeps the original "Wait..." and
  raises only "what" (`pitchAfterPause`, value per Decisions).
- On-screen sting text reads **"Wait… What?!"** (the brand name "Wait Wut?!"
  stays on the logo and end card).

## Process
- Storyboard first: 5-6 stills with the line under each, sent to the owner.
  Render on GitHub only after he approves.

## Decisions
- Blueprint colour scheme: _pending look test_
- Sting pitch for "what": _pending voice test_
