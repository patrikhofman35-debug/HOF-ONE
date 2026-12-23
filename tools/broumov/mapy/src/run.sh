set -e
cd /home/claude/rd && python3 houses.py && cp work/houses_new.json /home/claude/hof-one/tools/broumov/mapy/ && python3 fin.py && python3 hybrid.py && python3 final.py && cp work/roads_final.json /home/claude/hof-one/tools/broumov/mapy/
python3 -c "
import json
H=json.load(open('/home/claude/rd/work/hybrid.json'));json.dump(H,open('/home/claude/rd/work/hyb_rm.json','w'))"
cd /home/claude/hof-one && rm -f tools/broumov/mapy/farm_clip.json && node tools/broumov/roads_mapy.js /tmp/broumov_before.json /tmp/bro_new.json > /tmp/rm1.log 2>&1
cd /home/claude/rd && python3 tracks.py && python3 farm.py && cp work/farm_clip.json /home/claude/hof-one/tools/broumov/mapy/
cd /home/claude/hof-one && node tools/broumov/roads_mapy.js /tmp/broumov_before.json /tmp/bro_new.json 2>&1 | grep -v "^  "
