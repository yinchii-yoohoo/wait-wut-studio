# Wait Wut?! studio

Makes the channel's vertical videos automatically.

- **Visuals:** 3D motion graphics in code (Remotion + three.js)
- **Voice:** Kokoro AI voice (free, Apache-2.0)
- **Music & sound effects:** composed in code for each video, so they're
  original and safe to post on every platform

## Getting a video
Add or change a file in `jobs/` → GitHub renders it (about 5–10 minutes) →
the video appears in the **renders** branch and under **Actions → latest run → Artifacts**.

You can also run it by hand: **Actions → Render video → Run workflow** and type
the job file, e.g. `jobs/test-voice.json`.
