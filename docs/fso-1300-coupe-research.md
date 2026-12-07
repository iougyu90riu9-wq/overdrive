# FSO 1300 Coupé / Polski Fiat 1100 Coupé (1974) — research for Overdrive

Status in the game: **implemented** as the `FSO_1300_VARIANTS` family in
`src/data/cars.js`, under Poland → FSO, using `FSO 1300 Coupe.png`
(640×480 line art, measured ink width 608 px) and the Polonez (FSO) paint
palette, defaulting to the documented L53 "Zielono-żółty".

## Identity

- **FSO 1300 Coupé** / **Polski Fiat 1100 Coupé**, a one-off sports-car
  prototype built by **FSO** in Warsaw in **1973–74** and shown in **1974** at
  the **"Warszawa XXX"** exhibition (30 years of the PRL).
- **Body design: Zbigniew Wattson**; technical realisation led by
  **Stanisław Łukaszewicz** (per the Polish Wikipedia articles).
- Nicknamed the **"Polish Lotus Esprit"** (also compared to the Lancia Beta
  and to Giugiaro's 1972 M70 study, which became the Esprit in 1976).
- English-language posts sometimes credit **Bertone** or **Giugiaro**. Both
  Polish Wikipedia and the period article name Wattson, an FSO stylist who
  worked at Fiat's Centro Stile in Turin. The wedge shape is the influence,
  not the authorship.
- Never produced; the only prototype was scrapped a few years later.
- Not to be confused with the earlier **Polski Fiat 125p Coupé 2+2 1500**
  (1971), a front-engine rear-drive study on the stock 125p floorpan, also
  styled by Wattson — implemented separately; see
  `docs/polski-fiat-125p-coupe-research.md`.

## Technical data (contemporary source)

From Zdzisław Podbielski's article in **Młody Technik 1/1975**, reproduced on
fiat128.e.pl (the same magazine issue that named the car in 11/1974):

| Item | Value |
|---|---|
| Body | unitary steel, 2-door, 2+2 |
| Layout | transverse engine **behind the cabin**, RWD (mid-engine) |
| Engine | 4-stroke inline-4, Fiat 128
| Bore × stroke / displacement | 80 × 55.5 mm / **1,116 cm³** |
| Max power | **55 KM (DIN) @ 6,000 rpm** |
| Compression | 8.8:1 |
| Gearbox | **4-speed, synchronized**, floor lever |
| Front suspension | wishbones, coil springs, telescopic shocks, anti-roll bar |
| Rear suspension | MacPherson struts, coil springs, diagonal wishbones |
| Brakes | hydraulic **discs front and rear**, mechanical handbrake on the rear |
| Tyres | **165 SR13** |
| Kerb mass | **~900 kg** |
| Top speed | **140 km/h** |
| Fuel use | ~8 l/100 km |
| Fuel tank | 38 l (Motofaktor) |

Other documented details:

- Fiat 128 Rally drivetrain (complete engine, clutch, gearbox, final drive)
  was fitted at the rear; radiator at the front, linked by long coolant pipes
  through the central tunnel (Motofaktor). Fuel tank behind the rear wall of
  the cabin, mounted vertically (38 l).
- Pop-up headlights. **Disputed operation:** Młody Technik (1975) says they
  were electrically controlled from the driver's seat; Motofaktor (2023) says
  the prototype used a manual lever mechanism, with electric motors planned.
- Single central windshield wiper; Dermatol-covered roof; rubber-plastic side
  protection strips in the bumpers.
- Steering wheel and wheels from the Fiat X1/9, gauges from the Fiat 128,
  doors handles from the Fiat 132, various controls from the 125p.

## Source discrepancies

1. **Engine: 1.1 or 1.3?** The contemporary road test (MT 1/1975) describes
   1,116 cm³ / 55 KM. FSO historian **Andrzej Glajzer** (Automobilista
   11/2011; Motofaktor 2023) describes the 1,290 cc Fiat 128 Rally engine,
   quoting **67 KM** (DIN). Polish Wikipedia lists both (1,116 cm³ 56 KM or
   1,290 cm³ 75 KM). The SRT article says the chief constructor confirmed
   the 1300. Both variants are offered in the game.
2. **Power rating:** 55 KM DIN (1100), 67 KM DIN (Motofaktor) and 75 KM
   (Polish sources / Wikipedia) differ by rating convention (DIN vs SAE
   gross). The game uses 56 and 75 KM to match the Polish source figures.
3. **Floor pan:** fiat128.e.pl says it came from the Zastava 1100; Motofaktor
   says it was designed from scratch.
4. **Headlight operation:** electric (MT 1975) vs manual (Motofaktor 2023).
5. **Overall dimensions:** not published. Only the 2,200 mm wheelbase,
   ~900 kg and 2+2 seating are documented.

## Colours

- The prototype was **bright yellow-green** ("jaskrawo zielono-żółty"),
  called **"kanarkowe"** (canary) by Glajzer and described as yellow-green
  elsewhere. FSO's own chart has an **L53 "Zielono-żółty"** (Green-Yellow)
  enamel, so the game uses that name for the L53 screen approximation
  `0xd9d63b` in the Polonez palette.
- The roof was covered with **Dermatoid**, so it reads darker than the body.

## As implemented

| Field | 1100 | 1300 | Confidence |
|---|---|---|---|
| `hp` | 56 @ 6,000 | 75 @ 6,000 | documented (rating conventions differ) |
| `torque` | 78 Nm @ 3,200 | 88 Nm @ 3,600 | estimate — no published torque |
| `mass` | 900 kg | 900 kg | documented (~) |
| `wheelbase` | 2.2 m | 2.2 m | documented |
| `halfTrack` | 0.655 m | 0.655 m | estimate from Fiat 128 track |
| `wheelRadius` | 0.29 m | 0.29 m | documented tyres (165 SR13) |
| `rearWeight` | 0.58 | 0.58 | estimate (mid-engine) |
| `gears` / `finalDrive` | Fiat 128 4-speed, 4.30 | Fiat 128 Rally, 4.08 | gearbox documented; 1100 axle estimated |
| `cda` | 0.81 → 139.6 km/h | 1.00 → 140.0 km/h | tuned to the documented 140 |
| `length` | 3.8 m | 3.8 m | estimate — no published length |
| `redline` | 6,300 rpm | 6,500 rpm | estimate |
| `defaultColor` | L53 | L53 | documented car colour |

## Wiring

`cars.js` (`FSO_1300_BODY`, `FSO_1100_COUPE`, `FSO_1300_COUPE`,
`FSO_1300_VARIANTS`, `MODELS`, `ROSTER`, `PAINT_COLORS`,
`PALETTES.polonez`), `PreloadScene` (`fso-1300` ← `FSO 1300 Coupe.png`),
`roofs.js` (both variant ids), `career.js` prices, README roster table.
Validated with `roster`, `colors`, `roofs`, `career`, `audio`, `builds`,
`mods`, `customs`, `tuning`, `car-setups`, `mechanics`, `delivery` and
`jobs`, plus `sim 65/66` (2 laps each, 0% off-track; `STRAIGHT=1` gives
139.6 / 140.0 km/h against the published 140).

## Sources

- Polish Wikipedia: <https://pl.wikipedia.org/wiki/FSO_1300_Coupé>
- Zbigniew Wattson: <https://pl.wikipedia.org/wiki/Zbigniew_Wattson>
- fiat128.e.pl, reprint of Młody Technik 1/1975: <http://www.fiat128.e.pl/fiat128polskifiat1100.htm>
- Motofaktor (Andrzej Glajzer, 2023): <https://motofaktor.pl/bardzo-szybkie-coupe-z-zeranskiego-fso>
- SRT article: <https://srt.art.blog/2020/11/24/fso-1300-coupe-1974>
- The Autopian: <https://www.theautopian.com/that-time-a-polish-carmaker-made-the-lotus-esprit-before-lotus-did-sort-of/>
- Wikimedia Commons photo (Młody Technik 11/1974): <https://commons.wikimedia.org/wiki/File:FSO_1300_Coupe,_1974.jpg>
