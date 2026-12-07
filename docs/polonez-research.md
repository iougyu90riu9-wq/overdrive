# FSO Polonez (MR’78) — research for Overdrive

Status in the game: **implemented** as a four-variant `POLONEZ_VARIANTS`
family in `src/data/cars.js` (Polonez 1300, 1500, 2000 and 1500 X) under
Poland → FSO. All four share the `polonez` sprite (`FSO Polonez.png`, 640×480
line art, nose facing left), as the Golf family shares its hatchback body — the
difference is under the bonnet and in the gearbox, not the sheet metal.

## Identity and hardware

- The MR’78 liftback was developed from Fiat's ESV 2000 safety prototype
  (Centro Stile Fiat with FSO's Zbigniew Wattson, Walter de Silva and
  Giorgetto Giugiaro). Series production started 3 May 1978; the 1300 and 1500
  premiered together. The original cars were badged "FSO Polski 1300/1500".
- Front engine, **rear-wheel drive**, Polski Fiat 125p floorpan with a De Dion
  rear axle. The 1300/1500/1500 X use the water-cooled 125p OHV inline-four
  (2 valves per cylinder, Weber carb), heavily revised for the Polonez; the
  2000 uses Fiat's 132-series twin cam (Weber 34 ADF). All four fire
  **1-3-4-2**, so two exhaust pulses per revolution.
- Dimensions: 4,272 × 1,650 × 1,420 mm, wheelbase 2,509 mm, 45 L tank,
  kerb mass ~1,125–1,150 kg. Cd quoted as 0.352 in the 1978 press; 175 SR13
  tires. The scarce 3-door shell (1979–81, ~300 built) had a shorter roof.
- In `CarPhysics` terms: `wheelbase: 2.509`, `wheelRadius: 0.29`,
  `halfTrack: 0.66`, `rearWeight` 0.48–0.49. `cda` is trimmed per variant to
  the published top speed, as for the rest of the roster.

## Engine variants

| Variant | Code | Engine | Power | Torque | Top speed | 0–100 | Gearbox / final |
|---|---|---|---|---|---|---|---|
| Polonez 1300 | BA | 1,295 cc OHV I4, 9:1 | 65 KM (47.8 kW) @ 5,600 | 93.2 Nm @ 3,400 | 140 km/h | 22 s | 4-speed / 4.30 |
| Polonez 1500 | AA | 1,481 cc OHV I4, 9.2:1 | 75 KM (55.2 kW) @ 5,200 | 114.7 Nm @ 3,200 | 145 km/h | 17.5 s | 4-speed / 4.10 |
| Polonez 2000 | — | 1,995 cc **DOHC** I4 (Fiat 132), 9:1 | 112 KM (82.4 kW) @ 5,600 | 157.9 Nm @ 3,000 | 165/175 km/h | 12 s | 5-speed / 4.10 (~) |
| Polonez 1500 X | AB | 1,481 cc OHV I4, 9.2:1 | 82 KM (60.4 kW) @ 5,200 | 113.8–114 Nm @ 3,400 | 150–160 km/h (~155) | 14.5–18 s | 5-speed / 4.30 |

Sources: Polish Wikipedia's engine table (BA / AA / AB / 2000 rows), English
Wikipedia (1978 dual premiere, the 2000's 82 kW / 175 km/h / 12 s and the 1500
X's 4:3 axle), carfolio's 1978 data sheets (1300: 1,125 kg, 140 km/h, 4.30
axle; 1500: 74 PS / 113 Nm), Auta5P (1300 bore and stroke; 1500 X 82 PS @ 5,200,
114 Nm @ 3,400, 155 km/h, 14.5 s), FIA Historic Database homologation 5215 and
the Żuk/Polonez workshop manual (gearset). Game choices: 175 km/h for the 2000
(the English figure), 155 km/h for the 1500 X (Auta5P), and ~1,150 kg for the
heavier twin cam. The low-octane BB / AC versions (60.5 / 70 KM) are not
modelled.

## Gearbox

The documented Polish "Fiat" four-speed: **3.778 / 1.944 / 1.307 / 1.000**.
The optional early five-speed added **0.880** (later 0.803). Reverse is
**3.867** for the 1.3/1.5 boxes (four- and five-speed, FIA homologation 656)
and **3.244** for the 2000's five-speed Fiat box (homologation 657); an older
homologation (5215) quoted 3.526 for a different gearbox version. The 1300
and the 1500 X used a 4.30 final drive; the base 1500 used 4.10. The 2000's
exact axle is not published, so the game uses the contemporary 4.10.
Sources: FIA homologations 5215 / 656 / 657, Żuk/Polonez workshop manual,
carfolio, English Wikipedia (1500 X).

## Paint and sound

- All four variants reuse `PALETTES.polonez` (six period Polish colors). The
  1300/1500 default to `pol-czerwień`, the 2000 to `pol-granat` (state-fleet
  blue) and the 1500 X to `pol-biel`, so they read differently in the studio
  without new paint assets.
- All are carburetted even-firing fours with a geared starter. The 1300 is a
  touch darker and rougher than the 1500, the 1500 X slightly brighter; the
  2000 gets an explicit richer harmonic fingerprint for its DOHC head and the
  highest starter whine of the four.

## Wiring checklist (follows the existing pattern)

1. `src/data/cars.js`: `POLONEZ_1500` keeps model index 7 so saved builds keep
   pointing at the car they saved; `POLONEZ_1300`, `POLONEZ_2000` and
   `POLONEZ_1500_X` are appended at indices 21–23, just before the locked teaser
   at 24, as the README's index rule requires. All are collected in
   `POLONEZ_VARIANTS` and wired to the FSO roster node as `variants`, so the
   build studio's country → brand → model → variant drill-down appears
   automatically.
2. `test/audio.mjs`: firing-rate and starter checks use the new stable ids
   `polonez-1300`, `polonez-1500`, `polonez-2000` and `polonez-1500x`.
3. `README.md`: roster count/table, gearing table, model indices and validation
   figures.
4. Validation: `node test/roster.mjs`, `node test/colors.mjs`,
   `node test/audio.mjs`, `node test/sim.mjs 7` and `21`–`23`, plus a
   `STRAIGHT=1` top-speed run for each index.

Measured in-game (best lap / straight-line top speed): 1500 — 35.92 s / 144.3
km/h (145 published); 1300 — 34.78 s / 139.4 (140); 2000 — 34.38 s / 175.0
(175); 1500 X — 34.87 s / 154.5 (155). All four lap with 0% off-track and no
grinds.

## Engine swaps (implemented)

`src/data/swaps.js` has a third family, `fso-polonez`, based on `POLONEZ_1500`
and using the exact objects in `POLONEZ_VARIANTS` for identity matching. All
four Polonez variants can be driven with any of these five conversions; the
body, four-speed gearbox and FR layout stay stock, while final drive, drag area
and weight bias are retuned. Power/torque are production figures; installed
mass and v-max are game estimates validated in `test/customs.mjs`.

| Swap | Donor | Power | Torque | Redline | Est. v-max |
|---|---|---|---|---|---|
| Rover K 1.8 16V | 18K4F alloy DOHC four | 120 hp @ 5,600 | 168 Nm @ 3,500 | 7,000 | ~180 km/h |
| Opel 2.0 16V | C20XE "Red Top" | 150 hp @ 6,000 | 196 Nm @ 4,000 | 6,800 | ~191 km/h |
| Opel 2.5 V6 | C25XE 60° 24-valve six | 170 hp @ 6,000 | 227 Nm @ 4,200 | 6,500 | ~200 km/h |
| BMW M52 2.8 | M52B28 straight-six | 193 hp @ 5,300 | 280 Nm @ 3,950 | 6,500 | ~215 km/h |
| Mercedes M111 Kompressor | belt-supercharged M111 four | 163 hp @ 5,300 | 230 Nm @ 2,500 | 6,200 | ~192 km/h |

The K-series note is historical rather than fanciful: FSO itself used the 1.4
K-series in the Polonez Caro/Atu. The M111's `sound.supercharged` flag gives it
a crank-speed-linked belt whine with no wastegate or blow-off, unlike the
Golf's turbo swaps. Sources: Wikipedia's Rover K-series engine table and
AROnline; Wikipedia / carfolio for the C20XE and C25XE; BMW M52B28 data and
EngineDNA; the Mercedes-Benz Public Archive SLK 200 Kompressor specification
and Wikipedia's M111 article.
