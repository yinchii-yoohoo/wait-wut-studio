"""Print how the voice will read every line of a job (text and phonemes; nobody can hear the audio in the workspace).
usage: python3 scripts/say_check.py jobs/<id>.json   (needs: pip install espeakng-loader phonemizer-fork)"""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "voice"))
import espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path())
EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer import phonemize
import tts
for l in json.load(open(sys.argv[1]))["lines"]:
    if l.get("silent"):
        continue
    s = tts.spoken(l)
    print(("* " if s != l["say"] else "  ") + s + "\n      " + phonemize(s, "en-us", preserve_punctuation=True, with_stress=True).strip())
