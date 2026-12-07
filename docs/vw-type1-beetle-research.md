# VW Type 1 Beetle / Käfer — research for Overdrive

Status: **implemented** as a nine-variant `BEETLE_VARIANTS` family under
Germany → VW in `src/data/cars.js`, using the five 640×480 line-art PNGs in the
project root — `VW Type 1 Beetle.png`, `VW Type 1 Beetle 1300.png`,
`VW Type 1 Beetle 1303.png`, `VW Type 1 Beetle 1303 Cabriolet.png` and
`VW Type 1 Beetle 1500 Cabriolet.png`, all nose-facing-left like the other
drivable sprites. Five bodies carry ten variants: the plain shell serves the
1100, the 1300 sprite serves the 1200 and 1300, the wide Super Beetle shell
serves the 1302, 1302 S, 1303 S, 1600 and 1600i, and the two Karmann Cabriolets
keep their own art. The notes below are the research that produced the specs; the
game's `cda` values were then trimmed so simulated top speeds match the
published figures, as with the other roster families.

## Identity and hardware

- Volkswagen **Type 1**, factory code **Type 11**; produced 1938–2003 across
  21,529,464 cars — the longest-running single generation and the best-selling
  car platform in history. Conceived by Ferdinand Porsche's team (with earlier
  input from Béla Barényi, Paul Jaray and Hans Ledwinka), the KdF-Wagen went
  into series production at Wolfsburg after the war. The name "Beetle" only
  became official in 1968; before that Europeans bought it by engine size
  (1100 / 1200 / 1300 / 1500 / 1600).
- **Rear engine, rear-wheel drive**, air-cooled 180° flat-four (boxer), gearbox
  ahead of the engine in the rear. This is the car the game's README already
  alludes to with its "rear-engined lift-off oversteer": the mass is behind the
  rear axle, so in `CarPhysics` terms it is the opposite of the nose-heavy
  FWD Golfs — start around `rearWeight: 0.60`, not 0.40. Expect strong lift-off
  rotation, but the swing-axle cars are also prone to rear camber change and
  jacking under power; the 1302/1303's IRS is the calmer end of the family.
- Platform chassis with a central tunnel; body bolted on with eighteen bolts.
  Fully independent suspension: double trailing-arm torsion bar front axle,
  **swing axle rear** until 1967, **IRS trailing arms with coil springs from
  1968**. The 1302 (August 1970) brought MacPherson struts and wishbones at
  the front plus a flat-horizontal spare wheel and a much larger front boot;
  the 1303 (August 1972) added a curved panoramic windscreen, "elephant foot"
  rear lamps and a padded dashboard. Rack-and-pinion steering arrived on the
  1303 in 1974–75 — the last Beetles shared their steering with the Golf I
  that replaced them.
- Brakes: four drums through the 1960s; front discs on later cars (standard
  from 1998 on the last Mexican/European 1600i). Wheel sizes 15 in with
  165/80R15 (or 185/70R14); the 1303 S "Yellow-Black Racer" GSR used
  175/70SR15 on 5½Jx15. Cd is **0.48** — the tall, rounded body is a genuine
  aerodynamic liability, so `cda` will be near the top of the roster.
- Engine families: Typ 122 (1,192 cc), the 1,285 cc unit with the Type 3
  crank, 1,493 cc and Typ 126 (1,584 cc). All are single- or twin-port
  carburetted pushrod flat-fours — 64 mm stroke for the 1.2, 69 mm for the
  later engines. Only the late 1600i (1993+) used Bosch Digifant injection,
  which is outside the five sprite bodies here.
- Transmissions: 4-speed manual transaxle (fully synchronised from 1961;
  1st unsynchronised before that), 4-speed *Saxomat* semi-auto from the early
  1960s and the 3-speed *Autostick* semi-auto from 1968 — the latter is a
  standard 4-speed with first removed, giving Low / D1 / D2 plus reverse.
- In `CarPhysics` terms: `drive: 'rwd'` (the default), `rearWeight: 0.58–0.62`,
  `wheelbase: 2.40` (2.42 for the 1302/1303 shell), `wheelRadius` 0.30–0.32 m,
  `halfTrack` ~0.65 (0.68–0.70 for the wider 1302/1303), and a `cda` around
  0.9–1.1 trimmed to the published top speeds as for every other car.

## Dimensions (Wikipedia / VW Newsroom / automobile-spec)

| Measure | Standard shell | 1302 / 1303 ("Super Beetle") |
|---|---|---|
| Wheelbase | 2,400 mm | 2,420 mm |
| Length | 4,079 mm | 4,140 mm |
| Width | 1,539 mm | 1,585 mm |
| Height | 1,500 mm | ~1,500 mm |
| Track front / rear | ~1,300 / 1,300 mm | 1,379 / 1,352 mm (later 1,394 front) |
| Ground clearance | ~150 mm | ~160 mm |
| Curb weight | 730–840 kg | 850–950 kg (Cabriolets ~920–970 kg) |
| Fuel tank | ~40 L (later ~50 L) | ~40–50 L |

## Engine variants worth modelling (ten variants on five sprites)

Figures are DIN PS where period sources give them; torque figures marked `~`
are estimates from period road tests. All the carburetted models are
even-firing four-stroke flat-fours (two pulses per revolution, firing order
1-4-3-2); the 1993 1600i is the one injected exception.

| Sprite | Model / years | Engine | Power | Torque | Top speed | 0–100 | Mass |
|---|---|---|---|---|---|---|---|
| `VW Type 1 Beetle.png` | **1100** 1945–1953 | 1,131 cc (77×64) | 25 PS (18 kW) @ 3,000 | ~71 N·m @ 2,000 | 100 km/h | ~45 s | ~730 kg |
| `VW Type 1 Beetle 1300.png` | **1200** 1954–1973 (1200L to 1985) | 1,192 cc (77×64), single-port | 34 PS (25 kW) @ 3,600 | ~82 N·m @ 2,000 | 115 km/h | ~35 s | ~750 kg |
| `VW Type 1 Beetle 1300.png` | **1300** 1965–1967 / 1967–1973 | 1,285 cc (77×69), Type 3 crank; twin-port from 1971 | 44 PS (32 kW) @ 4,000 | ~94 N·m @ 2,800 | 125 km/h | ~22–26 s | ~780 kg |
| `VW Type 1 Beetle 1303.png` | **1302** 1970–1972 | 1,285 cc, single-port | 44 PS (32 kW) @ 4,000 | ~94 N·m @ 2,800 | 125 km/h | ~25 s | ~850 kg |
| `VW Type 1 Beetle 1303.png` | **1302 S** 1970–1972 | 1,584 cc, twin-port | 50 PS (37 kW) @ 4,000 | 106 N·m @ 2,800 | 135 km/h | ~17 s | ~900 kg |
| `VW Type 1 Beetle 1303.png` | **1303 S** 1972–1975 | 1,584 cc (85.5×69), twin-port | 50 PS (37 kW) @ 4,000 | 106 N·m @ 2,800 | 135 km/h | ~17 s | ~890 kg |
| `VW Type 1 Beetle 1303.png` | **1600** 1975–1992 | 1,584 cc, single-port | 50 PS (37 kW) @ 4,000 | 106 N·m @ 2,800 | 135 km/h | ~17 s | ~900 kg |
| `VW Type 1 Beetle 1303.png` | **1600i** 1993–2003 | 1,584 cc, Bosch Digifant + catalyst | 50 PS (37 kW) @ 4,000 | 98 N·m @ 2,200 | 132 km/h | ~18 s | ~930 kg |
| `VW Type 1 Beetle 1303 Cabriolet.png` | **1303 Cabriolet** 1972–1980 (Karmann) | 1,584 cc, twin-port | 50 PS (37 kW) @ 4,000 | 106 N·m @ 2,800 | ~130 km/h | ~18–20 s | ~940 kg |
| `VW Type 1 Beetle 1500 Cabriolet.png` | **1500 Cabriolet** 1966–1970 (Karmann) | 1,493 cc (83×69) | 44 PS DIN (32 kW) @ 4,200 (= 53 bhp SAE) | ~100–106 N·m @ 2,600 | 126–128 km/h | ~23 s | ~820–840 kg |

Notes on the choices:

- The 1100 is the original post-war people's car: 25 PS, swing axle, four
  drums and the early 4.375 axle. It is the only variant on the plain sprite;
  the 1200 shares the 1300 body and both 1600s share the wide 1303 shell.
- The 1200 is the archetypal "people's car": 34 PS, 82 N·m, drum brakes,
  swing axle and a 4.375 final drive. VW's own success-story paper quotes
  0–100 km/h in ~35 s, so it is one of the slowest roofed cars in the roster.
- The 1300's extra stroke came from the Type 3 crankshaft; the early 1965–67
  cars made 40 PS, the 1967-on cars 44 PS. It replaced the short-lived 1500
  saloon in 1971 and is the natural "everyday Beetle" sprite.
- The 1303 is best represented as the **1303 S** (1.6 / 50 PS): VW also sold a
  1303 A with the 1200 engine and a 44 PS 1.3, so the same shell covers three
  power levels if the family ever expands. The 1973 GSR *Gelb-Schwarzer Renner*
  (3,500 built, Saturn Yellow with matt black bonnet and lid) is a ready-made
  special-edition paint/trim idea; its standard engine was unchanged.
- The 1303 Cabriolet is the long-running Karmann open car (built to 1980) with
  a reinforced 1303 shell and a higher drag area than the saloon.
- The 1500 Cabriolet is Karmann's 1966–70 open car: 44 PS DIN, ~126 km/h and
  a 4.125 final drive. It is the only sprite here with the pre-1968 1.5 litre.

## Gearboxes (air-cooled Type 1 transaxle)

Four-speed ratios are gearbox-internal; multiply by the final drive. Documented
sets from the Cool Air VW gearbox-code guide, CoolAirVV / dubberware calculator
and TheSamba ratio threads:

| Gear set | 1st | 2nd | 3rd | 4th | Reverse | Used by |
|---|---|---|---|---|---|---|
| Early low-geared (to ~1960) | 3.60 | 1.88 | 1.22 | 0.89 | ~4.63 | early 1200, 4.375 axle |
| Standard (1966-on) | **3.80** | **2.06** | **1.32** | **0.89** | 3.88 | 1200 / 1300 / 1500 / 1600, most years |
| "Freeway Flyer" 4th (aftermarket/late) | 3.80 | 2.06 | 1.32 | 0.82 | 3.88 | tall cruising option |
| 3-speed semi-auto | — | 2.06 | 1.32 | 0.89 | 3.88 | 1st removed: Low / D1 / D2 |

Final drives by gearbox code:

| Codes | Final drive | Application |
|---|---|---|
| AA, AB, AD, AE, AM, AP | 4.375 (8×35) | 1200 / 1300, swing axle or IRS, some LSD |
| AC, AF, AH, AQ, BE, BF, BL | 4.125 (8×33) | 1500 / 1600, IRS and semi-auto |
| AS, AT, AU | 3.875 (8×31) | 1600 from 03/1972 — **1303 S and Cabriolet** |
| BA, BC, BJ, BK | 4.375 | 1300 / 1500 semi-auto, 1968-on |

For the game, model the standard four-speed as
`gears: [3.80, 2.06, 1.32, 0.89]` with `reverseRatio: 3.88`, and use the
4.375 / 4.125 / 3.875 final drives above per variant. Reverse in the game is
"brake at standstill" rather than a separate gate, so the semi-automatic's
Low/D1/D2 pattern is not needed unless a self-shifting variant is added.

## Paint (period VW codes)

Hex values are screen approximations for `PAINT_COLORS`, as in the Golf Mk I
research. Source: the great big Beetle paint-colour table (cricketseed.com,
compiled from paintref.com), plus period VW colour lists.

| Code | Name | Suggested hex | Note |
|---|---|---|---|
| L282 | Lotus White | `0xf3eacd` | 1967–68 creamy white |
| L90D | Pastel White | `0xf4f1d6` | warm off-white, 1971-on |
| L90E | Alpine White | `0xe8e6e0` | later cars; already used by the Golf palette |
| L041 / L41 | Schwarz / Black | `0x242424` | from 1980 (L41 earlier) |
| L54 | Poppy Red | `0xbf2d27` | 1950s icon |
| L456 | Ruby Red | `0x862c29` | 1967-on |
| L11E / LA1D | Lemon Yellow | `0xceb73e` | 1971 / 1979 |
| L13M | Saturn Yellow | `0xfec810` | 1972 GSR "Yellow-Black Racer" |
| L52B | Biscay Blue | `0x0c2a64` | 1973 |
| L31 | Dove Blue | `0x45586c` | early 1950s |
| L412 | Diamond Green | `0x95a58b` | 1956–57 |

A `beetle` palette could reuse the existing VW white/black/blue ids where the
codes coincide; the 1200 would default to Pastel or Lotus White, the 1300 to
Lotus White or Poppy Red, the 1303 S to Saturn Yellow or Biscay Blue and the
two Cabriolets to a softer white/blue.

## Sound notes

- All five are air-cooled pushrod flat-fours: **even firing, two pulses per
  revolution**, firing order 1-4-3-2. They are smoother than the Fiat 126's
  180° twin (the README's "smoother boxers"), but a single-carburettor Beetle
  still has a gentle lilt — use `lilt: 0.08–0.12`, `brightness: 0.4–0.55`,
  `clatter: 0.4–0.5`, increasing brightness for the twin-port 1.6.
- The cooling fan is belt-driven straight off the crank and its whine rises
  with rpm; `EngineSound` has no dedicated fan layer, so approximate it with a
  touch more high-frequency brightness on the boxer profile rather than a new
  synthesis path. (A future "air-cooled fan bed" would also suit the Fiat 126
  and Cappuccino's known profiles.)
- Starter: direct-drive Bendix pinion with the characteristic whirr and a firm
  `chunk` as it meshes and releases. Use a geared-less profile with
  `starter: { drive: 'direct', whine: 430–490, chatter: 38–40, sag: 0.08–0.12 }`.
- Every variant here is carburetted, so all need the choke / cold-start /
  flooding model already used for the Fiats, Syrenas and Trabant; the injected
  1600i is the only Beetle that would skip it, and it has no sprite here.

## Game-ready draft entries (`src/data/cars.js`)

Sketch following the `GOLF_VARIANTS` / `POLONEZ_VARIANTS` shape. Values marked
`~` are estimates; the `cda` figures are starting points to be trimmed until
simulated top speeds match the published ones, exactly as for the Golf family.

```js
export const BEETLE_VARIANTS = [
  {
    id: 'beetle-1200', label: '1200', paint: 'beetle',
    name: 'VW Beetle 1200', years: '1954–1973',
    cc: 1192, engine: '1,192 cc air-cooled flat-four (Typ 122)',
    hp: 34, kw: 25, hpRpm: 3600, torque: 82, torqueRpm: 2000,
    mass: 750, topSpeed: 115, zeroTo100: 35, aiSkill: 0.50,
    idleRpm: 850, redline: 4200, cylinders: 4,
    sound: { lilt: 0.12, brightness: 0.40, clatter: 0.48,
      starter: { drive: 'direct', whine: 430, chatter: 38, sag: 0.12 } },
    gearbox: '4-speed manual', layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m', wheelbase: 2.40, tank: 40, length: 4.079,
    sprite: 'beetle-1200', defaultColor: 'kafer-pastelweiss',
    spriteWidthPx: 615, spriteScale: 0.53, // ~ line-art extents
    specBarMax: { power: 60, torque: 110, vmax: 140 },
    note: 'The people’s car: 34 PS, swing axle, four drums and a 4.375 axle.',
    physics: { finalDrive: 4.375, gears: [3.60, 1.88, 1.22, 0.89],
      rearWeight: 0.60, wheelbase: 2.40, wheelRadius: 0.305,
      halfTrack: 0.65, cda: 0.95 },
  },
  {
    id: 'beetle-1300', label: '1300', paint: 'beetle',
    name: 'VW Beetle 1300', years: '1965–1973',
    cc: 1285, engine: '1,285 cc air-cooled flat-four (77 × 69 mm)',
    hp: 44, kw: 32, hpRpm: 4000, torque: 94, torqueRpm: 2800, // ~ torque
    mass: 780, topSpeed: 125, zeroTo100: 24, aiSkill: 0.56,
    idleRpm: 900, redline: 4400, cylinders: 4,
    sound: { lilt: 0.10, brightness: 0.45, clatter: 0.46,
      starter: { drive: 'direct', whine: 450, chatter: 38, sag: 0.11 } },
    gearbox: '4-speed manual', layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m', wheelbase: 2.40, tank: 40, length: 4.079,
    sprite: 'beetle-1300', defaultColor: 'kafer-lotusweiss',
    spriteWidthPx: 615, spriteScale: 0.53,
    specBarMax: { power: 70, torque: 120, vmax: 150 },
    note: 'Type 3 crankshaft gives 69 mm of stroke: 44 PS from 1.3 litres.',
    physics: { finalDrive: 4.375, gears: [3.80, 2.06, 1.32, 0.89],
      rearWeight: 0.60, wheelbase: 2.40, wheelRadius: 0.31,
      halfTrack: 0.65, cda: 0.93 },
  },
  {
    id: 'beetle-1303', label: '1303 S', paint: 'beetle',
    name: 'VW Beetle 1303 S', years: '1972–1975',
    cc: 1584, engine: '1,584 cc air-cooled twin-port flat-four (Typ 126)',
    hp: 50, kw: 37, hpRpm: 4000, torque: 106, torqueRpm: 2800,
    mass: 890, topSpeed: 135, zeroTo100: 17, aiSkill: 0.62,
    idleRpm: 900, redline: 4500, cylinders: 4,
    sound: { lilt: 0.08, brightness: 0.52, clatter: 0.42,
      starter: { drive: 'direct', whine: 470, chatter: 40, sag: 0.09 } },
    gearbox: '4-speed manual', layout: 'RR · rear engine / RWD',
    size: '4.140 x 1.585 x 1.500 m', wheelbase: 2.42, tank: 40, length: 4.140,
    sprite: 'beetle-1303', defaultColor: 'kafer-saturngelb',
    spriteWidthPx: 615, spriteScale: 0.53,
    specBarMax: { power: 80, torque: 140, vmax: 170 },
    note: 'The last Super Beetle: curved glass, IRS, elephant-foot lamps and a 3.875 axle.',
    physics: { finalDrive: 3.875, gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88, rearWeight: 0.58, wheelbase: 2.42,
      wheelRadius: 0.31, halfTrack: 0.68, cda: 0.98 },
  },
  {
    id: 'beetle-1303-cabrio', label: '1303 Cab.', paint: 'beetle',
    name: 'VW Beetle 1303 Cabriolet', years: '1972–1980',
    cc: 1584, engine: '1,584 cc air-cooled twin-port flat-four (Typ 126)',
    hp: 50, kw: 37, hpRpm: 4000, torque: 106, torqueRpm: 2800,
    mass: 940, topSpeed: 130, zeroTo100: 19, aiSkill: 0.60,
    idleRpm: 900, redline: 4500, cylinders: 4,
    sound: { lilt: 0.08, brightness: 0.5, clatter: 0.42,
      starter: { drive: 'direct', whine: 470, chatter: 40, sag: 0.09 } },
    gearbox: '4-speed manual', layout: 'RR · rear engine / RWD',
    size: '4.140 x 1.585 x 1.500 m', wheelbase: 2.42, tank: 40, length: 4.140,
    sprite: 'beetle-1303-cabrio', defaultColor: 'kafer-pastelweiss',
    spriteWidthPx: 615, spriteScale: 0.53,
    specBarMax: { power: 80, torque: 140, vmax: 170 },
    note: 'Karmann’s reinforced open 1303, built until 1980 after the saloon ended.',
    physics: { finalDrive: 3.875, gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88, rearWeight: 0.58, wheelbase: 2.42,
      wheelRadius: 0.31, halfTrack: 0.68, cda: 1.08 },
  },
  {
    id: 'beetle-1500-cabrio', label: '1500 Cab.', paint: 'beetle',
    name: 'VW Beetle 1500 Cabriolet', years: '1966–1970',
    cc: 1493, engine: '1,493 cc air-cooled flat-four (83 × 69 mm)',
    hp: 44, kw: 32, hpRpm: 4200, torque: 103, torqueRpm: 2600, // ~
    mass: 830, topSpeed: 126, zeroTo100: 23, aiSkill: 0.54,
    idleRpm: 900, redline: 4400, cylinders: 4,
    sound: { lilt: 0.10, brightness: 0.46, clatter: 0.45,
      starter: { drive: 'direct', whine: 460, chatter: 38, sag: 0.10 } },
    gearbox: '4-speed manual', layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m', wheelbase: 2.40, tank: 40, length: 4.079,
    sprite: 'beetle-1500-cabrio', defaultColor: 'kafer-doveblue',
    spriteWidthPx: 615, spriteScale: 0.53,
    specBarMax: { power: 70, torque: 130, vmax: 160 },
    note: 'Karmann’s swinging-axle open car: 44 PS DIN, 53 bhp SAE, 4.125 axle.',
    physics: { finalDrive: 4.125, gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88, rearWeight: 0.60, wheelbase: 2.40,
      wheelRadius: 0.305, halfTrack: 0.65, cda: 1.06 },
  },
];
```

The shipped family expanded this draft from five stock variants to ten: the
1100, 1302 / 1302 S and 1600 / 1600i rows reuse the existing bodies, and the
1600i's `fuelInjected: true` makes it the only Beetle that skips the choke.
The plain beetle sprite carries the 1100 alone, the 1300 sprite carries the
1200 and 1300, and the wide 1303 sprite carries the 1302, 1302 S, 1303 S,
1600 and 1600i. Headless ring laps are 44.15 / 41.07 / 40.24 / 38.26 /
37.89 / 38.89 / 41.61 / 38.72 / 38.45 / 47.63 s in family order, all with 0%
off-track and 0 grinds; trimmed straight line speeds are 115.5 / 125.8 /
125.2 / 134.5 / 134.8 / 129.7 / 126.1 / 134.6 / 131.6 / 100.0 km/h against
the published figures.

The `VW Type 4` swap already in the Fiat 126 family is a natural converse
idea: a Beetle family could offer period air-cooled swaps (Type 4 1.7/2.0,
Porsche 356/912 four, or a Kleemann-style big-bore kit), but that is a separate
decision from the stock family above.

## Implementation record

1. `src/scenes/PreloadScene.js` loads the five PNGs as `beetle`,
   `beetle-1300`, `beetle-1303`, `beetle-1303-cabrio` and
   `beetle-1500-cabrio`.
2. `src/data/cars.js` defines `BEETLE_VARIANTS`, adds the `beetle` palette and
   `kafer-*` paint ids, puts the family in `ROSTER` under Germany → VW, and
   appends the ten models to `MODELS` **before** the locked teaser so saved
   build indices stay valid. No new country or brand was needed.
3. `src/data/roofs.js` and `src/data/career.js` add roof boxes, dealership
   prices, a Beetle class and a Beetle Cup event.
4. `src/data/swaps.js` adds a seventh swap family (`vw-beetle`) with seven
   engines and its own stock row; the ids carry a `-beetle` suffix so a Beetle
   swap cannot land in another family. `src/data/career.js` prices all seven.
5. `README.md` records the roster, gearing, swap table, validation indices,
   lap/top-speed results, data sources and sprites.
6. `test/beetle.mjs` validates the family (sprite sharing, gearsets, RR layout,
   paint, prices and a short drive); `npm run beetle` runs it. The general
   `roster`, `colors`, `audio`, `roofs`, `career` and `customs` checks also pass,
   with `customs` covering all seven Beetle swaps including the rotary.

## Engine swaps (implemented)

`src/data/swaps.js` now has a seventh family, `vw-beetle`, with base `beetle-1303`
and seven conversions. As in the other families, the selected body, gearbox and
RR layout stay; only engine, installed mass, sound and tuned gearing change.
Installed mass, v-max and `cda` are game estimates; power, torque and redline are
researched donor-engine figures. Ids are suffixed `-beetle` so they stay
independent of the 126, Golf and 500 swaps.

| Swap | Donor engine | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|
| VW Type 4 2.0 | 1,971 cc injected air-cooled flat-four (411/412, 914) | 99 hp @ 5,000 | 157 Nm @ 3,500 | 5,200 | ~160 km/h |
| Porsche 912 / 356 | 1,582 cc twin-carb air-cooled flat-four (Type 616) | 90 hp @ 5,800 | 122 Nm @ 3,500 | 6,100 | ~150 km/h |
| Subaru EJ22 | 2,212 cc SOHC 16V flat-four | 135 hp @ 5,800 | 190 Nm @ 4,800 | 6,200 | ~182 km/h |
| Subaru EJ25 | 2,457 cc DOHC 16V flat-four | 165 hp @ 5,600 | 220 Nm @ 4,000 | 6,500 | ~192 km/h |
| VW 1.8T 20V | EA113 AUQ 1,781 cc turbo I4 | 180 hp @ 5,500 | 235 Nm @ 1,950 | 6,800 | ~195 km/h |
| Suzuki Hayabusa | 1,298 cc DOHC inline-four | 173 hp @ 9,800 | 138 Nm @ 7,000 | 10,500 | ~202 km/h |
| Mazda 13B | two-rotor Wankel, 654 cc × 2 | 160 hp @ 6,500 | 180 Nm @ 4,000 | 9,000 | ~200 km/h |

Sources: VW Newsroom's 914 engine table (Type 4), Porsche 912/356 specification
sheets (90 PS @ 5,800, 122 Nm @ 3,500, ~6,100 rpm), Wikipedia's Subaru EJ table
and Marshall Motorsports / Subarugears for the conversions, mymotorlist / VW for
the EA113 AUQ, Suzuki's GSX1300R archive, and Mazda's newsroom (654 cc × 2
rotor chambers) plus RX-7/13B data for the ~160 hp / ~180 Nm naturally
aspirated 13B.

The 13B is approximated in `EngineSound` as an even four-cylinder: a two-rotor
Wankel fires once per rotor for every eccentric-shaft turn, i.e. **2 pulses per
revolution**, which is what `cylinders: 4` with a four-stroke profile yields.
Its distinct harmonic stack, high brightness, tiny clatter and geared starter
keep it from sounding like the boxers. It is fuel injected, so it skips the
choke and flooding model. `test/customs.mjs` checks the firing rate, the missing
choke and the different fingerprint, and drives all seven swaps headlessly.

## Sources

Wikipedia — *Volkswagen Beetle (Type 1)*, *Volkswagen air-cooled engine*;
Volkswagen Newsroom — *Beetle (Käfer) 1303 (1972–1975)*, *Beetle (Käfer) 1300*,
*Beetle (Käfer) 1500 Cabriolet* and *The Volkswagen Beetle — a success story*;
Cool Air VW — *VW Beetle Gearbox Codes*; dubberware automotive calculators —
air-cooled transaxle ratio table; TheSamba gear-ratio and transmission-code
threads; automobile-spec — 1302/1303 dimensions; engineindetail and carfolio —
1500 Cabriolet performance data; cricketseed.com / paintref.com — *The Great
Big Sortable Table of Volkswagen Beetle Paint Colors 1949–1979*.

*Like the rest of this project's specs, this is a game model, not a factory
service manual: values marked `~` or tuned `cda` are estimates.*
