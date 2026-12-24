#!/bin/bash
# the whole dummy pipeline: crash -> airbag cloth -> hair (about 1.5 min)
cd "$(dirname "$0")/.." && export PYTHONPATH=/opt/np2 && gcc -O3 -march=native -ffast-math -w -o /tmp/airbag physics/airbag.c -lm
for k in free locked yank loose radio; do python3 physics/dummy_crash.py $k public/physics/dummy-$k.json; done
python3 physics/airbag.py public/physics/dummy-locked.json public/physics/airbag.json &
python3 physics/wig.py public/physics/dummy-free.json public/physics/wig-free.json; wait
python3 physics/wig.py public/physics/dummy-locked.json public/physics/wig-locked.json &
python3 physics/wig.py public/physics/dummy-yank.json public/physics/wig-yank.json; wait
for k in loose radio; do python3 physics/wig.py public/physics/dummy-$k.json public/physics/wig-$k.json & done; wait
