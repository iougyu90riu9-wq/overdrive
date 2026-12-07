# 1968 Oldsmobile Delta 88 — research for Overdrive

Status in the game: **implemented** as a three-variant
`OLDSMOBILE_DELTA_88_VARIANTS` family in `src/data/cars.js` under
**USA → Oldsmobile** (`OLDSMOBILE_DELTA_88_TOWN_SEDAN`,
`OLDSMOBILE_DELTA_88_HOLIDAY_SEDAN`, `OLDSMOBILE_DELTA_88_W33`), sharing the
`oldsmobile-delta-88` sprite (`1968 Oldsmobile Delta 88.png`, 640×480 RGBA
canvas; measured ink bbox **623×255 px**, x 8–630, y 113–367 →
`spriteWidthPx: 623`, `spriteScale: 0.5`). The paint tab fits **ten** of the
twenty factory colors below (five swatches per row, two rows above the trim
controls). `npm run roster colors roofs career audio customs` cover the
wiring and `node test/sim.mjs 55/56/57` (with and without `STRAIGHT=1`)
checks it drives and laps. Everything marked ~ is a game estimate.

## Identity and hardware (production 1968 car)

- **Full-size American car** from **Oldsmobile** (General Motors),
  sixth-generation Oldsmobile 88 (1965–70) on the **GM B-body**. For 1968 the
  body was carried over with a new **split grille** (delta-wing inspired) and
  concealed windshield wipers (Wikipedia "Oldsmobile 88"). The 88 family ran
  from the **Delmont 88** (350 V8 price leader) through the **Delta 88**
  (series 36400) and **Delta 88 Custom** (36600), with the C-body
  **Ninety-Eight** above; the Delta was the volume model.
- **Body styles in the Delta 88 series**: 2-door Holiday Coupe (6487), 4-door
  Holiday Sedan hardtop (6439) and 4-door Town Sedan (6469), plus Custom
  trims. The sprite is a **4-door sedan**, so the sedan bodies are the ones to
  model; the coupe would need new art.
- **Price / production** (Classic Car Database): Town Sedan **$3,334**,
  **33,689 built**; Custom Holiday Coupe **$3,638**, **9,540 built**.
- **Dimensions** (Carfolio, Classic Car Database): wheelbase **3,124 mm
  (123 in)**, length **5,532 mm (217.8 in)**, width **2,032 mm (80 in)**,
  height **1,410 mm (55.5 in)**, track **1,588 / 1,600 mm** (62.5 / 63 in).
- **Mass**: 3,979 lb / 1,805 kg (Classic Car Database Town Sedan), **1,915 kg
  / 4,222 lb** curb (automobile-catalog, 310 hp Town Sedan), up to **1,962 kg
  / 4,325 lb** reference curb; a tested car weighed 4,290 lb. Game value:
  **1,915 kg**.
- **Tires/wheels**: 8.55-14 crossply on 14-inch steel wheels (6K × 14).
- **Brakes**: 11-inch hydraulic drums front and rear (279 mm), self-adjusting.
- **Suspension**: independent ball-joint front with coil springs; rear
  coil-link solid axle. Recirculating-ball steering.
- **Fuel tank**: 94.7 L (25 US gal).

## Engine

The **Rocket 455** was new for 1968: the 425's stroke was lengthened to
4.25 in. **7,456 cc / 455 cu in**, 90° OHV V8, **bore 4.125 in (104.8 mm) ×
stroke 4.25 in (108.0 mm)**, 2 valves per cylinder, hydraulic lifters,
Rochester carburettor.

| Version | Carb | Compression | Power | Torque | Notes |
|---|---|---|---|---|---|
| Rocket 455 | 2-bbl | 9.0:1 | **310 hp @ 4,200** | **490 lb-ft (664 Nm) @ 2,400** | standard on Delta 88/Custom; regular fuel |
| Super Rocket 455 | 4-bbl | 10.25:1 | **365 hp @ 4,600** | **510 lb-ft (691 Nm) @ 3,000** | optional on all 88s; premium fuel |
| W-33 455 | 4-bbl | high | **390 hp** | ~500 lb-ft (~) | police-package RPO on all 88s; rpm not in the sources read (~) |

All are SAE gross ratings. Sources: Wikipedia "Oldsmobile 88" (1968 section),
Classic Car Database, Carfolio. A **320 hp** 2-bbl rating also appears in some
Carfolio Delta 88 records (likely a high-compression 2-bbl variant); its rpm
figures are not confirmed, so it is left out of the modelled variants.

## Transmission and gearing

- **Standard**: 3-speed manual, fully synchronized, 11-inch single dry
  clutch. Ratios **2.42 / 1.61 / 1.00**, reverse **2.33**, final drive
  **3.08** (Classic Car Database).
- **Optional**: Turbo Hydra-Matic **THM400** 3-speed automatic. Ratios
  **2.48 / 1.48 / 1.00**, reverse **2.07** (Wikipedia "Turbo-Hydramatic"),
  final drive **2.73** (Carfolio automatic). Most cars were built with it and
  it is the natural default variant.

## Performance

- **Top speed**: automobile-catalog lists **196 km/h** for the 1968 Delta 88
  Custom (the 365 hp car); Oldsmobile published no top speed. On the shared
  body drag the 310 hp car simulates to **~189 km/h** (~) and the W-33 to
  **~197 km/h** (~).
- **Acceleration**: no published figure was found. With 365 hp in ~1,940 kg,
  ~9 s to 100 km/h is a reasonable game estimate (~); the 310 hp car is
  slower (~11 s).

## Factory paint (1968 Oldsmobile exterior colors)

From the Classic Car Database list (all colors may not be available on all
models). Hex values are screen approximations, like the Cappuccino palette.
The in-game palette uses the ten colors marked with a bullet (the paint panel
fits two rows of five); the rest are kept here for future UI work.

- Provincial White · Ebony Black · Ocean Turquoise · Sapphire Blue ·
  Nocturne Blue · Willow Gold · Cinnamon Bronze · Burgundy · Scarlet ·
  Peruvian Silver

| id | Name | Hex |
|---|---|---|
| `olds-provincial-white` | Provincial White | `0xf2efe6` |
| `olds-ebony-black` | Ebony Black | `0x1a1a1a` |
| `olds-saffron` | Saffron | `0xd9a520` |
| `olds-midnight-teal` | Midnight Teal Metallic | `0x1f4e4a` |
| `olds-buckskin` | Buckskin | `0xc8b38a` |
| `olds-sapphire-blue` | Sapphire Blue Metallic | `0x2a4d8f` |
| `olds-nocturne-blue` | Nocturne Blue Metallic | `0x1f2f4a` |
| `olds-teal-frost` | Teal Frost Metallic | `0x7fb3ae` |
| `olds-willow-gold` | Willow Gold Metallic | `0xb09a5a` |
| `olds-ocean-turquoise` | Ocean Turquoise Metallic | `0x2e8b8b` |
| `olds-teal-blue` | Teal Blue Metallic | `0x2f6b7a` |
| `olds-cinnamon-bronze` | Cinnamon Bronze Metallic | `0x8a5a3a` |
| `olds-burgundy` | Burgundy Metallic | `0x5f2230` |
| `olds-silver-green` | Silver Green Metallic | `0x8fa08a` |
| `olds-scarlet` | Scarlet | `0xc0392b` |
| `olds-jade-gold` | Jade Gold Metallic | `0x9a8f4a` |
| `olds-ivory` | Ivory | `0xefe8d0` |
| `olds-juneau-gray` | Juneau Gray Metallic | `0x6f7276` |
| `olds-silver-beige` | Silver Beige Metallic | `0xb9ac96` |
| `olds-peruvian-silver` | Peruvian Silver Metallic | `0xa8adb2` |

Suggested default: `olds-ocean-turquoise` (the color of the featured
Curbside Classic car). The W-33 police-package variant can default to
`olds-ebony-black`.

## Physics mapping (proposed)

```js
// Delta 88 · 310 hp 2-bbl · THM400 automatic
physics: {
  drive: 'rwd',
  reverseRatio: 2.07,       // THM400
  finalDrive: 2.73,        // automatic axle
  gears: [2.48, 1.48, 1.0], // THM400
  rearWeight: 0.45,        // ~ 55/45 front/rear with the iron 455 up front
  wheelbase: 3.124,        // 123 in
  wheelRadius: 0.363,      // ~ 8.55-14 crossply
  halfTrack: 0.797,        // average 62.75 in track
  cgHeight: 0.55,         // ~ body on a perimeter frame
  cda: 2.42,              // ~; trims the 365 hp car to 196 km/h (sim: 189 at 310, 197 at W-33)
}
```

- `automatic: true` on the spec (the auto controller picks the three ratios),
  as on the Cappuccino 3AT.
- Manual variant: `gears: [2.42, 1.61, 1.0]`, `reverseRatio: 2.33`,
  `finalDrive: 3.08`.
- Top-level spec: `mass 1915`, `length 5.532`, `tank 94.7`,
  `wheelbase 3.124`, `size '5.53 x 2.03 x 1.41 m'`,
  `layout 'FR · front engine / rear-wheel drive'`,
  `gearbox '3-speed automatic'`, `spriteScale ~0.50` (tune against the 5.53 m
  length on the turntable).
- Heavy with a high CG: expect strong load transfer, long braking distances
  and a pushy front end; the 455 gives it a lazy, torquey character.
  `aiSkill ~0.45` (big, heavy and slow-steering).

## Proposed variants

| Variant id | Model | Engine | Trans | Top speed | Mass |
|---|---|---|---|---|---|
| `oldsmobile-delta-88-town-sedan` | Delta 88 Town Sedan | 310 hp 2-bbl | THM400 | ~189 km/h | 1,915 kg |
| `oldsmobile-delta-88-holiday-sedan` | Delta 88 Holiday Sedan | 365 hp 4-bbl | THM400 | 196 km/h | ~1,940 kg |
| `oldsmobile-delta-88-w33` | Delta 88 (W-33) | 390 hp 4-bbl | THM400 | ~197 km/h | ~1,940 kg |

All share `1968 Oldsmobile Delta 88.png`.

## Engine swaps (implemented)

The family has five swaps in `src/data/swaps.js` (`SWAP_FAMILIES` id
`oldsmobile-88`, base Town Sedan, stock row "Stock Rocket 455"). All keep the
THM400 and 2.73 axle, so only weight bias is retuned per engine. Installed
masses are game estimates; the test requires a swap to be heavier than the
base car.

| Swap id | Engine | Displacement | Power | Torque | Est. v-max |
|---|---|---|---|---|---|
| `olds-diesel-57` | Oldsmobile 5.7 diesel V8 (LF9) | 5,736 cc | 120 hp @ 3,600 | 298 Nm @ 1,900 | ~122 km/h |
| `cadillac-500` | Cadillac 500 V8 | 8,194 cc | 400 hp @ 4,400 | 746 Nm @ 3,000 | ~201 km/h |
| `buick-455-stage1` | Buick 455 Stage 1 | 7,456 cc | 360 hp @ 4,600 | 691 Nm @ 2,800 | ~196 km/h |
| `mopar-426-hemi` | Chrysler 426 Street Hemi | 6,981 cc | 425 hp @ 5,000 | 664 Nm @ 4,000 | ~204 km/h |
| `chevy-ls3` | Chevrolet LS3 6.2 | 6,162 cc | 430 hp @ 5,900 | 575 Nm @ 4,600 | ~205 km/h |

The diesel is the period oddball (the engine that damaged Oldsmobile's
reputation), the Cadillac 500 the biggest American car V8, the Stage 1 and
Hemi the period muscle, and the LS3 the modern restomod. Power and torque are
researched gross ratings; installed mass, top speed and acceleration are game
estimates (~), validated by `npm run customs`.

## Engine sound

Synthesized; nothing to asset. `cylinders: 8` in a 90° V8 fires evenly, so
`lilt: 0`; a big pushrod V8 wants low `brightness` (~0.35), medium `clatter`
(~0.5) and a low, even harmonic stack. `idleRpm ~600`, `redline ~5,000` (~;
Oldsmobile never published a redline). Geared starter with a slow, laboured
crank: `whine ~620`, `chatter ~42`, `sag ~0.12` — a 7.5-litre V8 is a lot to
turn over. The THM400's torque converter means the audio follows engine rpm,
not a clutch.

## Class and career

- Fits `vintage` (1968 is inside 1955–1985) and `any`; far too heavy for
  `small` / hot hatch, and not a truck or tractor. No new class is needed,
  though a future "American full-size" class would be a natural home.
- Proposed career prices (game economy, not real dollars): 310 hp sedan
  ~9,000; 365 hp Holiday Sedan ~12,000; W-33 ~16,000. Real 1968 prices were
  $3.3–3.7k.

## Wiring (as implemented)

1. `cars.js`: `OLDSMOBILE_DELTA_88_*` specs + `OLDSMOBILE_DELTA_88_VARIANTS`;
   append to `MODELS` before the locked-teaser spread (saved-index rule).
2. `BRANDS`: `{ id: 'oldsmobile', label: 'Oldsmobile', country: 'usa' }`;
   `ROSTER`: one entry under USA with the variants.
3. `PAINT_COLORS` + `PALETTES.oldsmobile`; default `olds-ocean-turquoise`.
4. `PreloadScene`: `this.load.image('oldsmobile-delta-88', '1968 Oldsmobile Delta 88.png')`.
5. `roofs.js`: a real roof box (the sedan roof is large) rather than a
   formality box.
6. `career.js` `CAR_PRICES` for every variant id.
7. `swaps.js`: the `oldsmobile-88` family with five engines;
   `career.js` `UPGRADE_PRICES` for every swap id.
8. Validation: `npm run roster colors roofs career audio customs`,
   `npm run sim`, and a `STRAIGHT=1` top-speed check against 196 km/h.

## Sources

- Wikipedia, "Oldsmobile 88" (1968 section) and "Turbo-Hydramatic" (THM400
  ratios).
- Carfolio.com, 1968 Delta 88 Holiday Sedan / Town Sedan records (dimensions,
  engine, axle ratios).
- Classic Car Database, 1968 Oldsmobile Delta 88 Series 36400 (price,
  production, weight, manual ratios, colors).
- automobile-catalog.com, 1968 Delta 88 range (weights, 196 km/h top speed).
- Curbside Classic, 1968 Delta 88 Holiday Sedan article (period context,
  Ocean Turquoise car).
