/* Painted zoo. Map units: 1536 x 864; pictures hold 4 pixels per unit. Ruler: an adult is 46 units tall.
   LAYERS: each enclosure stage is a full picture of that enclosure so far: [file, x, y, w, h].
   STEPS: [enclosure, stage] in the order they are built.
   OCC: what may draw over a moving animal, valid once the enclosure has reached "stage".
     depth  = lossless matte over "box", 2 pixels per unit. Baseline y (where the object meets the ground) = (R*256+G)/16, 0 = flat ground; B = coverage.
              A painted pixel draws over a mover when its baseline y is greater than the mover's foot y.
     layers = the same thing cut into pictures for z-index sorting: [file, x, y, w, h, baseline]. Give a mover z-index = its foot y. */
const STEPS=[["roo",1],["koala",1],["croc",1],["aviary",1],["wombat",1],["echidna",1],["roo",2],["koala",2],["croc",2],["aviary",2],["wombat",2],["echidna",2],["gate",1],["roo",3],["koala",3],["croc",3],["aviary",3],["wombat",3],["echidna",3],["roo",4],["koala",4],["croc",4],["aviary",4],["wombat",4],["echidna",4],["gate",2]];
const LAYERS={
echidna:[["echidna-1.webp",659.0,76.75,256.75,192.25],["echidna-2.webp",659.0,76.75,256.75,192.25],["echidna-3.webp",659.0,76.75,256.75,192.25],["echidna-4.webp",659.0,76.75,256.75,192.25]],
wombat:[["wombat-1.webp",894.75,11.75,435.75,227.5],["wombat-2.webp",894.75,11.75,435.75,227.5],["wombat-3.webp",894.75,11.75,435.75,227.5],["wombat-4.webp",894.75,11.75,435.75,227.5]],
roo:[["roo-1.webp",62.25,0.0,598.5,379.5],["roo-2.webp",62.25,0.0,598.5,379.5],["roo-3.webp",62.25,0.0,598.5,379.5],["roo-4.webp",62.25,0.0,598.5,379.5]],
koala:[["koala-1.webp",139.5,333.75,516.0,369.25],["koala-2.webp",139.5,332.75,516.0,370.25],["koala-3.webp",139.5,332.75,516.0,370.25],["koala-4.webp",139.5,332.75,516.0,370.25]],
aviary:[["aviary-1.webp",496.0,311.75,335.0,261.0],["aviary-2.webp",496.0,311.75,335.0,261.0],["aviary-3.webp",496.0,311.75,335.0,261.0],["aviary-4.webp",496.0,311.75,335.0,261.0]],
croc:[["croc-1.webp",764.75,269.75,716.75,437.5],["croc-2.webp",764.75,269.75,716.75,437.5],["croc-3.webp",764.75,269.75,716.75,437.5],["croc-4.webp",764.75,269.75,716.75,437.5]],
gate:[["gate-1.webp",441.75,646.75,608.5,217.25],["gate-2.webp",441.75,604.75,608.5,259.25]]
};
const OCC={
echidna:{"stage":4,"depth":"depth-echidna.png","box":[645.0,75.0,290.0,217.5]},
wombat:{"stage":4,"depth":"depth-wombat.png","box":[880.0,10.0,460.0,258.75]},
roo:{"stage":4,"depth":"depth-roo.png","box":[60.0,0.0,680.0,382.5]},
koala:{"stage":4,"depth":"depth-koala.png","box":[90.0,330.0,680.0,382.5]},
aviary:{"stage":4,"depth":"depth-aviary.png","box":[490.0,310.0,360.0,270.0]},
croc:{"stage":4,"depth":"depth-croc.png","box":[745.0,268.0,784.0,441.0]},
};
