#!/bin/bash
cd /home/claude/rooms; while [ ! -f log/all_done ];do sleep 3;done
rm -f cells/shop_front_0{0,1,5,8}.png cells/shop_front_11.png
./run.sh fronts.py 0,1,5,8,11 1 64 /home/claude/rooms/cells;./run.sh assemble.py shops_front;touch log/all2
