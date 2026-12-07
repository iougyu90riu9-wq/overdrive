# Peel P50 — research for Overdrive

Status in the game: **implemented** as a three-variant `PEEL_VARIANTS` family in
`src/data/cars.js` under **United Kingdom → Peel** (`PEEL_P50`, `PEEL_P50_REVIVAL`),
sharing the `peel-p50` sprite (`Peel P50.png`, top-down line art on a 640×480
canvas; measured ink width **410 px**, `spriteWidthPx: 410`). Original sprite
is centred length ~410 px, width ~312 px (ratio 1.314 vs real 1.317).

The P50 is the point of the `delta` three-wheel layout and `noReverse` mechanic
(`docs/wheel-layouts.md`); `npm run mechanics` covers the mechanics on synthetic
cars, `npm run roster / roofs / career / colors / audio` cover wiring, and
`node test/sim.mjs 52` / `53` (incl. `STRAIGHT=1`) check it drives and laps.

## Identity and hardware (production 1964 P50)

- **Smallest production car ever made** — Guinness World Records (2010 ed.).
  Built **1962–65** by **Peel Engineering Company**, Peel, **Isle of Man**;
  designer **Cyril Cannell**. **~47 originals** (sources variously say ~50;
  27–30 survive). Predecessor Peel Manxcar; sister **Peel Trident**; prototype
  **Peel P55 Saloon Scooter**. Original price **£199** (some sources £299).
- **Single-seat** city microcar, advertised "one adult and a shopping bag".
  **One left-side door** (nose hinged), **one headlight, one wiper**, chrome
  rear **handle**. ~100 mpg imp claimed. Light enough to lift the tail and turn
  by hand. Top Gear S10E3 (2007): Clarkson drove one through BBC Television
  Centre.
- **Three-wheeler.** Original P55 prototype was single-front + two-rear
  ("less stable layout" per Wikipedia), but production P50 is widely documented
  as **two front + one rear**. Sources split: British Classic Cars & Wikipedia
  → "single rear wheel"; Car & Classic → "two front, one rear"; Industrial
  Monitor Direct & some revival articles → "single front, two rear". The driven
  wheel is a **single rear wheel**. **Game uses `wheelLayout: 'delta'`**;
  `'tadpole'` is one flag flip if a source you trust says otherwise.
- **Engine:** **49 cc** (49.2 cc) **DKW single-cylinder two-stroke**, air-cooled
  (fan), side-mounted beside the driver; **4.2 hp (3.1 kW) @ ~6,600 rpm**;
  original torque curve not documented (**~5 Nm @ ~4,500** estimate for the
  game). Total-loss oil; magneto + small battery.
- **Transmission:** **3-speed manual, NO reverse**; reverse by lifting the tail
  on the handle. `physics.noReverse: true`. Final drive (chain) and ratios not
  published — **~** estimates `finalDrive ~8.0`, `gears ~[3.6, 2.2, 1.4]`;
  `reverseRatio` present but unused. (`unsynchronizedFirst` not asserted —
  unknown for this box.)
- **Dimensions:** **1,370 × 1,040 × 1,220 mm**; wheelbase **1,200 mm**; turning
  circle ~3.66 m; track ~990 mm; `length 1.37`, `size '1.37 x 1.04 x 1.22 m'`.
  (Some sources quote 54 in / 1.37 m, 39 in / 0.99 m.)
- **Mass:** **59 kg** original. Fibreglass shell on steel subframe.
- **Performance:** top speed **~61 km/h (38 mph)**; many sources say **40 mph
  (64 km/h)**. Game `topSpeed 61`, `cda` gives **61.6 km/h** in `STRAIGHT=1`.
- **Paint:** period **Daytona White / Dragon Red / Dark Blue** → `peel` palette
  `peel-white` (default), `peel-red`, `peel-blue`.
- **Modern revival (2010+, Sutton-in-Ashfield, England):** same shell, but
  road-legal, **fully functioning reverse**, **98 kg** petrol / **105 kg EV**,
  ~28 mph (original revival) / petrol revival to ~48 mph / EV-safe speeds.
  Petrol = **49 cc four-stroke single + CVT** (2.5 kW / 3.4 hp); **Electric =
  2.3 kW brushless DC + CVT-style single reduction**; ~98/105 kg; `wheelLayout`
  unchanged; `noReverse: false`. **Electric variant IS separately modelled**
  as `PEEL_P50_EV` (`id: 'peel-p50-ev'`): **2.3 kW brushless DC**, 48 V, small
  pack, single reduction ~8:1 + reverse, 105 kg, ~45 km/h, `delta`, no engine,
  `hybrid: hybridPreset('battery-electric-micro')`, `topSpeed 45`, `cda` trim
  (sim 45.8 km/h). **Original 1962–65 P50 has no EV.** (Wikipedia splits the
  electric revival transmission: 2010 EV single fixed gear vs 2011 EV CVT;
  modern builds quote reverse; we model single-reduction + reverse.) Revival
  petrol ~98 kg / EV ~105 kg.
- **Licensing:** original P50 always road-legal UK; classic 3-wheeler in several
  EU moped/quadricycle categories; revival modern-legal. Game classes: fits
  **kei** (≤750 kg, ≤660 cc) and **small** (≤900 kg, ≤70 hp); `wheeled`; no
  reverse does not change class. **Cannot carry roof cargo in reality**; a
  formality roof box exists for `test/roofs.mjs`, `fitCrate` only offers the
  smallest crate.
- **Career:** `CAR_PRICES` `peel-p50 8000`, `peel-p50-revival 5000`,
  `peel-p50-ev 5500` (in-game;
  real originals auction ~£45k–£123k, revival ~£14.9k).

## Physics mapping

Ordinary `CarPhysics`, no new drivetrain type; a **`delta` three-wheel** car
with **no reverse**, made possible by the generic mechanics in
`docs/wheel-layouts.md`:

```js
physics: {
  wheelLayout: 'delta',   // two front + single rear patch
  noReverse: true,        // original: no reverse  | revival: false
  drive: 'rwd',
  finalDrive: 8.0,        // ~
  gears: [3.6, 2.2, 1.4], // ~ ; revival automatic: [3.0, 1.0], `automatic: true`
  reverseRatio: 4.0,      // ~ unused on original; used on revival
  rearWeight: 0.55,       // side engine + driver; CG ~central-longitudinal
  wheelbase: 1.2,
  wheelRadius: 0.18,
  halfTrack: 0.49,        // rear single sits on the centreline
  cgHeight: 0.4,
  cda: 1.1,               // ~ top-speed trim (hits published ~61)
}
```

- `torque 5 @ torqueRpm 4500`, `hp 4.2 @ 6600`, `redline 6600`, `idleRpm 1500`
  (original); revival `torque 4 @3000`, `hp 3.4 @5000`, `redline 5000`.
- `automatic: true` for the revival CVT (controller picks ratio; reverse still
  from a near-stop, not blocked unless `noReverse`).
- `Iz = m*1.32` shared; nothing P50-specific in `CarPhysics`.
- Steering, braking, friction circle, load transfer, tire warm/wear, per-wheel
  parts, `hybrid`, `boost`/`nitro`, tracked/elevation all work unchanged because
  a trike is a normal `CarPhysics`.
- Wiring beyond physics: `roofs.js` + `CAR_PRICES` + preload + palette only.

## Engine sound

Synthesized; nothing to asset. Original: `cylinders: 1`, `sound.twoStroke: true`
→ pulses/rev = 1 (`EngineSound.js` derives it), `lilt 0`, `brightness 0.9`,
`clatter 0.6`, direct-drive starter. Revival four-stroke: `twoStroke:false`.
`npm run audio` / `npm run audio:graph` pass. (Real original starter type not
documented.)

## Wiring (as implemented)

1. `cars.js`: `PEEL_P50`, `PEEL_P50_REVIVAL`, `PEEL_P50_EV`, `PEEL_VARIANTS`; `...PEEL_VARIANTS`
   appended to `MODELS` **before** the locked-teaser spread (saved-index rule).
2. `BRANDS`: `{ id:'peel', label:'Peel', country:'uk' }`.
3. `ROSTER`: `{ id:'peel-p50', label:'Peel P50', country:'uk', brand:'peel',
   unlocked:true, variants: PEEL_VARIANTS }`.
4. `PAINT_COLORS` + `PALETTES.peel`; `spriteWidthPx 410`, `spriteScale 0.75`;
   `PreloadScene` loads `'peel-p50'` ← `Peel P50.png`.
5. `career.js` `CAR_PRICES`; no class change; `roofs.js` formality box.
6. Validation: `npm run mechanics roster colors roofs career audio`, `sim 52/53`
   (`STRAIGHT=1` top-speed check vs published 61 / 45 km/h).
