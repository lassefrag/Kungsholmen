#!/bin/bash
cd /home/claude/rooms; while [ ! -f log/walk_done2 ];do sleep 2;done
./run.sh rooms.py super > log/w_super2.log 2>&1; touch log/walk_done3
