# FSO Ogar (1977) — research for Overdrive

Status in the game: **implemented** as `FSO_OGAR` (`ogar-ls`) in
`src/data/cars.js`, under Poland → FSO, using `FSO Ogar.png` (640×480 line
art, measured ink width 633 px) and the Polonez paint palette. There is one
variant only: the sole 1977 prototype. Gearbox and final-drive figures are the
125p fallback described below; `cda` is trimmed so the sim reaches 154.7 km/h
against the published 155.

## Identity

- **FSO Ogar LS** (also written **Ogar 1500 LS**; Auta5P lists it as
  **Ogar 1500 SL**), the only prototype built by **FSO** in Warsaw in
  **1977**, designed by **Cezary Nawrot**.
- Polish concept sports car, 3-door coupé (Auta5P calls the body a
  hatchback), **4 seats**, rear-wheel drive.
- Based on the **Polski Fiat 125p**: floorpan, drivetrain, suspension and
  braking system were carried over. Polish Wikipedia's infobox lists the
  **FSO Polonez Coupé** as its successor.
- The body is a **fiberglass and epoxy-resin laminate** with **electrically
  retractable headlights**, light-alloy wheels, large protruding bumpers and
  front/rear fender marker lamps added for **US Department of Transportation**
  compliance.
- The interior had four soft, comfortable (not very sporty) seats, reached
  through three doors; the gear lever sits on the floor between the seats.
- The prototype covered **over 70,000 km** and was well received, but never
  entered production: the **Polonez** was further advanced and more
  functional, and there was no justification for a sports car in Poland.

## Technical data (documented)

| Item | Value |
|---|---|
| Engine type | 115C.076/56, four-stroke carburettor (Weber), OHV inline-4, 2 valves/cyl |
| Displacement | 1,481 cc; bore 77.0 mm × stroke 79.5 mm; compression 9.5:1 |
| Max power | 82 hp / 82 PS / 60 kW @ 5,400 rpm |
| Max torque | 115 Nm @ 3,400 rpm (Auta5P only) |
| Transmission | 4-speed manual + reverse, dry single-disc clutch, floor lever |
| Drive | Rear-wheel drive |
| Dimensions | 4,455 × 1,630 × 1,320 mm |
| Wheelbase | 2,506 mm |
| Tracks | Front 1,298 mm / rear 1,275 mm |
| Kerb mass | ~900 kg |
| Tyres / wheels | English Wikipedia: 5.60 SR-13 / 4½J×13 · Polish Wikipedia: 165 SR-13 / 5J×13 |
| Battery | 12 V, 48 Ah |
| Top speed | ~155 km/h |
| Fuel consumption | ~7–10 l/100 km |
| 0–100 km/h | Not documented |

Suspension:

- **Front:** independent, upper and lower triangular wishbones, coil springs,
  telescopic shock absorbers, anti-roll bar, reaction bars.
- **Rear:** rigid axle, two longitudinal double-leaf springs, telescopic
  shock absorbers, reaction bars.

## Survival and location

- Text on both Wikipedias and Classicocar says the only Ogar is in the
  **Automotive Museum in Warsaw**.
- Wikimedia Commons photos of the car (front, rear, wheel, interior shots)
  were taken at the **Museum in Chlewiska**; at least some date from
  **Classic Moto Show 2015**. The car may have moved, or one of the claims is
  out of date.
- The **body cast** is at the Faculty of Mechanical Engineering, **Military
  University of Technology (WAT)**.

## Source discrepancies to resolve

1. **Model name:** `Ogar LS` / `Ogar 1500 LS` vs Auta5P's `Ogar 1500 SL`.
   Commons and both Wikipedia language versions use **LS**.
2. **Mileage:** English Wikipedia says "over 70,000 miles", Polish Wikipedia
   says "over 70,000 km". The Polish source (Auto Świat, 2006) is the likely
   original; the English figure looks like a translation error.
3. **Tyres:** 5.60 SR-13 on 4½J×13 (English) vs 165 SR-13 on 5J×13 (Polish).
   These are not equivalent sizes, so one table is wrong.
4. **Body style:** coupé (official/Wikipedia) vs hatchback (Auta5P).
5. **Location:** Warsaw museum (text) vs Chlewiska museum (photo captions).
6. **Torque:** 115 Nm comes only from Auta5P; the primary Polish sources do
   not quote it.
7. **Gear ratios and final drive:** not published for the Ogar. The car used
   125p running gear, so 125p figures are the only defensible fallback.

## As implemented

| Field | Value | Confidence |
|---|---|---|
| `drive` | `'rwd'` | documented |
| `mass` | 900 kg | documented (~) |
| `wheelbase` | 2.506 m | documented |
| `halfTrack` | 0.643 m (mean of the two tracks) | derived |
| `wheelRadius` | 0.29 m (13 in wheel) | estimate |
| `rearWeight` | 0.52 | estimate (front engine, RWD) |
| `hp` | 82 @ 5,400 rpm | documented |
| `torque` | 115 Nm @ 3,400 rpm | single source |
| `redline` | 5,800 rpm | estimate |
| `gears` / `finalDrive` | 125p four-speed (3.778 / 1.944 / 1.307 / 1.0), 4.00 | fallback, not Ogar-specific |
| `cda` | 0.842 → 154.7 km/h | tuned to the documented 155 |

- **Sound:** carburetted OHV four with two exhaust pulses per revolution and
  a direct-drive starter, matching 125p practice. The Ogar's firing order and
  starter type are not documented.
- **Paint:** factory colour is not documented; the car reuses the Polonez FSO
  palette with red as the default.
- **Wiring:** `cars.js` (`FSO_OGAR`), `MODELS` (appended before the locked
  teaser), `ROSTER` under FSO, `PreloadScene` (`ogar` ← `FSO Ogar.png`),
  `roofs.js` (`ogar-ls`), `career.js` price, README roster table. Validated
  with `roster`, `colors`, `roofs`, `career`, `audio`, `builds`, `mods`,
  `customs`, `tuning`, `car-setups`, `mechanics`, `delivery`, `jobs` and
  `sim 64` (`STRAIGHT=1` top speed 154.7 km/h; 2 laps, 0% off-track).

## Sources

- English Wikipedia: <https://en.wikipedia.org/wiki/FSO_Ogar>
- Polish Wikipedia: <https://pl.wikipedia.org/wiki/FSO_Ogar>
- Auta5P specification page: <https://auta5p.eu/lang/en/katalog/auto.php?idf=FSO-Ogar-1500-SL-27259>
- Wikimedia Commons category: <https://commons.wikimedia.org/wiki/Category:FSO_Ogar_LS>
- Story Cars article: <https://story-cars.com/1977-fso-ogar-1500-ls-prototype>
- Classicocar, "The most interesting FSO vehicles which did not go on the
  roads": <https://classicocar.com/the-most-interesting-fso-vehicles-which-did-not-go-on-the-roads>
- Primary references cited by Wikipedia: Auto Świat (2006), *Auto-Moto PRL*
  (Zakrzewski, 2010), *Historia Konstrukcji Samochodów FSO* (Górski, 2006).
