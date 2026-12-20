# Describing houses from Street View pictures

You are helping make a low-poly game of Kungsholmen, Stockholm look like the real place. You get a list of
Street View pictures. Each picture has a strip along the bottom: coloured spans labelled `B<number>` mark which
house in the game's map each part of the picture shows (the span's x range is also in the batch file). Your job:
look at every picture yourself (use the Read tool on the image path) and describe the houses you can see, in a
fixed form, so the game can rebuild them.

## Input
The batch file holds a list of pictures:
`{"img": "sv/ann/<name>.jpg", "heading": deg, "visible": [{"building": 663, "x_from": 0, "x_to": 52, "dist_m": 9.1,
"laser_height_m": 22.4, "levels_in_data": 7}, ...]}`. Paths are relative to /home/claude/kgame.
Ignore Google's own overlays (the address box top left, the mini map bottom left, buttons on the right).

## What to write
For every labelled house that is clearly visible (at least a few floors of its facade, not just a sliver or a
wall hidden behind trees or a truck), write one record. If one labelled span clearly shows two or more different
houses (a different colour, height or style starts part way along it), write one record per house and give each
its own `x_from`/`x_to` inside the span. Skip houses you cannot judge; never guess wildly.

Record fields (use exactly these keys and only the listed values):
- `img`: the picture path as given; `building`: the B number; `x_from`, `x_to`: picture columns this record covers
- `style`: "1880-1900 ornamented" | "1900-1915 jugend" | "1920s classicism" | "1930-1950 funkis" | "1950-1975 modern" | "1975+ modern" | "industrial/brick block" | "church/public"
- `material`: "render" (plaster, any colour) | "brick" (visible brick) | "stone" | "concrete/panels" | "glass/metal"
- `wall_hex`: the main wall colour as you see it in daylight, as "#rrggbb" (judge the sunlit wall, not shadows)
- `floors`: total floors above street you can count (include the ground floor; don't count a roof storey), or null
- `ground_floor`: "shops" (shop windows) | "plain" (ordinary windows/doors) | "garage/service" | "mixed"
- `plinth`: "granite" (a grey stone base up to about 1 m) | "rusticated ground floor" (whole ground floor in stone or grooved plaster) | "none"
- `plinth_hex`: colour of that base or ground floor as "#rrggbb", or null when none
- `awnings`: null, or {"hex": "#rrggbb", "count": n} for fabric awnings over shop windows
- `balconies`: null, or {"type": "iron" (wrought-iron railings) | "concrete" (solid slabs/fronts) | "glass" | "glazed" (enclosed), "hex": "#rrggbb" (colour of the railing or front), "where": "every bay" | "some bays" | "centre column" | "corners", "floors": "all upper" | "some"}
- `bays`: number of bay windows (burspråk, a box or round projection running up several floors), 0 if none; `bay_shape`: "box" | "round" | "polygon" | null
- `roof`: "flat" | "pitched" | "mansard" | "hidden" (can't see); `dormers`: true/false; `roof_hex`: "#rrggbb" or null
- `window_frames`: "white" | "brown" | "green" | "grey" | "black" | "other"
- `arched_windows`: "none" | "ground floor" | "top floor" | "many"
- `corner_tower`: true/false (a corner turret or rounded corner rising above the cornice)
- `cornice`: true/false (a clear moulded cornice / eaves band at the top)
- `notes`: at most 12 words of anything else striking (e.g. "green copper bays", "arcade with columns", "ivy covers facade")
- `confidence`: "high" | "medium" | "low"

## Output
Write ONE JSON file with a list of all your records to the path given in your task, using the Write tool. Then
reply with one line: how many pictures you looked at and how many records you wrote. Do not write anything else,
and do not change any other file.
