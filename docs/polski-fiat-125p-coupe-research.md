# Polski Fiat 125p Coupé 1500 (1971) — research for Overdrive

Status in the game: **implemented** as `FSO_125P_COUPE` in `src/data/cars.js`,
under Poland → FSO, using `Polski Fiat 125 Coupe.png` (640×480 line art,
measured ink width 615 px) and a dedicated `pf125p` palette defaulting to
`pf-braz`, a screen approximation of the documented brown steel prototype.

This is **not** the same car as the 1974 wedge `FSO_1300_VARIANTS` family
("Polski Fiat 1100 Coupé" / "FSO 1300 Coupé" — transverse mid-engine, Fiat 128
power). The 1971 car is a front-engine, rear-drive 2+2 on the stock 125p
floorpan. Both were styled by Zbigniew Wattson.

## Identity

- **Polski Fiat 125p Coupé 2+2 1500**, a one-off sports-car study built by
  **FSO** in Warsaw and first shown publicly in **May 1971** (some FSO
  chronologies simply date the prototype to 1971; the original target show
  was the June Poznań fair).
- Body and interior design: **Zbigniew Watson / Wattson** (both spellings
  appear in the sources). He had worked at Fiat Centro Stile in Turin and
  later styled the 1974 1300 Coupé and parts of the Polonez.
- The body was a fibreglass/plastic 2+2 shell on the **unmodified** Polski
  Fiat 125p floorpan — same wheelbase, suspension pick-up points and running
  gear. A second steel-bodied prototype was painted brown.
- **Never produced.** Two prototypes are reported; the surviving incomplete
  plastic one (no engine or gearbox) is displayed at the **Muzeum Techniki /
  Narodowe Muzeum Motoryzacji branch in Chlewiska**.

## Contemporary specification

From Motofaktor's FSO-archive-based feature (Andrzej Glajzer, 2022) and the
Polish / French Wikipedia articles:

| Item | Value |
|---|---|
| Body | 4-seat 2-door coupé 2+2, plastic body on the standard 125p floorpan |
| Engine | 115C.076, 1,481 cm³ OHV inline-four, **two downdraft carburettors** |
| Power | **90 KM @ 6,500 rpm** |
| Gearbox / drive | 4-speed manual, rear-wheel drive |
| Final drive | **10:4 (4.10)** hypoid live rear axle |
| Front suspension | transverse wishbones, coil springs, telescopic dampers |
| Rear suspension | rigid axle, semi-elliptic leaf springs, telescopic dampers |
| Brakes / steering | four-wheel discs with servo; worm-and-roller steering |
| Wheels / tyres | alloy 5J × 13; 185/70 SB 13 (fr-wiki/Motofaktor), 175 SR-13 Michelin ZX (pl-wiki) |
| Dimensions | 4,300 × 1,780 × 1,320 mm; wheelbase **2,505 mm** |
| Tracks | front 1,298 / rear 1,275 mm (Motofaktor); 1,315 / 1,291 mm (pl-wiki) |
| Kerb mass | **990 kg** (20 kg less than a standard 125p) |
| Top speed | **~170 km/h** |

Design and road-test details:

- Smaller, reshaped steering wheel, wider tyres and a more powerful engine
  than the saloon. Access to the cramped rear bench was by tipping the front
  seats; the boot was large for the class but its lid hinged downwards with
  the tail lamps, obstructing loading.
- Ahead-of-its-time cabin: front seats with integrated headrests, a smooth
  sloping dashboard with the oddment shelf *below* it (a passive-safety
  feature), a sloping centre console with a floor gear lever, and the
  ignition switch on the right. Single windscreen wiper.
- No bumpers at all — reportedly the first Polish walking prototype without
  them. The styling cues were the rising Kamm tail, a low nose that exposed
  the front suspension, thin raked aluminium B-pillars and large glass areas.
- Period test criticisms: noisy cabin, excessive body roll, wind sensitivity,
  poor rear visibility and a high rear-seat cushion. No crash or full road
  test programme was carried out. A 1969 Ghia Lancia Fulvia 1600 HF
  Competizione study is sometimes cited as a styling inspiration.

## Source discrepancies

1. **Designer's name:** Watson vs Wattson — the same FSO stylist.
2. **Tyres:** 185/70 SB13 vs 175 SR-13 Michelin ZX; the game uses the larger
   185/70 (wheel radius 0.295 m) from Motofaktor.
3. **Track widths:** 1,298/1,275 mm vs 1,315/1,291 mm; the game uses the mean
   of the first pair, as for the Ogar.
4. **Prototype count:** Wikipedia describes the single surviving car;
   Motofaktor reports two bodies (plastic and steel).
5. **Presentation:** May 1971 public showing vs the June 1971 Poznań fair
   target in the development account.
6. **Name:** "Coupé 2+2" is a marketing label — the car had four full-size
   seats, not a strict two-seat coupé.

## Colour

The steel prototype was brown; no factory paint code has survived. The
plastic prototype's finish is not documented consistently in the sources.
The game adds one colour, `pf-braz` (`0x7a5230`), as a screen approximation,
and keeps five contemporary FSO hues in the same `pf125p` palette.

## As implemented

| Field | Value | Confidence |
|---|---|---|
| `hp` | 90 @ 6,500 | documented |
| `torque` | 120 Nm @ 4,000 | estimate — no published torque |
| `mass` | 990 kg | documented |
| `wheelbase` | 2.505 m | documented |
| `halfTrack` | 0.643 m | mean of 1,298 / 1,275 mm |
| `wheelRadius` | 0.295 m | 185/70 SB 13 |
| `rearWeight` | 0.53 | estimate (front-engine RWD) |
| `gears` / `finalDrive` | 3.778 / 1.944 / 1.307 / 1.000, 4.10 | axle documented; ratios use the 125p/Polonez four-speed |
| `cda` | 0.795 → 170.1 km/h | trimmed to the published 170 km/h |
| `redline` | 6,800 rpm | estimate |
| `defaultColor` | `pf-braz` | steel prototype's brown |
| `spriteWidthPx` | 615 | measured ink width |

## Wiring

`src/data/cars.js` (`FSO_125P_COUPE`, `MODELS`, `ROSTER`,
`PAINT_COLORS.pf-braz`, `PALETTES.pf125p`), `src/scenes/PreloadScene`
(`fso-125p-coupe` ← `Polski Fiat 125 Coupe.png`), `src/data/roofs.js`,
`src/data/career.js` (price), `README.md` roster, and
`test/pf-125p-coupe.mjs`. Validated with the whole `package.json` test suite
plus the dedicated test: `sim 67` completes two laps with 0% off-track and no
gear grinds; `STRAIGHT=1 sim 67` gives 170.1 km/h against the published 170.

## Sources

- Polish Wikipedia: <https://pl.wikipedia.org/wiki/Polski_Fiat_125p_Coup%C3%A9>
- French Wikipedia: <https://fr.wikipedia.org/wiki/Polski_Fiat_125p_Coup%C3%A9>
- Motofaktor, Andrzej Glajzer (2022): <https://motofaktor.pl/polski-fiat-125p-coupe-1500-spokojnie-to-tylko-studium>
- FSO Autoklub chronology (archived): <https://web.archive.org/web/20081222141233/http://www.fsoautoklub.pl/index.php?option=com_content&task=view&id=106&Itemid=120>
- Wikimedia Commons photo of the Chlewiska survivor: <https://commons.wikimedia.org/wiki/File:Polski_Fiat_125p_Coupe_-_Muzeum_w_Chlewiskach.jpg>
- Automobile Catalog: <https://www.automobile-catalog.com/make/polski_fiat/125_p_coupe/125_p_coupe/1971.html>
- Autogen spec sheet: <https://autogen.pl/car-1361-polski-fiat-125p-coupe.html>
