# Building a place by hand
You write ONE file: /home/claude/kreal/site/js/places/<name>.js, exporting `build(K)`. Do not touch any other file in site/.
The game: three.js, a realistic walk-around Kungsholmen, Stockholm. Game coordinates are metres: x east, y north, h up. three.js position = (x, h, -y).
K = { THREE, scene, hAt(x,y) -> ground height, merged([[geometry, () => colour], ...]) -> one BufferGeometry with vertex colours, col(hex) -> THREE.Color,
      LOOK, TREES (js/look.js, js/trees.js, read them for helpers such as LOOK.detail(material), LOOK.ground, TREES.hedge, TREES.shrub, TREES.flower),
      solid(x0,y0,x1,y1) -> a wall the player cannot walk through (outline every building and every wall, basin, hedge or statue you add; leave door-free facades closed, stairs and paths open) }
Rules
- Correct position, footprint, orientation and height: measure from the aerial photos (/tmp/ref_*.jpg, metre grid in game coordinates, 0.32 m/pixel) and the height pictures (/tmp/ref_*_h.jpg, turbo colours of the laser scan). Exact numbers: python, `sys.path.insert(0,'/tmp'); from kmap import *`, then crop(x0,y0,x1,y1,s,'top') gives heights above sea in metres (subtract 0.7 for game height), 'dtm' the bare ground, 'ortho' the photo.
- Use what you know of the real building: proportions, number of window axes, roof shapes, materials. It must be recognisable at once to someone who lives there. Real depth in the facades: windows set back, sills, cornices, plinths, columns; no flat painted boxes. Windows: dark glass, slightly reflective (MeshStandardMaterial roughness .15, or a Lambert dark blue grey), light frames.
- Facade surface: canvas textures (brick, plaster) are fine, drawn in code, sRGB, with anisotropy 8. Merge geometry: at most ~10 meshes for the whole place, InstancedMesh for repeats, under 120 000 triangles. castShadow/receiveShadow on. Use MeshLambertMaterial or MeshStandardMaterial. No external files, no network.
- No text or logos beyond what is on the building. No people, no trees (the game has them) unless told so.
- Performance matters: share materials.
Look at it: python3 /home/claude/kreal/viewer/view.py 'm=<name>&x=..&y=..&r=160' '[[camx,camy,camh,lookx,looky,lookh,fov],...]' /tmp/<name>.jpg then read the picture. (Off the island add &far=1&gz=<ground height>.) Compare honestly with the real place from the usual photo angles, at eye level (1.7 m above ground) and from afar, and improve in several rounds. Check &solids=1 too.
The machine has 2 cores shared with others: keep each run short, never run anything in the background.
When done, reply in at most 15 lines: what you built, what differs from reality, triangle and mesh counts.
