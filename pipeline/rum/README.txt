PRE-RENDERED WINDOW INTERIORS (Blender Cycles, all models procedural; people: Microsoft Rocketbox, MIT, see PEOPLE_LICENSE.txt)
All atlases are row-major, cell 0 top left.

shops_room.jpg   3072x2688, 2 cols x 6 rows, cell 1536x448, sRGB. Room 10.5 (x) x 3.06 (y) x 6.0 (z) m.
                 Perspective, camera centred, 6.0 m in front of the opening; opening = cell. screen = offset*6/(6+z)
shops_depth.png  1536x1344, same layout, cell 768x224, 8-bit grey, LINEAR data (no sRGB decode). value/255 = z/6.0 (planar, 0 opening, 255 back wall)
shops_front.webp 3072x2688, same layout, straight alpha, orthographic 10.5 x 3.06 m. Objects stand 0.3-1.2 m behind the glass
  0 cafe  1 restaurant  2 clothes women  3 clothes men/outdoor  4 bookshop  5 grocery  6 hairdresser  7 pharmacy/optician
  8 flower shop  9 furniture/antiques  10 estate agent  11 bike shop

homes_day.jpg / homes_eve.jpg  2304x1280, 6 cols x 4 rows, cell 384x320, sRGB. Room 3.3 x 2.75 x 4.2 m.
                 Camera centred 4.0 m in front of the opening. screen = offset*4/(4+z). Day = lamps off, eve = lamps only.
homes_depth.png  1152x640, cell 192x160, linear, value/255 = z/4.2 (valid for both day and eve)
  0 living, grey sofa          1 living, sage               2 living, dark blue, TV glow   3 living, tiled stove
  4 kitchen white              5 kitchen green, old         6 kitchen island, terracotta   7 bedroom, botanical wallpaper
  8 bedroom dusty blue         9 bedroom terracotta         10 library/study               11 study ochre
  12 dining, paper lantern     13 dining dark green         14 child's room                15 hallway
  16 music room, piano         17 almost empty              18 moving boxes                19 living, gallery wall, TV glow
  20 office desks              21 office w person           22 meeting room                23 office w sofa

homes_front.webp 2304x1536, 6 cols x 4 rows, cell 384x384, straight alpha, orthographic, cell = glass opening, bottom = sill
  0 empty  1 white linen  2 beige tied  3 botanical + valance  4 full net curtain  5 grey + fern  6 mustard  7 dusty blue tied
  8 white roller 40%  9 grey roller 70%  10 venetian full  11 venetian 50%  12 pleated bottom-up  13 three potted plants
  14 herbs  15 big plant + table lamp  16 two window lamps  17 orchid + vases  18 books, vase, candlesticks  19 cafe half curtain
  20 paper stars + teddy  21 cat  22 heavy curtains with gap  23 macrame plant + magazines

Alpha files: rgb under fully transparent pixels is filled with the nearest object colour, so mipmaps give no dark fringe. NOT premultiplied.
Clear glass is left out of the depth maps (depth is that of what stands behind it). Depth beyond the back wall (open doorways) is clamped to 255.

Rebuild: /home/claude/rooms: lib.py props.py art.py + shops_final.py fronts.py homes.py hfront.py depth.py, then assemble.py
  ./run.sh <script> <ids,..> <scale> <spp> /home/claude/rooms/cells   (cells that exist are skipped; delete a cell to redo it)
