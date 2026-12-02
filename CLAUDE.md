# Wait Wut?! studio

Pipeline for the Wait Wut?! short-form channel (FB, IG, TikTok, YouTube Shorts).
Owner: Yinchii. Content: evergreen + news about aviation, tech, gadgets, cars,
told like a friend sharing a story with a friend (never an expert lecturing).

## How a video gets made
1. A job file in `jobs/` describes the video: composition, length, voice lines
   with start times, music seed, sound-effect hit times.
2. Pushing a job file to `main` triggers `.github/workflows/render.yml`.
   It renders on GitHub's servers and publishes the MP4 to the `renders`
   branch (`renders/<job id>/`) and as a downloadable artifact.
3. `scripts/run_job.py` does the work: `voice/tts.py` (Kokoro AI voice) ->
   `music/compose.py` (original music + SFX made in code) -> Remotion render ->
   loudness to -14 LUFS.

## Rules
- Format: 1080x1920, 30 fps, 9:16. Hook in the first second, a "Wait… Wut?!"
  beat at the reveal, comment-bait question at the end.
- Facts: only facts checked against a primary source or two independent
  reliable sources. No leaks or rumours. Keep a source list per video.
- Visuals: 3D motion graphics built in code (Remotion + three.js). No footage
  or images taken from other creators or news sites.
- Audio: Kokoro voice (Apache-2.0) and music from `music/compose.py` only, so
  everything is owned and cross-posts to all platforms without claims.
- Brand colours in `src/brand/brand.ts`. Video font: Fredoka (OFL). The logo
  font is Canva-licensed, so the logo itself is used as an image.
- Remotion skills are in `.claude/skills` (3D rules: `remotion-markup/3d.md`).
  Animate only from `useCurrentFrame()`; never `useFrame()`.

## Rendering in the cloud workspace (not GitHub)
Remotion's own browser and the Kokoro model can't be downloaded there, so
preview renders use the installed Chrome and skip the voice:
`npx remotion render <Comp> out/x.mp4 --browser-executable=$(which google-chrome) --gl=swangle --is-production=false`
