#!/bin/bash
cd /home/claude/rooms; nice -n 15 /home/claude/bl/bin/python "$@" 2>&1 | grep -Ev '^Fra|CUEW|Saved'
