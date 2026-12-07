# FSC Star 25 / Star 27 — research for Overdrive

Status in the game: **implemented** as a two-variant `STAR_VARIANTS` family in
`src/data/cars.js` (FSC Star 25 and Star 27) under Poland → FSC, indices 50 and
51. Both variants share the `star-25` sprite (`FSC Star 25.png`, cab + chassis
on a 640×480 canvas) because the real trucks were externally identical apart
from the grille badge. `Assets/FSC Star 25 flatbed.png` is a selectable body
overlay in the BOLT-ON PARTS tab (`TUNING_PARTS.flatbed`), drawn by the same
part-sprite path as the Fiat bolt-ons. The Star 27 is the game's second diesel
after the BJ40: `diesel: true` gives it glow plugs, compression knock, no
choke/flood and soot on cold catch. `npm run star` validates the family.

## Identity and hardware

- Medium-duty lorry built by **Fabryka Samochodów Ciężarowych "Star"** in
  Starachowice, Poland. The Star 25 was presented as a prototype in 1956 and
  entered series production in 1960; the diesel Star 27 joined it in July 1962.
  Both ran to 1971 per the encyclopedias — the archived *polskie-auta.pl*
  history instead dates the end of 25/27 production to 1968, so the years are
  marked with that caveat.
- **Front engine, rear-wheel drive**, pressed-steel ladder frame, rigid front
  axle on semi-elliptic leaf springs, live rear axle with auxiliary leaves.
  Both use a 5-speed **unsynchronized** manual box — the same crunchy shifting
  rule as the early 126 / Syrena / Beetle cars applies.
- Dimensions: 5,920 × 2,200 × 2,240 mm, wheelbase 3,000 mm, 2 seats. Kerb mass
  3,425 kg (25) and 3,635 kg (27). Long-wheelbase "L" and semi-trailer "C"
  versions existed (3,850 and 2,500 mm respectively) and are not modelled.
- The 25 and 27 shared the N20 / N23 cab (N20.1 from 1964). Period sources say
  the two were distinguishable externally **only by the badge on the grille** —
  the reason a single sprite is defensible for both variants.
- Star 25 derivatives carried everything from tippers and refuse trucks to
  fire engines and crane bodies; the flatbed overlay fits that world, and the
  port already has a `TRUCK PARKING` zone (`src/data/port.js`).

## Powertrains

| Variant | Code | Engine | Power | Torque | Top speed | Gearbox / final |
|---|---|---|---|---|---|---|
| Star 25 | S472 | 4,196 cc petrol inline-six | 69.8 kW / 95 KM | ~240 Nm (~) | 72 km/h | 5-speed / 7.17 |
| Star 27 | S53 | 5,650 cc indirect-injection diesel inline-six | 73.6 kW / 100 KM planned, ~90 KM measured | ~250 Nm (~) | 72 km/h (~, see note) | 5-speed / ~7.17 |

Notes on the numbers:

- Polish Wikipedia gives 4,196 cc and 95 KM for the S472, 87.5 KM for the
  detuned, low-compression S473 (Star 25 Tropic, for African markets), and 105
  KM for the later S474 used in the 1964 Star 25M1. French Wikipedia instead
  quotes 4,680 cc for the S474, and the archived *polskie-auta.pl* history says
  the M1 engines had slightly larger displacement — the sources conflict, so
  the game models the original 95 KM S472 and mentions the upgrade in the note.
- The S53 was a rough, unfinished diesel: glow plugs in the intake tract,
  smoky, and **notoriously hard to start in winter**; its planned 100 KM was
  rarely measured above 90 KM. The later S530 A (Star 27 M1) kept the rated
  power but raised torque. The Star 27 also gained air-assisted brakes, a
  second battery and a 24 V starter. This maps naturally onto the existing
  `diesel: true` engine model (`src/audio/EngineSound.js`): glow plugs, no
  choke/flood, compression knock, black soot on the catch.
- Reverse ratio is not published; the box is unsynchronized, so crunchy 1st
  and R apply. Gearbox ratios are also not published — use ~ estimates. The
  published 72 km/h was used as reference but no `speedLimit` cap is applied.
  A 7.17 rear axle and 8.25–20 tires are quoted by *bezpiecznapodroz.org*
  (top speed 72 km/h, 2.7 m³ bed).
- No published 0–100 time or top speed for the Star 27 was found; 72 km/h is a
  placeholder (~) inherited from the near-identical 25 until better data turns
  up. Redlines are estimates (~) — a truck six of this era was done by 2,800–3,200 rpm.

## Physics mapping (implemented)

Both are ordinary `CarPhysics` cars — no tracked, half-track or hybrid
machinery. The implemented `physics` fields:

- `drive` defaults to rear-wheel drive, `finalDrive: 7.17`,
  `gears: [5.0, 2.85, 1.75, 1.15, 0.95]` (~), `reverseRatio: ~5.5`,
  `rearWeight: ~0.45`, `wheelbase: 3.0`, `wheelRadius: ~0.47` (8.25–20),
  `halfTrack: ~0.92`, `cgHeight: ~0.95`, `cda: 4.2` (~). No `speedLimit`
  governor is applied; published 72 km/h is no longer capped, stock speed can
  drift past it, and performance parts can take it further.
- `aiSkill: 0.35` in traffic: heavy, slow to turn, long stopping distances.
- `sound`: even-firing six harmonics; the 25 gets a normal geared starter, the
  27 `diesel: true` with high `clatter`, low `brightness`, a heavier starter
  `sag` and `rattle: 0.55` so the cold S53 feels reluctant.

## Art and body

- `sprite: 'star-25'` for both variants, loaded from `FSC Star 25.png`;
  `spriteWidthPx: 631` (measured ink width) and `spriteScale: 0.50`.
- `Assets/FSC Star 25 flatbed.png` is a separate 640×480 overlay that lands on
  the chassis. It is wired as `TUNING_PARTS.flatbed` in the `bed` slot, so it
  uses the same part-sprite path as the Fiat bolt-ons in both the studio and
  the drive scene. It is model-scoped to the Star variants and cosmetic only.
- Paint: `PALETTES.fsc` offers six period Polish truck colors (`star-oliwka`,
  `star-szary`, `star-niebieski`, `star-krem`, `star-czerwony`, `star-zolty`);
  the 25 defaults to olive and the 27 to grey, so they read differently in the
  studio despite sharing art.

## Gameplay role

Drivable from the garage (Poland → FSC → Star) **and** usable for cargo work:

- The two variants are a natural `STAR_VARIANTS` family, like the Golf / Polonez
  families, with the petrol six and the diesel six as the differentiator.
- A `truck` class keyed to the two variant ids gates work without touching the
  small-car classes.
- The `delivery-star-haul` event (class `truck`, dealer → port route) and the
  `hire-star-haul` work-board entry pay for long freight runs; the flatbed gives
  a visual payload rather than a bare chassis.

## Wiring (as implemented)

1. `src/data/cars.js`: `STAR_25` and `STAR_27` specs, collected in
   `STAR_VARIANTS`; append both to `MODELS` **before** the locked-teaser spread
   so saved build indices stay valid (the rule at `MODELS`, line ~2245).
2. `BRANDS`: add `{ id: 'fsc', label: 'FSC', country: 'poland' }`.
3. `ROSTER`: add `{ id: 'star', label: 'FSC Star', country: 'poland', brand: 'fsc',
   unlocked: true, variants: STAR_VARIANTS }`. `test/roster.mjs` verifies the
   country → brand → model → variant tree and reachability.
4. `PAINT_COLORS` + `PALETTES` (new `fsc` palette), `PreloadScene.js` texture
   keys, and the `spriteWidthPx` / `spriteScale` measurements.
5. `career.js` truck class + delivery/port event rules if used for work.
6. Validation: `npm run roster`, `npm run audio` (stable ids `star-25`,
   `star-27`), `npm run sim` on the new indices, plus `STRAIGHT=1` top-speed
   runs; a dedicated `test/star.mjs` for the diesel start and 7.17 axle if
   wanted.
7. `README.md` roster table / gearing table and this doc's status line.

## Sources

- Polish Wikipedia: [Star 25](https://pl.wikipedia.org/wiki/Star_25) (engines,
  gearbox, dimensions, masses, variants, 1960–1971),
  [Star 27](https://pl.wikipedia.org/wiki/Star_27) (S53 5,650 cc / 73.6 kW,
  ~90 KM actual, 5-speed, dimensions, second battery, 24 V starter).
- Russian and French Wikipedia: front-engine/RWD layout, production years,
  masses, S474 105 KM (French gives 4,680 cc for the S474).
- [polskie-auta.pl, archived](https://web.archive.org/web/20180605122518/http://www.polskie-auta.pl/stara/star25.htm):
  S53 development, glow-plug Swirl chamber, air-assisted brakes, 24 V starter,
  S530 A torque upgrade, and the conflicting 1968 end of production.
- [bezpiecznapodroz.org](https://bezpiecznapodroz.org/samochod-ciezarowy-star-25):
  7.17 rear axle, 8.25–20 tires, 72 km/h, 2.7 m³ bed.
- Andrzej Zieliński, *Polskie konstrukcje motoryzacyjne 1947–1960 / 1961–1965*,
  WKiŁ (cited by Wikipedia for the 25/27 histories).
