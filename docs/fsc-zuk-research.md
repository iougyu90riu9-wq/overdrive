# FSC Żuk A-05 / A-13 — research for Overdrive

Status in the game: **implemented** as a six-variant `ZUK_VARIANTS` family in
`src/data/cars.js` under Poland → FSC: A-03, A-05, A-06B, A-07, A-13 and A-13M.
There are three Żuk line-art bodies (`FSC Zuk A-05.png`, `A-07.png` and
`A-13.png`, all 640×480, front facing left, 633 px of ink); the A-06B shares
the A-05 art and the A-03 / A-13M share the A-13 art, the same sprite-sharing
approach as the Beetle, Golf and Land Cruiser families. The A-03 and A-05 use
the Warsaw three-speed and 5.125 axle, the A-06B / A-07 / A-13M the four-speed
and 5.125 axle, and the A-13 the four-speed with the 4.777 axle. The A-03,
A-13 and A-13M take the camping tent (`Assets/tuning/FSC Zuk tent.png`, CAMP
tuning slot).
`npm run zuk` validates the family.

## Identity and hardware

- Light commercial vehicle built by **Fabryka Samochodów Ciężarowych** in
  Lublin, Poland, from 1959 to 1998. Roughly **587,500** were made (the last
  serial is usually quoted as 587,818).
- Derived from the **FSO Warszawa**, itself a licence-built descendant of the
  GAZ-M20 Pobeda. The Żuk kept the Warszawa's four-cylinder engines, gearbox,
  clutch, rear axle and front suspension, but rode on its **own ladder frame**
  with a separate body.
- **Front engine, rear-wheel drive**; independent front suspension, live rear
  axle on leaf springs, drum brakes.
- Dimensions vary by body: **wheelbase 2,700 mm**, length about
  4,310–4,450 mm, width 1,820–1,875 mm, height about 2,180–2,300 mm, 55 L tank.
  Kerb mass about 1,340–1,400 kg with an 850 kg payload.
- The A-05 was the first serial van variant, shown at the 34th Poznań Fair in
  1965 and produced from 1966: right-side front-hinged door, two-piece rear
  doors, flat load floor.

## Variant family (not all modelled)

A-03 pickup · **A-05 van** · A-06 facelifted van · A-07 "towos" (cargo-passenger) ·
A-09 / A-11 flatbeds · **A-13 furgon** · A-14 / A-15 / A-151 fire engines ·
A-16 crew cab · A-18 minibus. The game models A-03, A-05, A-06B, A-07, A-13M
and A-13: the three cab generations, both gearboxes and the towos.

## A-03, A-13M and A-06B in detail

The suffix letters are cab generations, not separate model lines: **M** from
January 1973 ("modernizacja", e.g. A-13M), **B** from August 1975 (e.g. A-06B),
**C** later. The same pickup body therefore appears as A-03 → A-03M → A-13M →
A-13B, and the van as A-05 → A-05M/A-06M → A-06B.

### A-03 / A-03M — the original pickup (1959–1975)

- Prototype finished in 1957, shown at the Poznań Fair in 1958; 50 information-
  series cars built in Q4 1958, serial production from 1959.
- All-metal pickup with a steel cargo box, dropping tailgate and optional
  canvas tilt; two-seat cab with rear-hinged doors.
- **M-20 flathead petrol I4**, 2,120 cc, 38.2 kW / 52 hp at 3,600 rpm.
- **3-speed** gearbox, **5.125** axle, 6.00-16 tires on 4.00-16 rims.
- 4,310 mm long, **2,700 mm wheelbase**, 4 m² cargo floor, 1,420 mm cargo
  height under the tilt. **1,340 kg kerb, 900 kg payload, 2,450 kg gross**.
- About **90 km/h** and 14 L/100 km. The A-03M in the 1974 manual still used
  the M-20 and the modernized M cab.

### A-13M — the modernized pickup (1973–1975)

- Pickup version of the 1973 M cab, powered by the **S-21** OHV 2,120 cc:
  70 KM DIN (77 KM SAE) at 4,000 rpm, 15 kGm (147 Nm) at 2,500 rpm.
- **3- or 4-speed** gearbox. Four-speed ratios 3.7528 / 2.372 / 1.482 / 1.000,
  reverse 3.7528; **5.125** axle (41:8).
- 4,330 × 1,820 × 2,240 mm; cargo box 2,475 × 1,620 mm; wheelbase 2,700 mm,
  track 1,368 / 1,375 mm, turning circle 12.6 m.
- **1,425 kg kerb, 1,000 kg payload, 2,500 kg gross** (1976 manual, A-13B).
- The M cab brought a new front wall, a wide hinged top cover, two heaters,
  a higher windscreen and a floor gear lever. In August 1975 the designation
  changed to **A-13B**; late A-13s received the 4.777 axle and the 4C90 diesel.

### A-06B — the B-series van (1975–1990s)

- Panel van (furgon) of the B generation, S-21 petrol four.
- 4,330 × 1,820 × **2,200 mm**; cargo box 2,475 × 1,620 mm, **5.73 m³**;
  wheelbase 2,700 mm.
- **1,525 kg kerb, 900 kg payload, 2,500 kg gross** in 1976. The 1994 manual
  lists the A06 furgon at 1,470 kg / 1,030 kg payload (petrol) and 1,560 kg /
  940 kg (4C90 diesel).
- 4-speed or 3-speed box, **5.125** axle (later 4.777), **95 km/h** and about
  14 L/100 km (1976 manual).
- The same body carried the A-07 towos, A-15/A-151 fire engines and A-18
  minibus, and stayed in the 1994 catalogue alongside the A-13.2.

### A-07 "towos" — the cargo-passenger van (1970–1990s)

- **"Towos" = towarowo-osobowy** (cargo-passenger): the furgon body with two
  extra windows in the left wall and two folding benches in the cargo
  compartment. Seven seats total — driver, front passenger and five on the
  benches. The benches fold flat against the walls for cargo.
- Introduced in **1970** on the A-05/A-06 van body with the S-21 engine; the
  M cab version was the **A-07M** (1973–75) and the B version the **A-07B**
  (from August 1975).
- S-21 OHV 2,120 cc: 70 KM DIN / 77 KM SAE at 4,000, 15 kGm (147 Nm) at 2,500.
- **4-speed** gearbox (3-speed also listed), **5.125** axle in the B era;
  late cars used the 4.777 axle and the 4C90 diesel.
- 4,330 × 1,820 × **2,220 mm**; cargo box 2,475 × 1,620 mm, **5.08 m³**
  (slightly less than the van because of the seats); wheelbase 2,700 mm.
- **1,550 kg kerb, 850 kg payload, 2,500 kg gross** (1976 manual). The 1974
  press figures are 875 kg cargo, or 6 people + 425 kg. The 1994 manual lists
  the A07 towos at 1,550 kg / 950 kg payload (S-21) and 1,610 kg / 890 kg
  (4C90).
- **95 km/h** and about 14 L/100 km in the B era.
- The 1994 catalogue lists several towos derivatives: A07 (standard),
  A072 (brigade version), A073 (power-utility emergency), A074/A075 and the
  **A0701 Lux** with a folding sofa instead of the benches.

## Engine swaps in the game

The `fsc-zuk` swap family (base A-05) offers seven researched conversions;
installed mass, final drive, drag area and top speed are game estimates, while
power, torque and displacement are production figures. `npm run customs`
validates them.

| Swap | Engine | Power / torque | Source |
|---|---|---|---|
| Andoria 4C90 | 2,417 cc SOHC diesel I4 | 70 KM @ 4,200 / 146 Nm @ 2,500 | FSC Lublin 1994 manual · Andoria data |
| Andoria 4CT90 | 2,417 cc turbo SOHC diesel I4 | 90 KM @ 4,100 / 195 Nm @ 2,500 | FS Lublin engine table · 4CT90 manual |
| FSO 1.5 | 1,481 cc OHV petrol I4 | 75 KM @ 5,200 / 114 Nm @ 3,400 | FIA homologation 5215 · Polonez AA table |
| FSO 2.0 | 1,995 cc DOHC petrol I4 (Fiat twin cam) | 112 KM @ 5,600 / 158 Nm @ 3,000 | FSO Polonez 2000 data |
| Peugeot XUD9TE | 1,905 cc turbo SOHC diesel I4 | 92 hp / 196 Nm | ukzuk.com XUD conversion · PSA XUD data |
| BMW M52B20 | 1,991 cc DOHC inline-six | 150 hp @ 5,900 / 190 Nm @ 4,200 | EngineDNA · bimmerarchive |
| BMW M62B44 | 4,398 cc DOHC V8 | 286 hp @ 5,700 / 420 Nm @ 3,900 | Wikipedia BMW M62 · BMW Classic |

The 4C90 is the factory diesel, the 4CT90 its Lublin 3 turbo evolution, and the
FSO fours are the natural Polish parts-bin swaps. The XUD9TE is a documented
real-world Żuk conversion from the UK owner community. Because the family is
based on the A-05, every swap keeps the three-speed gearbox; the diesels are
torquey but slow, the 2.0 twin cam is the quick petrol four and the M62 V8 is
the outright monster.

### Notes and conflicts

- Kerb masses differ by source and body: 1,340 kg for the early A-03 pickup,
  1,425 kg for the A-13B pickup, 1,525 kg for the 1976 A-06B van and
  1,470–1,560 kg for the 1990s A06 furgon depending on engine.
- A-03 top speed is quoted as 90 km/h; the S-21 range is quoted at 95 km/h.
- The M and B dates come from the archived polskie-auta.pl history; the
  manuals confirm which variants existed in 1974, 1976 and 1994.
- Sources: FSC Lublin owner's manuals 1974, 1976 and 1994; polskie-auta.pl;
  Polish and English Wikipedia; archive.org FSC Żuk document collection.

## Powertrains

| Variant | Engine | Displacement | Power | Torque | Top speed | Gearbox / final |
|---|---|---|---|---|---|---|
| A-05 | S-21 OHV petrol I4 | 2,120 cc | 51.5 kW / 70 KM @ 4000 | ~150 Nm @ 2500 | 95 km/h | 3-speed / 5.125 |
| A-13 | 4C90 SOHC diesel I4 | 2,417 cc | 51.5 kW / 70 KM @ 3000 | ~146 Nm @ 2500 | ~90 km/h | 4-speed / 4.777 |

Notes:

- The earliest Żuks used the flathead **M-20** (2,120 cc, ~50 hp, ~122 Nm).
  From 1966 the OHV **S-21** raised output to about 70 hp. The game's A-05 uses
  the S-21 because it is the engine the A-05 entered series production with.
- The **4C90** Andoria diesel arrived in 1988. It is the engine of the final
  A13.2 documented by the 1994 owner's manual: glow plugs, compression knock,
  no choke or flood, and the familiar diesel rattle.
- Torque figures are estimated from the published power; rpm points are
  approximate. The 1976 manual gives **95 km/h** for the petrol vans. No top
  speed for the diesel is published in the 1994 manual, so ~90 km/h is used.

## Gearing (documented)

From the FSC Lublin owner's manuals (1976 and 1994 editions):

| Box | 1st | 2nd | 3rd | 4th | Reverse | Axle |
|---|---|---|---|---|---|---|
| 3-speed (early A-05) | 3.115 | 1.772 | 1.000 | — | 3.7388 | **5.125** (41:8) |
| 4-speed (A-06 / A-13, 1976) | 3.752 | 2.372 | 1.482 | 1.000 | 3.7528 | **5.125** (41:8) |
| 4-speed (A13.2, 1994) | 3.752 | 2.372 | 1.482 | 1.000 | 3.752 | **4.777** (43:9) |

The game applies the 5.125 axle to the A-05 and the 4.777 axle to the A-13.
The rear axle is a hypoid bevel; the 1976 manual also lists a worm-and-double-
roller steering box (18.2:1). The A-13 gearbox is synchronised on every gear;
the early three-speed is the Warsaw box with synchromesh on the upper gears.

## Paint

Factory colours are documented by Polish owners and brochures rather than a
published chip chart. The common ones:

| Code / name | Meaning | Game id |
|---|---|---|
| L-10A | zieleń groszkowa (pea green) — the most common 1990s colour | `zuk-groszek` |
| L-45 | błękit oceaniczny (ocean blue) | `zuk-ocean` |
| L-64 | zieleń stepowa (steppe green) | `zuk-stepowy` |
| F-208 | orange / yellow | `zuk-pomarancz` |
| — | cream / white | `zuk-krem` |
| — | red | `zuk-czerwony` |
| — | grey | `zuk-szary` |

Owners also report white, blue, green, red and yellow vans; the Kobyłka plant
later painted orange, yellow, blue, turquoise, lime green and red. The hexes in
`PAINT_COLORS` are matched to period photographs, **not** to paint-code chips,
and are cosmetic only.

## Sources and conflicts

- FSC Lublin, *Instrukcja obsługi samochodu Żuk* (1976) and the 1994 edition
  (S-21 and 4C90), via archive.org: gear ratios, axles, dimensions, 95 km/h.
- Polish and English Wikipedia, FSC Żuk articles: production dates, total
  output, engine history, variant list.
- Archived polskie-auta.pl Żuk history: body variants and the Warszawa lineage.
- technicalparameters.eu / FSC Żuk: dimensions and engine figures.

Conflicts worth noting: sources quote different curb masses (about
1,280–1,400 kg depending on body and equipment), and no period source gives a
diesel top speed. The game uses 1,340 kg (A-05) and 1,400 kg (A-13), with the
diesel's ~90 km/h marked as an estimate. Body-code production years are also
fuzzy because FSC updated the A-05 to the A-06 without a clean model-year
break; the game's ranges are approximate.

## What the game marks as estimated (`~`)

Torque values and rpm points, drag areas, wheel radius, half-track, centre-of-
gravity height, and the diesel top speed. The gear ratios and both axle ratios
are documented and are asserted by `test/zuk.mjs`.
