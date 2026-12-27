#!/bin/bash
cd /home/claude/rooms; while [ ! -f log/walk_done ];do sleep 2;done
mkdir -p walk_tmp; cp walk/wilmer.j* walk_tmp/; ./run.sh rooms.py wilmer > log/w_wilmer2.log 2>&1; touch log/walk_done2
