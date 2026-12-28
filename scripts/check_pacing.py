"""Pacing check before a storyboard or render (13 Dec 2026; guidebook sections 1, 7, 13-15, 18).

  python scripts/check_pacing.py drafts/<id>.json            # estimates the timeline (no voice needed)
  python scripts/check_pacing.py drafts/<id>.json --strict   # exit 1 on any FAIL (for CI or a pre-push habit)
  python scripts/check_pacing.py drafts/<id>.json --real     # real Kokoro timing (needs models/kokoro-v1.0.onnx,
                                                             # fetched from GitHub releases); the estimate runs ~35% long

Reads the job and an estimated timeline (voice/tts.py --estimate) and prints PASS / WARN / FAIL lines:
the opening (hook on frame 1, first hint, silent sting about 4 s), voice pacing (no dead air, no long
single lines), the ending (cta, no outro), sound on the cuts, and the v2 exploded-view sound.
It checks the job file only: shot changes inside the composition still need a look at the stills.
"""

import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

args = [a for a in sys.argv[1:] if not a.startswith("--")]
strict = "--strict" in sys.argv
real = "--real" in sys.argv
if not args:
    sys.exit(__doc__)
job_path = args[0]
job = json.load(open(job_path))

with tempfile.TemporaryDirectory() as d:
    tl_path = os.path.join(d, "tl.json")
    cmd = [sys.executable, os.path.join(ROOT, "voice", "tts.py"), job_path,
           os.path.join(d, "v.wav") if real else "-", tl_path] + ([] if real else ["--estimate"])
    subprocess.run(cmd, check=True, capture_output=True, cwd=ROOT)
    tl = json.load(open(tl_path))

lines = tl["lines"]
by_id = {l["id"]: l for l in lines}
voiced = [l for l in lines if not l.get("silent")]
results = []


def note(level, msg):
    results.append((level, msg))


def beat_time(h):
    if isinstance(h, (int, float)):
        return float(h)
    if "at" in h:
        return float(h["at"])
    b = by_id.get(h.get("beat"))
    return (b["start"] if b else float("nan")) + float(h.get("offset", 0))


# ---- opening
if not lines or lines[0]["id"] != "hook":
    note("FAIL", "first line must be `hook` (voice from frame 1)")
elif lines[0]["start"] > 0.3:
    note("FAIL", f"hook starts at {lines[0]['start']:.2f} s; it must start on frame 1 (no music intro)")
else:
    note("PASS", "hook voiced from frame 1")
if voiced and voiced[0]["id"] == "hook":
    hook_len = voiced[0]["end"] - voiced[0]["start"]
    words = len(voiced[0]["say"].split())
    lvl = "PASS" if hook_len <= 3.2 and words <= 9 else "WARN"
    note(lvl, f"hook line {hook_len:.1f} s, {words} words (aim: under about 3 s, 9 words (GUIDEBOOK 27), question clear by 2 s)")
if len(voiced) > 1:
    hint = voiced[1]
    note("PASS" if hint["start"] <= 4.0 else "WARN", f"first hint `{hint['id']}` starts at {hint['start']:.1f} s (aim: by about 3-4 s)")
sting = by_id.get("sting")
TEST20 = job.get("ending") == "payoff"  # owner's 17 Dec test: no stamp, no spoken cta (GUIDEBOOK section 20)
if TEST20:
    note("FAIL" if sting else "PASS", "17 Dec test: no Wait… Wut?! stamp" + (" (remove the `sting` line)" if sting else ""))
elif not sting:
    note("WARN", "no `sting` line (the silent Wait… Wut?! stamp)")
elif not sting.get("silent"):
    note("FAIL", "`sting` is voiced; new jobs use the silent stamp {\"id\": \"sting\", \"say\": \"\", \"silent\": true}")
else:
    note("PASS" if 3.0 <= sting["start"] <= 6.0 else "WARN", f"silent sting at {sting['start']:.1f} s (aim: about 4 s)")

# ---- voice pacing
gaps = [(a["id"], b["id"], b["start"] - a["end"]) for a, b in zip(voiced, voiced[1:])]
dead = [g for g in gaps if g[2] > 0.6]
if dead:
    for a, b, g in dead:
        note("WARN", f"{g:.2f} s of silence between `{a}` and `{b}` (dead air; aim under 0.6 s unless a visual beat fills it)")
else:
    note("PASS", "no voice gap over 0.6 s")
for l in voiced:
    dur = l["end"] - l["start"]
    if dur > 6.0:
        note("WARN", f"`{l['id']}` runs {dur:.1f} s in one line; split it so a new shot can land on each part")
wps = sum(len(l["say"].split()) for l in voiced) / max(0.1, sum(l["end"] - l["start"] for l in voiced))
note("PASS" if wps >= 2.8 else "WARN", f"{wps:.1f} words per second while talking (aim about 3, breakout clips run 2.9-3.3; cut filler words, never speed the voice)")

# ---- ending
if "outro" in by_id:
    note("FAIL", "`outro` line found: that turns on the retired end card + 4 s hold. End on `cta`.")
if TEST20:
    if lines and lines[-1]["id"] != "payoff" or "cta" in by_id:
        note("FAIL", "17 Dec test: end on the `payoff` line, no `cta` (the follow button shows during the payoff)")
    else:
        frac = lines[-1]["start"] / tl["seconds"]
        note("PASS" if frac >= 0.6 else "WARN", f"ends on the payoff, which starts at {frac:.0%} of the clip")
        last = lines[-1]["end"] - lines[-1]["start"]
        note("PASS" if last >= 2.2 else "WARN", f"payoff runs {last:.1f} s (the follow button needs about 2.2 s to pop and tap)")
elif lines and lines[-1]["id"] != "cta":
    note("FAIL", f"last line is `{lines[-1]['id']}`; new jobs end on `cta` (\"Now you know. Follow for one of these every day.\")")
elif lines:
    pay = voiced[-2] if len(voiced) > 1 else None
    if pay:
        g = by_id["cta"]["start"] - pay["end"]
        note("PASS" if g <= 0.15 else "WARN", f"payoff `{pay['id']}` -> cta gap {g:.2f} s (give the payoff \"gap\": 0)")
        frac = pay["start"] / tl["seconds"]
        note("PASS" if frac >= 0.6 else "WARN", f"payoff starts at {frac:.0%} of the clip (aim: roughly the last fifth to third)")
note("PASS" if tl["seconds"] <= 50 else "WARN", f"estimated length {tl['seconds']:.1f} s")

# ---- sound
hits = job.get("sfx", {}).get("hits", [])
times = sorted(beat_time(h) for h in hits)
cuts = [l for l in voiced[1:] if l["id"] != "cta"]
missing = [l["id"] for l in cuts if not any(abs(t - l["start"]) <= 0.45 for t in times)]
share = 1 - len(missing) / max(1, len(cuts))
lvl = "PASS" if share >= 0.6 else "WARN"
note(lvl, f"{share:.0%} of line changes have a sound within 0.45 s (aim 60%+; whoosh or click on each cut)"
     + (f"; none at: {', '.join(missing)}" if missing and lvl == "WARN" else ""))
if job.get("sfx", {}).get("script"):
    note("PASS", f"own sound script: {job['sfx']['script']}")
elif not hits:
    note("FAIL", "no sound effects at all")
kinds = {h.get("kind", "") for h in hits if isinstance(h, dict)}
style = job.get("style", "v1")
if style == "v2":
    note("PASS", "style v2 (thin text, minimal labels)")
    if "explode" in by_id or "assemble" in by_id:
        if not ({"explode", "whoosh"} & {k.split("*")[0] for k in kinds}):
            note("WARN", "exploded view without an `explode` whoosh hit")
        if not ({"assemble", "drop", "click-firm"} & {k.split("*")[0] for k in kinds}):
            note("WARN", "exploded view without an `assemble` snap hit")
else:
    note("WARN", "style v1 (old look). Add \"style\": \"v2\" for the new look, or keep v1 on purpose")

# ---- script craft (17 Dec, research/2026-12-17-script-study.md; hook-writer steps 1-5)
import re  # noqa: E402

story = [l for l in voiced if l["id"] != "cta"]
words_of = lambda l: re.findall(r"[A-Za-z0-9'%.,-]+", l["say"])  # noqa: E731
hook_say = voiced[0]["say"].lower() if voiced else ""
if re.search(r"\b(19|20)\d\d\b", hook_say) or re.search(r"\b(invented|patent|founded|was born)\b", hook_say):
    note("WARN", "the hook opens on history (a year, an invention or a patent); open on the strange event happening now")
elif re.search(r"\b(this|these|your)\b.*\b(just|is|are|gets|did|does)\b", hook_say):
    note("PASS", "hook is an event happening now (\"this ... just ...\" / \"your ...\")")
else:
    note("WARN", "hook doesn't read as an event happening now; try \"This [thing] just [did something odd]...\"")
turns = sum(len(re.findall(r"\b(but|so)\b", l["say"].lower())) for l in story)
talk = sum(l["end"] - l["start"] for l in story) or 1
every = talk / max(1, turns)
if job.get("structure") != "event-chain": note("PASS" if turns >= 3 and every <= 7 else "WARN",
     f"{turns} problem-fix turns (\"but\"/\"so\"), one every {every:.0f} s of talking (aim: 3+, one every 4-6 s)")
stakes = r"\b(would|could|otherwise|without|if it|if you|if they|or else|instead)\b"
early = [l for l in story if l["start"] <= 7.0]
note("PASS" if any(re.search(stakes, l["say"].lower()) for l in early) else "WARN",
     "stakes by about 7 s (a line saying what goes wrong without the trick: would / without / otherwise)")
half = tl["seconds"] * 0.5
early_names = [l["id"] for l in story[1:] if l["start"] < half and (
    re.search(r"\b(1[5-9]\d\d|20[0-2]\d)\b", l["say"]) or
    len(re.findall(r"(?<![.?!]\s)(?<!^)\b[A-Z][a-z]+\s[A-Z][a-z]+", l["say"])) > 0)]
note("PASS" if not early_names else "WARN",
     "names and years stay in the second half" + (f"; early: {', '.join(early_names)}" if early_names else ""))
nums = sum(len(re.findall(r"\d+|\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|hundred|thousand|half)\b",
                          l["say"].lower())) for l in story)
note("PASS" if nums <= 3 else "WARN", f"{nums} numbers in the story (19 Dec: 0-2 is fine; the 9.4M guardrail clip has none)")
long = [l["id"] for l in story for sent in re.split(r"[.?!]", l["say"]) if len(sent.split()) > 14]
note("PASS" if not long else "WARN",
     "sentences 14 words or fewer" + (f"; long in: {', '.join(sorted(set(long)))}" if long else ""))
lists = [l["id"] for l in story if re.search(r"inside:|\b\w+, \w+(,)? and \w+", l["say"].lower())]
note("PASS" if not lists else "WARN",
     "no part lists" + (f"; list-like: {', '.join(lists)} (bring each part in when it solves a problem)" if lists else ""))

# ---- story structure (owner, 19 Dec: GUIDEBOOK section 23, research/2026-12-18-viral-structure.md)
if job.get("structure") == "event-chain":
    ids = [l["id"] for l in voiced]
    want = ["hook", "disaster", "constraint"]
    for i, w in enumerate(want):
        ok = len(ids) > i and ids[i] == w
        note("PASS" if ok else "FAIL", f"beat {i + 1} is `{w}`" + ("" if ok else f" (found `{ids[i] if len(ids) > i else '-'}`)"))
    d = by_id.get("disaster")
    if d:
        note("PASS" if d["start"] <= 7.5 else "WARN", f"the disaster shows by {d['start']:.1f} s (aim: 3-7 s)")
        calm = r"\b(don't need|doesn't need|is fine|are fine|safe|no problem|don't worry|actually)\b"
        note("WARN" if re.search(calm, d["say"].lower()) else "PASS",
             "beat 2 builds the danger (no calming or answering words such as \"safe\", \"don't need\", \"actually\")")
    chain = [l for l in voiced if l["id"].startswith(("fix", "problem"))]
    probs = [l for l in chain if l["id"].startswith("problem")]
    note("PASS" if 2 <= len(probs) <= 4 else "WARN", f"{len(probs)} new problems in the chain (aim 2-4, each one a visible event)")
    # owner, 24 Dec: "there is a lot of so and but, use repeated words less". The chain must still turn, with varied words.
    text = " ".join(l["say"].lower() for l in lines)
    for w in ("so", "but"):
        n = len(re.findall(rf"\b{w}\b", text)); note("PASS" if n <= 1 else "WARN", f'"{w}" used {n}x (owner, 24 Dec: at most once; vary how lines join)')
    first = [re.findall(r"[a-z']+", l["say"].lower())[:1] for l in lines]; rep = sorted({f[0] for f in first if f and first.count(f) > 1})
    note("PASS" if not rep else "WARN", "every line starts with a different word" + (f"; repeated: {', '.join(rep)}" if rep else ""))
    longshots = [l["id"] for l in voiced if l["end"] - l["start"] > 4.0]
    note("PASS" if not longshots else "WARN", "every line fits one shot of 4 s or less" + (f"; split: {', '.join(longshots)}" if longshots else ""))
    note("PASS" if 25 <= tl["seconds"] <= 48 else "WARN", f"length {tl['seconds']:.1f} s (aim 25-48 s, one mechanism)")
    last = voiced[-1]["say"].strip() if voiced else ""
    note("PASS" if not last.endswith((".", "!")) or last.endswith("...") or last.endswith("…") else "WARN",
         "the last line runs into the first (ends open, e.g. '…even though', or on '…'), so the clip loops")

# ---- report
order = {"FAIL": 0, "WARN": 1, "PASS": 2}
for lvl, msg in sorted(results, key=lambda r: order[r[0]]):
    print(f"{lvl:4}  {msg}")
fails = sum(1 for r in results if r[0] == "FAIL")
warns = sum(1 for r in results if r[0] == "WARN")
print("\n(timing from the real voice)" if real else "\n(timing ESTIMATED: runs ~35% longer than the real voice; use --real when the Kokoro model is here)")
print(f"{os.path.basename(job_path)}: {fails} fail, {warns} warn, {len(results) - fails - warns} pass")
sys.exit(1 if strict and fails else 0)
