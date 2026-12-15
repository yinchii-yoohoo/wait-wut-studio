r3f-* skills: MIT, github.com/EnzeD/r3f-skills
threejs-* skills: MIT, github.com/CloudAI-X/threejs-skills

## impeccable
- Source: https://github.com/pbakaus/impeccable (plugin/skills/impeccable, commit 1b869a1, v4.13.1)
- Author: Paul Bakaus. Licence: Apache-2.0 (copy in impeccable/LICENSE-impeccable.txt)
- Used for: the 2D layer of our videos (hook titles, captions, fact cards, labels,
  end card) — typography, colour, layout, motion polish. It is a UI design skill,
  not a 3D skill, so it does not change how the 3D models look.

## sfx-sync (13 Dec 2026)
- Source: https://github.com/Meraj-08/motion-studio-skills (skills/sfx-sync, commit 132ad71)
- Author: Md Meraj Alam. Licence: MIT (copy in sfx-sync/LICENSE)
- Reviewed before adding: the scripts only call ffmpeg/ffprobe and numpy; no network access.
- Used for: placing sound effects on the frame the eye sees and checking them
  (`scripts/audio-check.py sfx.wav --events t:label`). Our hits are written in the job
  (`"sfx": {"hits": [...]}`) and rendered by `music/compose.py`; see GUIDEBOOK section 7.

## Sound library in public/sfx (13 Dec 2026)
- From the coldframe library: https://github.com/Razee4315/coldframe (MIT code; every sound CC0,
  Kenney and freesound via remotion.media). Credits per file: public/sfx/CREDITS.md.
- We took the sounds only (not the coldframe skill, which is built for its own framework).

## eyes (added 15 Dec 2026)
- Source: github.com/moritzkremb/claude-eyes, commit a540961, MIT (copy in `eyes/LICENSE`). Lets Claude watch a video (contact sheets, on-screen text, cuts, editing DNA). The CLI installs on first use; see `eyes/SOURCE.md` for the review notes.
