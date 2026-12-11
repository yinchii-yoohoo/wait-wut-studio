"""Scale an --estimate timeline to the real Kokoro pace for storyboard stills.
Usage: python scripts/scale_timeline.py in.json out.json [factor]  (default 0.7: real/estimate seen on CI, Dec 2026)"""
import json, sys
src, dst = sys.argv[1], sys.argv[2]
f = float(sys.argv[3]) if len(sys.argv) > 3 else 0.7
t = json.load(open(src))
S = lambda x: round(0.2 + (x - 0.2) * f, 3)
for l in t["lines"]:
    l["start"], l["end"] = S(l["start"]), S(l["end"])
    if l.get("silent"):
        l["end"] = round(l["start"] + 0.5, 3)
    for w in l.get("words", []):
        w["start"] = S(w["start"])
        if "end" in w:
            w["end"] = S(w["end"])
last = t["lines"][-1]
t["seconds"] = round(last["end"] + (t["seconds"] - (last["end"] / f if f else 0)) if False else last["end"] + 0.3, 2)
json.dump(t, open(dst, "w"), indent=1)
for l in t["lines"]:
    print(f'{l["start"]:6.2f}-{l["end"]:6.2f}  {l["id"]}')
print("total", t["seconds"])
