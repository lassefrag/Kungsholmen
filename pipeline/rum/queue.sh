#!/bin/bash
cd /home/claude/rooms
while pgrep -f shops_final.py >/dev/null;do sleep 3;done
./run.sh depth.py shops $(seq -s, 0 11) cells
./run.sh assemble.py shops_room shops_depth
touch log/shops_done
A=/home/claude/rooms/cells
./run.sh fronts.py $(seq -s, 0 11) 1 64 $A
./run.sh homes.py $(seq -s, 0 23) 1 72 $A
./run.sh depth.py homes $(seq -s, 0 23) cells
./run.sh hfront.py $(seq -s, 0 23) 1 96 $A
./run.sh assemble.py
touch log/all_done
