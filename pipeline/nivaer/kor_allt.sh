cd /home/claude/kreal/nivaer; set -e
python3 strand.py; for f in prep_kerb prep_gmask prep_fine prep_rails husen; do echo == $f; python3 $f.py 2>&1 | tail -2; done
python3 -c "
import json,fasader
f='../site/kungsholmen.json';D=json.load(open(f));print(fasader.apply(D));json.dump(D,open(f,'w'),ensure_ascii=False,separators=(',',':'))"
python3 parkering.py; python3 filer.py | tail -1; flock /tmp/gl.lock python3 dump_cars.py 2>&1 | tail -1; python3 filer.py | tail -3
