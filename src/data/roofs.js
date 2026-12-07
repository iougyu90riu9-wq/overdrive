// Flat roof / load-area boxes for every drivable car, measured in the source
// sprite's 640x480 canvas. cx/cy is the centre a delivery crate anchors to;
// w/h describe the usable flat area around it. Cars sharing body art share a
// measurement, but each variant gets an entry so a swapped engine or a new
// sprite never silently inherits the wrong roof.
//
// These are hand-measured from the gridded line art (see test/roofs.mjs).
// Crates are drawn in the same 640x480 space as the tuning overlays, so no
// coordinate conversion is needed at render time.

const box = (cx, cy, w, h) => ({ cx, cy, w, h });

export const ROOFS = {
  // Fiat 126 family — white roof between the rear and front windows.
  '126-594': box(368, 238, 245, 185),
  '126p-652': box(368, 238, 245, 185),
  '126-bis': box(368, 238, 245, 185),

  // All three Cappuccino variants share the same three-panel targa canopy.
  cappuccino: box(380, 235, 160, 170),
  'cappuccino-ea21r-mt': box(380, 235, 160, 170),
  'cappuccino-ea21r-at': box(380, 235, 160, 170),

  'syrena-sport': box(370, 230, 140, 160), // tinted glass/roof panel
  'syrena-100': box(360, 240, 220, 180),

  'trabant-601': box(358, 238, 265, 175),
  'polonez-1500': box(368, 238, 225, 165),
  'polonez-1300': box(368, 238, 225, 165),
  'polonez-2000': box(368, 238, 225, 165),
  'polonez-1500x': box(368, 238, 225, 165),
  'ogar-ls': box(380, 235, 180, 145), // ~ 4-seat coupé cabin, measured from the line art
  // FSO 1300 Coupé family shares one body: a 2+2 cabin just ahead of the
  // mid-mounted engine. Box estimated from the line-art extents.
  'fso-1100-coupe': box(320, 239, 160, 150),
  'fso-1300-coupe': box(320, 239, 160, 150),
  // 1971 125p Coupé: the flat roof panel between the windscreen and the rear
  // window, measured from the line art (x 295-466, y 154-316).
  'fso-125p-coupe': box(380, 235, 170, 160),

  // All five Mk I Cooper variants share the same body art.
  'mini-cooper': box(380, 242, 310, 195),
  'mini-cooper-998': box(380, 242, 310, 195),
  'mini-cooper-s-970': box(380, 242, 310, 195),
  'mini-cooper-s-1071': box(380, 242, 310, 195),
  'mini-cooper-s-1275': box(380, 242, 310, 195),

  // Nuova 500 line art is shared by the Abarths.
  'fiat-500-nuova': box(360, 235, 270, 170),
  'fiat-500-sport': box(360, 235, 270, 170),
  'fiat-500-d': box(360, 235, 270, 170),
  'fiat-500-f': box(360, 235, 270, 170),
  'fiat-500-r': box(360, 235, 270, 170),
  'abarth-595': box(360, 235, 270, 170),
  'abarth-695-ss': box(360, 235, 270, 170),

  'ferrari-f40': box(357, 232, 135, 165), // narrow strip ahead of the engine deck
  'prius-xw10': box(362, 235, 215, 170),
  'gm-ev1': box(365, 247, 150, 165), // white panel inside the bubble canopy

  'land-cruiser-j40': box(450, 240, 330, 200), // long hardtop
  'land-cruiser-bj40': box(450, 240, 330, 200), // same short-wheelbase hardtop
  'fj40-f': box(450, 240, 330, 200),
  'fj40-1979': box(450, 240, 330, 200),
  'bj50-bandeirante': box(450, 240, 330, 200),
  c2p: box(352, 230, 455, 270), // flat load deck between the tracks
  c4p: box(215, 222, 130, 155), // tractor cab roof, ahead of the belts

  // Both Stars share the cab-and-chassis art; crates anchor to the load deck
  // behind the cab (the flatbed overlay covers exactly this area).
  'star-25': box(430, 240, 380, 210),
  'star-27': box(430, 240, 380, 210),

  // Żuk bodies: the roof rack spans the flat panel between the windscreen
  // and the rear doors. The pickup-based variants use the same footprint.
  'zuk-a05': box(370, 160, 420, 120),
  'zuk-a13': box(370, 160, 420, 120),
  'zuk-a03': box(370, 160, 420, 120),
  'zuk-a06b': box(370, 160, 420, 120),
  'zuk-a07': box(370, 160, 420, 120),
  'zuk-a13m': box(370, 160, 420, 120),

  'golf-1100': box(395, 240, 260, 180),
  'golf-1500': box(395, 240, 260, 180),
  'golf-gti-1600': box(395, 240, 260, 180),
  'golf-gti-1800': box(395, 240, 260, 180),
  // The cabriolet's roof is down: same cabin footprint, used as a rack area.
  'golf-cabrio': box(395, 235, 250, 180),

  // Type 1 Beetles share five line-art bodies across ten variants. The roof
  // is the flat panel between the curved screen and the rear window; the
  // open Karmann cars use the same cabin footprint with the hood down.
  'beetle-1100': box(370, 240, 250, 175),
  'beetle-1200': box(370, 240, 250, 175), // shares the 1300 body
  'beetle-1600': box(370, 240, 260, 180), // shares the wide 1303 body
  'beetle-1600i': box(370, 240, 260, 180), // shares the wide 1303 body
  'beetle-1300': box(370, 240, 250, 175),
  'beetle-1302': box(370, 240, 260, 180),
  'beetle-1302-s': box(370, 240, 260, 180),
  'beetle-1303': box(370, 240, 260, 180),
  'beetle-1303-cabrio': box(370, 235, 245, 170),
  'beetle-1500-cabrio': box(370, 235, 245, 170),

  // Peel P50: a single-seat microcar has no real flat load area. The tiny box
  // keeps the per-car registry complete; `fitCrate` only ever offers the
  // smallest crate, and realistically no roof cargo would fit.
  'peel-p50': box(320, 240, 60, 45),
  'peel-p50-revival': box(320, 240, 60, 45),
  'peel-p50-ev': box(320, 240, 60, 45),

  // 1968 Oldsmobile Delta 88: one 4-door sedan body, so all three variants
  // share the flat roof panel between the windshield and rear window.
  'oldsmobile-delta-88-town-sedan': box(360, 236, 170, 150),
  'oldsmobile-delta-88-holiday-sedan': box(360, 236, 170, 150),
  'oldsmobile-delta-88-w33': box(360, 236, 170, 150),
};

export const roofFor = (model) => (model ? ROOFS[model.id] ?? null : null);
export const roofCenter = (model) => {
  const r = roofFor(model);
  return r ? { x: r.cx, y: r.cy } : null;
};
