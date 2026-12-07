# VW Golf Mk I (Typ 17) — research for Overdrive

Status in the game: **implemented** as a five-variant `GOLF_VARIANTS` family in
`src/data/cars.js` (1.1, 1.5, GTI 1.6, GTI 1.8 and Cabriolet) under
Germany → VW, using three sprites (`VW Golf Mk I.png`, `VW Golf Mk I GTi.png`
for the two GTIs, `VW Golf Mk I Cabrio.png`), all 640×480 line art, nose facing
left. The notes below are the research that
produced the specs; the game's `cda` values were then trimmed so simulated top
speeds match the published figures.

## Identity and hardware

- Type 17 (A1 platform), styled by Giorgetto Giugiaro / Italdesign; produced
  May 1974 – September 1983 in Europe (Cabriolet until April 1993; Citi Golf in
  South Africa until 2009). ~6.8 million Mk1s built.
- Front-engine, **transverse, front-wheel drive** — the car that replaced the
  Beetle and moved VW to water-cooled FWD. Engine families: EA111 (1.1/1.3,
  rocker arms, 20° forward tilt) and EA827 (1.5/1.6/1.8, bucket tappets,
  15° rearward tilt), both water-cooled SOHC inline-fours. Firing order
  **1-3-4-2** (even-firing four, two pulses per revolution).
- Suspension: MacPherson struts + lower wishbones front, twist-beam rear with
  trailing arms. Rack-and-pinion steering. Brakes: 239 mm front discs (solid
  early, ventilated on GTI), 178 mm rear drums. Steel unibody.
- Tires by engine: 145SR13 (1.1), 155SR13 (1.3/1.5), **175/70HR13 on 5.5Jx13**
  (GTI). Fuel tank 45 L. Turning circle 10.3 m.
- In `CarPhysics` terms: `drive: 'fwd'` like the Syrenas/Trabant, with a
  nose-heavy balance typical of a transverse FWD hatch (~60/40) — start at
  `rearWeight: 0.40`, `wheelRadius` 0.28–0.29 m, `halfTrack` ~0.70 m,
  `wheelbase: 2.40`. `cda` (Cd × frontal area, ~1.8 m² × Cd ~0.42) must be
  tuned to match published top speeds, as with every other roster car.

## Dimensions (VW Newsroom / Wikipedia / motor-car.net)

| Measure | Value |
|---|---|
| Wheelbase | 2,400 mm |
| Length | 3,705 mm; 3,815 mm from Aug 1978 |
| Width | 1,610 mm; 1,630 mm later |
| Height | 1,395–1,410 mm saloon; 1,412 mm Cabrio |
| Track front / rear | 1,390 / 1,358 mm |
| Ground clearance | 125 mm |
| Curb weight | 790–970 kg (GTI 810 kg; Cabrio 905–970 kg) |

## Engine variants worth modelling

| Variant | Years | Engine | Power | Torque | Top speed | 0–100 | Mass |
|---|---|---|---|---|---|---|---|
| Golf 1.1 | 1974–83 | EA111 1,093 cc, Solex carb, CR 8.0–8.2 | 50 PS @ 6,000 | 77 Nm @ 3,000 | 138–140 km/h | ~17 s | ~790 kg |
| Golf 1.5 | 1974–75, 77–83 | EA827 1,471 cc, carb | 70 PS @ 5,800 | 112 Nm @ 3,000 | 150 km/h | 13–15 s | ~800 kg |
| Golf 1.6 | 1975–77 | EA827 1,588 cc, carb | 75 PS @ 5,600 | 125 Nm @ 3,200 | 157–160 km/h | 12–14 s | ~800 kg |
| **Golf 1.6 GTI (EG)** | 1976–82 | EA827 1,588 cc, **Bosch K-Jetronic**, CR 9.5:1 | **110 PS (81 kW) @ 6,100** | **140 Nm @ 5,000** | **182–183 km/h** | **9.2 s** | **810 kg** |
| Golf 1.8 GTI (DX) | 1982–83 | EA827 1,781 cc, K-Jetronic, CR 10:1 | 112 PS @ 5,800 | 150–153 Nm @ 3,500 | 187 km/h | ~10 s | ~810 kg |
| Golf Cabrio (Typ 155) | 1979–93 | Karmann-built; 1.6 GLI/GTI or 1.8 | 110–112 PS | 140–153 Nm | 153–180 km/h | 11–15 s | 905–970 kg |
| Golf 1.6 GTD (CY) | 1982–83 | 1,588 cc turbo-diesel | 70 PS @ 4,500 | 130 Nm @ 2,600 | 160 km/h | ~14 s | ~900 kg |

The 1.6 GTI is the iconic choice: 15 mm lower, thicker anti-roll bars,
ventilated front discs, a front spoiler and the red-framed grille; the tartan
seats and golf-ball gear knob are its cabin signature. 462,000 Mk1 GTIs were
built.

## Gearboxes (020 transaxle)

Mk1 Golf Owners Club gear-ratio guide (020 boxes, also used in Scirocco/Jetta/
Caddy and later Golfs). Ratios are gearbox-internal; multiply by the final
drive for overall gearing:

| Code | Gears | Final | Use |
|---|---|---|---|
| GC | 3.45 / 1.94 / 1.29 / 0.97 | 3.89 | 4-speed up to 1980 |
| GC, GN | 3.45 / 1.94 / 1.28 / 0.91 | 3.89 | 4-speed from 1981 |
| FM, FD, FK | 3.45 / 2.12 / 1.44 / 1.13 / 0.91 | 3.89 | **close-ratio 5-speed**, 1979-on GTI |
| 2H | 3.45 / 2.12 / 1.44 / 1.13 / 0.91 | 3.94 | close-ratio 5-speed, 1983 GTI |
| 4S | 3.45 / 1.94 / 1.29 / 0.91 / 0.75 | 3.94 | 1.6 diesel |
| GP, GL | 3.45 / 1.75 / 1.06 / 0.71 | 3.89 | 3+E economy 4-speed from 1981 |

Motor-car.net's period data sheet additionally lists early box ratios
**1.1: 3.454 / 2.055 / 1.350 / 0.960 (R 3.390)** and **1.6: 3.454 / 1.960 /
1.370 / 0.970 (R 3.170)** with axle ratio 4.570 — an early-spec final drive
that disagrees with the owners' club's 3.89 for later 020 boxes. For the game,
document whichever set is chosen in the `gearing` table (as done for the other
cars); the 5-speed close-ratio set is the natural GTI pick.

## Paint (period VW codes)

From the Mk1 Golf colour-code list (DutchBuild) — hex values are screen
approximations for the game's `PAINT_COLORS`, like the other palettes:

| Code | Name | Suggested hex |
|---|---|---|
| L31B / G3 (L31A early) | Marsrot / Mars Red — the classic GTI colour | `0xb02b2b` |
| L90E / P1 | Alpinweiss | `0xe8e6e0` |
| L041 / A1 | Schwarz (from 1980) | `0x242424` |
| L97A / Z4 | Diamantsilber metallic | `0xa9adb2` |
| L11A / B4 | Riadgelb | `0xe3b72b` |
| LA5D / J3 | Monacoblau | `0x2f5d9e` |
| LA6B / M3 | Lidogrün | `0x3f6f4f` |
| L30C / H5 | Malagarot | `0xa8322a` |

Cabriolet special editions (Etienne Aigner, Carat, Wolfsburg, Best Seller,
etc.) give scope for extra swatches if the Cabrio becomes its own model.

## Sound notes

- EA827 four: even firing order 1-3-4-2, two pulses/rev — reuse an existing
  inline-four profile (Polonez/Mini) with less clatter and more brightness;
  K-Jetronic GTI can be a touch brighter and smoother than carburetted 1.1.
- Starter: early cars used a direct-drive starter; the geared, higher-whine
  starter arrived later — mirror the split already used for Fiats vs.
  Polonez/Mini.
- Carburetted variants need choke/cold-start behavior; the injected GTI and
  1.8 do not (same rule as Cappuccino/F40).

## Game-ready draft entries (`src/data/cars.js`)

The shipped family expanded this draft to five variants; the draft below is
kept as the original single-spec sketch and source trace.

```js
export const GOLF_GTI = {
  id: 'golf-gti', name: 'VW Golf Mk I GTI', years: '1976–1982',
  cc: 1588, engine: '1,588 cc K-Jetronic SOHC I4 (EG)',
  hp: 108, kw: 81, hpRpm: 6100, torque: 140, torqueRpm: 5000,
  mass: 810, topSpeed: 182, zeroTo100: 9.2,
  idleRpm: 900, redline: 6400, cylinders: 4,
  sound: { brightness: 0.8, clatter: 0.35, starter: { drive: 'direct', whine: 520, chatter: 40, sag: 0.09 } },
  gearbox: '4-speed manual (5-speed from 08/1979)',
  layout: 'FF · transverse engine / FWD',
  size: '3.705 x 1.610 x 1.410 m', wheelbase: 2.40, tank: 45, length: 3.705,
  sprite: 'golf-mk1', paint: 'golf', defaultColor: 'vw-marsrot',
  spriteWidthPx: 620, spriteScale: 0.53, // estimate — match line-art extents
  note: 'Giugiaro\'s two-box hatch with the Audi-derived injected four: the archetypal hot hatch.',
  physics: {
    drive: 'fwd', finalDrive: 3.89, gears: [3.45, 2.12, 1.44, 1.13, 0.91],
    rearWeight: 0.40, wheelbase: 2.40, wheelRadius: 0.287, halfTrack: 0.695,
    cda: 0.80, // tune to 182 km/h, as with the rest of the roster
  },
};
```

A base `Golf 1.1` variant would use `3.454 / 2.055 / 1.350 / 0.960`, final
4.570 (early data sheet), 50 PS / 77 Nm, 790 kg, 140 km/h, ~17 s, 145SR13
(`wheelRadius` ~0.28), carburettor + choke. A Cabriolet model can reuse the
1.6/1.8 engine with 905–970 kg, the same wheelbase, `2.40`, and a slightly
higher `cda` for the open body.

## Wiring checklist (follows the existing pattern)

1. `src/scenes/PreloadScene.js`: load the three PNGs as `golf-mk1`, `golf-gti`
   and `golf-cabrio`.
2. `src/data/cars.js`: add `germany` to `COUNTRIES`, `vw` to `BRANDS`, the
   models + specs to `ROSTER`, the new colors to `PAINT_COLORS`, a `golf`
   palette to `PALETTES`, and append drivable models to `MODELS` **before**
   the locked teaser so saved indices stay valid.
3. `README.md`: roster table, gearing table, data-sources list, sprite list.
4. Validation: `npm run roster`, `npm run colors`, `npm run sim` with the new
   model indices (ring lap and straight-line top speed).

## Engine swaps (implemented)

`src/data/swaps.js` now has three families (Fiat 126, Golf Mk I, FSO Polonez).
The Golf's five swaps keep the
selected body, 020 gearbox and FF layout; power/torque are donor-engine
production figures, while installed mass, v-max and tuned `cda` are game
estimates. All five drive headlessly in `test/customs.mjs`.

| Swap | Donor engine | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|
| VW 1.8T 20V | EA113 AUQ, 1,781 cc turbo I4 | 180 hp @ 5,500 | 235 Nm @ 1,950 | 6,800 | ~220 km/h |
| VW 2.0 16V | EA827 ABF, 1,984 cc 16V I4 | 150 hp @ 6,000 | 180 Nm @ 4,800 | 6,800 | ~205 km/h |
| VW 2.0 TSI | EA888 CCTA, 1,984 cc turbo I4 | 200 hp @ 5,100 | 280 Nm @ 1,700 | 6,500 | ~228 km/h |
| Turbo VR6 | AAA-based 2,792 cc turbo V6 | 340 hp @ 6,000 | 420 Nm @ 3,500 | 6,800 | ~262 km/h |
| Honda B16A | 1,595 cc DOHC VTEC I4 | 160 hp @ 7,600 | 152 Nm @ 7,000 | 8,200 | ~212 km/h |

Sources: EA113 AUQ (mymotorlist, meksta) and Golf IV 1.8T (auto-data.net);
Wikipedia's VW petrol-engine list and EngineDNA for the ABF; VW's CCTA 2.0 TSI
technical information for the EA888; Wikipedia's VR6 article and Bar-Tek's VR6
turbo guide (a mild 2.8 turbo build; installed figures estimated for the game);
Honda Global's B16A feature (160 PS @ 7,600, 15.5 kg·m @ 7,000, 8,000 rpm red
zone, VTEC changeover around 4,800–5,200).

## Sources

Wikipedia — *Volkswagen Golf Mk1*, *Volkswagen EA827 engine*; Volkswagen
Newsroom — *Vehicle data Golf I profile* and *Golf I (1974–1983)*;
Mk1 Golf Owners Club — *Gear Ratio Guide*; motor-car.net — *VW Golf Mk1
1974–1983 technical details*; DutchBuild — *Golf MK1 Color codes*; Hagerty UK
— Mk1 GTI buying guide; vwgolfmk1.org.uk — firing order discussion.

*Like the rest of this project's specs, this is a game model, not a factory
service manual: values marked `~` or tuned `cda` are estimates.*
