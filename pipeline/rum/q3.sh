#!/bin/bash
cd /home/claude/rooms; while pgrep -f "rooms.py wilmer" >/dev/null;do sleep 2;done
./run.sh dev_json.py wilmer .55 > log/w_wdev.log 2>&1
for k in bakery super;do ./run.sh rooms.py $k > log/w_$k.log 2>&1;done;touch log/walk_done
