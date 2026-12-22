"""Which frames to render again for a patch, split over several machines.
usage: patch_plan.py <new meta.json> <new props> <old props> "552-696,936-end" [frames per machine]
Fails when the new voice timing differs from the old one before or between the patched ranges (then do a full render)."""
import json, sys
meta, new, old = (json.load(open(p)) for p in sys.argv[1:4])
per = int(sys.argv[5]) if len(sys.argv) > 5 else 36
N = meta["frames"]
R = []
for r in sys.argv[4].split(","):
    a, b = r.strip().split("-")
    R.append([int(a), N - 1 if b == "end" else min(int(b), N - 1)])
R.sort()
patched = lambda f: any(a <= f <= b for a, b in R)
ow = {l["id"]: l for l in old["timeline"]["lines"]}
for l in new["timeline"]["lines"]:
    o = ow.get(l["id"], {})
    a, b = int(l["start"] * 30), int(l["end"] * 30)
    if all(patched(f) for f in range(a, b + 1)):
        continue
    if abs(o.get("start", -9) - l["start"]) > 0.02 or abs(o.get("end", -9) - l["end"]) > 0.02:
        sys.exit(f"timing of line {l['id']} changed outside the patched frames: do a full render")
oldN = round(old["timeline"]["seconds"] * 30)
if N != oldN and not patched(N - 1):
    sys.exit("the length changed: the last range must run to 'end'")
pieces = []
for a, b in R:
    n = max(1, -(-(b - a + 1) // per))
    step = (b - a + 1) / n
    for i in range(n):
        pieces.append([a + round(i * step), a + round((i + 1) * step) - 1])
json.dump({"ranges": R, "pieces": pieces, "frames": N}, open("out/patch.json", "w"))
print("matrix=" + json.dumps({"include": [{"part": i, "frames": f"{a}-{b}"} for i, (a, b) in enumerate(pieces)]}))
