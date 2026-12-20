# usage: st.sh Comp outdir frame...
comp=$1; dir=$2; shift 2; mkdir -p $dir
for f in "$@"; do npx remotion still $comp $dir/$f.png --frame=$f --browser-executable=$(which google-chrome) --gl=swangle --is-production=false --timeout=180000 --log=error 2>&1 | tail -2; done
python3 - "$dir" "$@" <<'PY'
import sys
from PIL import Image
d=sys.argv[1]; fs=sys.argv[2:]
c=Image.new('RGB',(432*len(fs),768))
for i,f in enumerate(fs): c.paste(Image.open(f'{d}/{f}.png').resize((432,768)),(432*i,0))
c.save(f'{d}/sheet.png')
PY
