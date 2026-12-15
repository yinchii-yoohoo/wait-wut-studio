"""Preview timeline with real-voice pacing (calibrated on the camera clip; tts.py --estimate runs ~20% slow).
Each line: 0.27 s per word + 0.3 s + 0.5 s per number; gap 0.3 s unless the line sets "gap"; a silent sting
takes no time (the next line starts 0.3 s after it). Usage: python scripts/realistic_timeline.py drafts/<id>.json out.json [id=seconds ...]"""
import json, re, sys
d = json.load(open(sys.argv[1]))
fixed = dict((k, float(v)) for k, v in (a.split("=") for a in sys.argv[3:]))
t, out, prev_end = 0.2, [], 0.2
for l in d["lines"]:
    words = l["say"].split()
    if l.get("silent"):
        t = prev_end  # the stamp lands straight after the line before it
        out.append({"id": l["id"], "say": "", "start": t, "end": t + 0.5, "pos": "top", "captions": False, "emph": [], "silent": True, "words": []})
        t += 0.3
        continue
    dur = fixed.get(l["id"], 0.27 * len(words) + 0.3 + 0.5 * sum(bool(re.search(r"\d", w)) for w in words))
    chars = [max(1, len(re.sub(r"[^A-Za-z0-9]", "", w))) for w in words]
    ws, c = [], t
    for w, n in zip(words, chars):
        e = c + dur * n / sum(chars)
        ws.append({"text": w, "start": c, "end": e})
        c = e
    out.append({"id": l["id"], "say": l["say"], "start": t, "end": t + dur, "pos": l.get("pos", "top"),
                "captions": l.get("captions", True), "emph": l.get("emph", []), "words": ws})
    prev_end = t + dur
    t += dur + l.get("gap", 0.3)
json.dump({"seconds": round(out[-1]["end"] + 0.3, 2), "lines": out}, open(sys.argv[2], "w"))
for l in out: print(f'{l["id"]:9s} {l["start"]:6.2f} {l["end"]:6.2f}')
print("total", round(out[-1]["end"] + 0.3, 2))
