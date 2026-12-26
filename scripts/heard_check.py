"""Compare what is HEARD in a finished video (workflow "Listen") with the words on screen: python3 scripts/heard_check.py <heard.json> <timeline.json>"""
import difflib, json, re, sys
h = json.load(open(sys.argv[1])); t = json.load(open(sys.argv[2]))
b = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
A = [(b(w["text"]), w["start"], w["text"]) for l in t["lines"] for w in l["words"]]; H = [(b(w["w"]), w["s"], w["w"]) for w in h]
d = []
for tag, i, j, k, l in difflib.SequenceMatcher(None, [a[0] for a in A], [x[0] for x in H], autojunk=False).get_opcodes():
    if tag == "equal": d += [(round(H[k + n][1] - A[i + n][1], 2), A[i + n][2], round(A[i + n][1], 2)) for n in range(j - i)]
    else: print("DIFF shown", [a[2] for a in A[i:j]], "heard", [x[2] for x in H[k:l]], "at", round(A[min(i, len(A) - 1)][1], 1))
print("heard:", " ".join(x[2] for x in H)); print(len(A), "words on screen,", len(d), "heard the same")
print("more than 0.25 s apart:", [x for x in d if abs(x[0]) > 0.25])
