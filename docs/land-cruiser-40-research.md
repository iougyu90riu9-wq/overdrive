# Toyota Land Cruiser 40 Series — research for Overdrive

Status: **five short-wheelbase variants implemented** as one `LAND_CRUISER_VARIANTS`
family under Japan → Toyota in `src/data/cars.js`, all sharing
`Toyota Land Cruiser J40.png`: FJ40 F (3.9-litre six, three-speed), FJ40 2F
(1975–84), FJ40 1979+ (3.70 axle), BJ40 (B diesel four — the game's first
diesel) and BJ50 Bandeirante (14B diesel, five-speed). The customs shop offers
three petrol-only swaps for the FJ40s and five diesel-only swaps for the
BJ40/BJ50. This note collects the research behind them; `cda` values are game
estimates trimmed until simulated top speeds match the published figures.

## Identity and timeline

- **40 Series**: Toyota's third-generation Land Cruiser, launched August 1960
  and built in Japan until 1984; the Brazilian **Bandeirante** continuation
  ran to 2001. Body-on-frame, live axles on leaf springs, part-time 4WD, and
  — unlike the earlier 20 Series — a **two-speed transfer case**. Toyota's own
  75-year lineage calls it "the vehicle that made the Land Cruiser brand
  renowned across the globe"; the 2006 FJ Cruiser is its styling heir.
- Short (J40/41/42), medium (J43/44/46) and long (J45/47) wheelbases, with
  soft tops, hardtops (`V`), pickups and cab/chassis; an early four-door van
  was replaced by the FJ55 wagon in 1967. The FJ42 was a 4×2 Middle East model.
- Key dates: 1963 2,950 mm pickup chassis; 1972 H-series 3.6 diesel (HJ45);
  1974 B-series 3.0 diesel (BJ40/43) and a 4-speed gearbox; 1975 2F petrol in
  place of the F, plus rear barn doors on US hardtops; 1976 front disc brakes;
  1979 power steering/A/C options, square grille bezels and US axle ratios
  changed from 4.11 to 3.70; 1980 BJ42/46 (3B) and HJ47 (2H); 1984 replaced by
  the 70 Series in most markets.
- The game's `years: '1975–1984'` describes the **2F-engined** car rather than
  the whole series (1960–84); that is deliberate and matches the 1978 FJ40
  the sprite depicts.

## Dimensions and chassis (Toyota 75-year lineage, motrs.au)

| Measure | FJ40 (short) | FJ43 (medium) | FJ45V (long, 4-door) |
|---|---|---|---|
| Length | 3,840 mm | 4,215 mm | 4,630 mm |
| Width | 1,665 mm | 1,665 mm | 1,720 mm |
| Height | 1,950 mm | 1,970 mm | 1,770 mm |
| Wheelbase | 2,285 mm | 2,430 mm | 2,650 mm |
| Kerb mass | 1,480 kg | 1,590 kg | 1,850 kg |

Australian-market figures are close but not identical (FJ40 3,870 × 1,665 ×
1,845 mm soft top, 1,540 kg; LWB 4,625 mm, 1,770–1,860 kg). The game uses
Toyota's own 3,840 × 1,665 × 1,950 mm and 1,480 kg, 2,285 mm wheelbase, 1,400
mm track (`halfTrack: 0.70`), 70 L tank (18.5 US gal early cars; 22 gal later)
and a 0.39 m rolling radius for the **7.00–15 crossply** fitted to SWB cars —
the 7.50–16 size belongs to the LWB models. Ground clearance ~220 mm, turn
circle ~11 m, 4.3 turns lock-to-lock, recirculating-ball steering; no anti-roll
bars. Brakes were drums all round early, with front discs from 1976 (US) and
a transmission handbrake on the transfer-case output. In `CarPhysics` terms:
part-time 4WD with a locked centre, `rearWeight: 0.45` for the heavy
cast-iron six ahead of the axle and `cgHeight: 0.80` for the tall hardtop.

## Engines

Power and torque varied by market and rating (SAE/DIN); the figures below are
the commonly quoted production ratings.

| Engine | Type | Capacity | Power | Torque | Years / models |
|---|---|---|---|---|---|
| **F** | OHV petrol I6, 90 × 101.6 mm | 3,878 cc | 105–130 PS @ 3,600 | 256–294 N·m @ 2,000 | 1960–75, FJ40/43/45 |
| **2F** | OHV petrol I6, 94 × 101.6 mm | 4,230 cc | **135 PS (99 kW) @ 3,600** | **284 N·m (210 lb-ft)** | 1975–84, FJ40/43/45 (not Japan) |
| **B** | OHV diesel I4 | 2,977 cc | 80–84 hp @ 3,600 | 191–196 N·m | 1974–80, BJ40/43 |
| **2B** | OHV diesel I4 | 3,168 cc | 92 hp | 215 N·m | 1979–81 |
| **3B** | OHV diesel I4 | 3,431 cc | 90–91 hp @ 3,500 | 206–217 N·m | 1979/80–84, BJ42/46 |
| **H** | OHV diesel I6 | 3,576 cc | 94–95 hp @ 3,500 | 216–225 N·m | 1972/75–80, HJ45 |
| **2H** | OHV diesel I6 | 3,980 cc | 105–106 hp @ 3,500 | 240–247 N·m | 1980–84, HJ47 |
| 14B / OM314 / OM324 / OM364 | diesel I4 (Bandeirante) | 3.4–4.0 L | 77–96 hp | 235–319 N·m | Brazil, 1962–2001 |

The 2F is a single-carburettor, 7.8:1, 12-valve pushrod six — even-firing,
**three pulses per revolution**, firing order **1-5-3-6-2-4**. Toyota never
published a redline; the game's `redline: 4200` is an estimate. Its cast-iron
block and head, points ignition (electronic on late cars) and 7 L sump suit
the slow-revving, unburstable character the game models with `lilt: 0`,
`brightness: 0.3`, `clatter: 0.55` and a geared starter. The diesel variants
would need an EngineSound diesel path before they could be added.

Period performance for the 2F FJ40: ~16 s to 100 km/h and ~130 km/h (F engine
~18 s / ~125 km/h), with 18–22 L/100 km; the game displays 16 s / 130 km/h.

## Gearboxes, transfer cases, axles

- Early cars used a **3-speed** box with a column shifter and a dashboard
  transfer lever. A 4-speed arrived in 1974; the **H42** is the common
  floor-shift later box (synchro on 2nd–4th), with an H55F five-speed from the
  mid-1980s and as a popular retrofit.
- H42 gearset used in the game (Toyota transmission tables via off-road.com /
  Marks 4WD / ih8mud): **3.555 / 2.292 / 1.410 / 1.000, reverse 4.271**.
  Sources disagree on the H42 reverse (some list 4.72, motrs.au lists a
  different 4.084 / 2.396 / 1.411 / 1.000 set), so the game follows the
  Toyota-table value and documents it. The early 3-speed was
  2.757 / 1.691 / 1.000 with a 3.676 reverse and 2.313 low range.
- Transfer case low range changed with the case design: **1.992** (1973–75),
  **1.959** (one-piece case, 1975–80 — the game's `[1.0, 1.959]`), and
  **2.276** (split case, 1981–82). The 3-speed case used 2.313. Part-time
  operation means a locked centre with an even torque split when engaged —
  `drive: 'awd'`, `torqueSplit: 0.5` in the game — and rear drive only in high
  range on dry roads in reality. The game simplifies this to 4WD always being
  engaged, which is why `test/awd.mjs` checks its grass traction advantage.
- Axles: live front and rear, open differentials, 4.111:1 on petrol cars
  (3.70 on 1979+ US FJ40s) and ~4.56 on diesels; manual Aisin locking front
  hubs. The game uses `finalDrive: 4.11`, matching the 1978 car.

## Paint (period Toyota codes)

Codes from the 40 Series paint-code chart reproduced by Wikipedia; the hex
values are screen approximations of single-stage enamel.

| Code | Name | Game id / hex |
|---|---|---|
| 012 | Cygnus White | `lc-white` `0xe8e6e0` |
| 309 | Freeborn Red | `lc-red` `0xb03a2e` |
| 416 | Dune Beige | `lc-dune` `0xc2a878` |
| 532 | Mustard Yellow | `lc-mustard` `0xd4a01f` (default) |
| 621 | Rustic Green | `lc-rustic` `0x41543a` |
| 653 | Sicilian Olive | `lc-olive` `0x5c6342` |

Other period codes available if the palette grows: 310 Capri Blue, 414/415
Buffalo/Pueblo Brown, 611 Dark Green, 622 Nebula Green, 681 "John Deere"
Green, 808 Horizontal Blue, 822 Royal Blue, 854 Sky Blue, 857 Nordic Blue.

## Audit of the implemented J40 and corrections made

The game's model matches the researched 1978 FJ40 on engine, power, mass,
dimensions, wheelbase, gearset, reverse ratio, low range, final drive, tyre
size and published performance. Three small inaccuracies were found during
this check and fixed in `src/data/cars.js`:

1. Torque was 271 N·m @ 2,000 — most 1977/78 data sheets and the J40 history
   give **284 N·m** (210 lb-ft), though Wikipedia's F-engine page alternatively
   lists 271 N·m (200 lb-ft). Period sources put peak between 1,800 and 2,200 rpm.
2. `wheelRadius` comment said 7.50 × 16; the SWB FJ40's stock tyre is
   **7.00–15**, whose rolling radius is the modelled 0.39 m.
3. Paint names used `T12`, `Red` and `Olive Green`; the correct codes/names
   are **012 Cygnus White**, **309 Freeborn Red** and **653 Sicilian Olive**.
   Id strings were kept, so saved paints are unaffected.

Because the extra torque raised simulated top speed to 133 km/h, `cda` was
re-trimmed from 2.5 to 2.67 to keep the published 130 km/h match.

Verification after the corrections:

| Check | Result |
|---|---|
| `node test/awd.mjs` | ok — 50/50 split, 1.0 / 1.959 ranges, four driven wheels |
| AWD launch, asphalt high → low | 8.97 → 12.39 m/s |
| AWD vs RWD launch on grass | 9.01 vs 3.74 m/s |
| `node test/sim.mjs 13 60` with `STRAIGHT=1` | 130.2 km/h vs 130 published, 4th at 3,640 rpm |
| `node test/sim.mjs 13 90` | 2 laps, 38.99 / 37.63 s, 0% off-track, 0 grinds |
| `node test/roster.mjs`, `colors.mjs`, `audio.mjs` | ok |

## Short-wheelbase (J40) engine shortlist

Scope: only the **2,285 mm J40/41/42** chassis and its 3,840 mm body. That
rules out the HJ45/47 (H and 2H sixes, 2,650 mm), the FJ43/45 and the Brazilian
long-wheelbase Bandeirantes as *variants*. They can still appear as swaps.
All entries below reuse the existing sprite and `landcruiser` palette; figures
marked `~` are game estimates.

### Factory-correct variants (one sprite, like the Beetle family)

| Variant | Engine | Power / torque | V-max / 0–100 | Mass | Game changes from the current J40 |
|---|---|---|---|---|---|
| **FJ40 F** 1963–75 | 3,878 cc F petrol six | 125 PS @ 3,600 / 283 N·m | 125 km/h / ~18 s | 1,480 | implemented (`fj40-f`): 3-speed 2.757 / 1.691 / 1.0 (R 3.676), low 2.313, redline ~3,900 |
| **FJ40 2F** 1975–84 | 4,230 cc 2F petrol six | 135 PS @ 3,600 / 284 N·m | 130 km/h / 16 s | 1,480 | implemented (`land-cruiser-j40`): H42, 4.11 axle, 1.959 low |
| **FJ40 1979+** | 2F, square grille | 135 PS / 284 N·m | 130 km/h / 16 s | 1,540 | implemented (`fj40-1979`): 3.70 US axle, 1,540 kg |
| **BJ40** 1974–80 | 2,977 cc B indirect-injection diesel four | 84 hp @ 3,600 / 196 N·m | 105 km/h / ~25 s | 1,580 | implemented (`land-cruiser-bj40`): diesel audio, H42, 4.56 axle, 3,500 rpm governor |
| **BJ41/44** 1979–81 (JDM) | 3,168 cc 2B diesel four | 93 PS / 215 N·m | ~110 km/h | ~1,600 | implemented as a diesel swap (`2b-lc40`), not a stock body |
| **BJ42** 1980–84 | 3,432 cc 3B diesel four | 90 PS @ 3,500 / 217 N·m | ~110 km/h | ~1,600 | implemented as a diesel swap (`3b-lc40`), not a stock body |
| **BJ50 Bandeirante** 1994–2001 | 3,661 cc 14B direct-injection diesel four | 98 PS @ 3,400 / 240 N·m | 115 km/h / ~22 s | 1,700 | implemented (`bj50-bandeirante`): H55F five-speed, 4.56 axle, diesel audio |

The F/2F entries needed no new sound work — `cylinders: 6` already gives the
even-firing, three-pulse-per-rev pushrod note. The diesels use the game's
`diesel` flag in `EngineSound`: compression-ignition start with glow plugs, a
low, hard knock instead of the gasoline harmonic stack, no choke/flooding, and
a ~3,200–3,600 rpm cut. Simply setting `fuelInjected: true` would skip the
choke but would still sound like a petrol four.

### Period and restomod swaps (customs-shop ENGINE tab)

| Swap | Donor | Power / torque | Why it fits the J40 |
|---|---|---|---|
| **3F / 3F-E** | 3,955 cc F-series six, 1985–92 (FJ60/62) | 155 PS / 298–303 N·m | Direct F-family successor; a common 2F upgrade. EFI version uses the existing `fuelInjected` path. |
| **13B-T** | 3,432 cc turbo diesel four, 1985–89 (BJ71/74) | 120 PS @ 3,400 / 217 N·m (later 130 PS / 294 N·m) | Factory Toyota turbo diesel from the contemporary 70 Series; shares the B block. |
| **14B-T** | 3,661 cc turbo diesel four | 140 PS / 333 N·m | The strong B-family diesel, popular in later restomods. |
| **2H** | 3,980 cc diesel six (HJ47) | 105 PS / 240 N·m | Excluded as a factory short-WB variant, but a period 40-Series engine swap. |
| **1FZ-FE** | 4,476 cc DOHC 24V six, 1993+ (FJ80) | 212 PS @ 4,600 / 373 N·m | The modern all-Toyota restomod: twice the power of a 2F, still an inline six. |
| **1UZ-FE / small-block V8 / Cummins 4BT** | 4.0 L Lexus V8, Chevrolet V8, 3.9 L diesel four | wide range | Real and common J40 conversions, but outside the period scope; V8 audio needs an eight-cylinder profile. |

### Implemented swaps

`src/data/swaps.js` now has two 40 Series families. The **petrol** family
(`lc40-petrol`, base FJ40 2F) offers 3F, 3F-E and 1FZ-FE to the three FJ40
variants; the **diesel** family (`lc40-diesel`, base BJ40) offers 2B, 3B,
13B-T, 14B-T and 2H to the BJ40 and BJ50. `swapFamilyForModel()` keeps a diesel
engine out of a petrol FJ40 and a petrol engine out of a diesel BJ. All diesel
swaps carry `diesel: true` through `buildSwapVariant()`, so the knock, glow
plugs and no-choke behaviour follow the engine, not the body.

### Implementation record

1. `src/data/cars.js` defines `LAND_CRUISER_VARIANTS` with the five short-WB
   models and one `ROSTER` entry (`land-cruiser-40`). Existing FJ40 (index 13)
   and BJ40 (index 46) slots were kept; the three new variants were appended
   before the locked teaser so saved build indices stay valid.
2. `src/data/career.js` prices all five bodies and the eight new swaps;
   `src/data/roofs.js` shares one hardtop roof box across the family.
3. `src/data/swaps.js` adds the two fuel-specific swap lists and stock rows;
   `buildSwapVariant()` now propagates the `diesel` flag.
4. `src/audio/EngineSound.js` implements the diesel profile; DriveScene and
   ConfiguratorScene show glow-plug warmup instead of a choke.
5. `README.md` records the roster, gearing, swap tables and validation indices;
   `test/land-cruiser.mjs` validates the family, gearing, audio flags and the
   fuel separation of the swap lists. `npm run landcruiser` runs it.
6. Straight-line speeds trimmed to 125 / 130 / 130 / 105 / 115 km/h; autopilot
   laps are 41.37 / 37.63 / 39.85 / 47.36 / 49.35 s with 0% off-track.

## Sources

- Toyota Motor Corporation — *75 Years of Toyota, Vehicle Lineage: Land
  Cruiser (40)* (dimensions, masses, 1960 launch, engine and transmission
  history): toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60012611
- Wikipedia — *Toyota Land Cruiser (J40)* (timeline, model codes, engines,
  paint codes); *Toyota F engine* (F/2F figures and firing order).
- motrs.au — *Toyota Land Cruiser 40 Series Specifications* (per-market
  dimensions, H42 ratios, axle ratios, suspension, brakes, performance).
- off-road.com — *Transmission and Transfer Case Specifications* (H42 gears,
  reverse 4.271, low ranges 1.992 / 1.959 / 2.276 by year) and *Engine
  Specifications*.
- Marks 4WD — *Transmission Ratio Information* (3-speed ratios, 2.313 low
  range, 4.11 axles); ih8mud forum threads on 4.11 vs 3.70 axle gearing.
- automobile-catalog.com and Bonhams/RM Sotheby's 1978 FJ40 listings
  (135 PS, 284.2 N·m, 4,230 cc, 4-speed, leaf springs).
- Quattroruote *Tutte le Auto del Mondo 77/78* — cited by Wikipedia for the
  2F's 99 kW / 284 N·m rating.
- Wikipedia — *Toyota F engine* (F / 2F / 3F-E figures, 271 N·m alternative for
  the 2F) and *Toyota B engine* (B / 2B / 3B / 13B-T / 14B-T specifications).
- engine-specs.net / 8020 Automotive / Land Cruiser Heaven — 1FZ-FE
  (212 hp @ 4,600, 373 N·m @ 3,200); Bring a Trailer / ih8mud — 3F-E
  (155 hp, 220 lb-ft) and common FJ40 3F / 1FZ / 4BT conversions.

*Like the rest of this project's specs, this is a game model, not a factory
service manual: figures marked `~` and the trimmed `cda` are estimates.*
