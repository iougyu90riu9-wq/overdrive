import { hybridPreset } from './hybrid.js';

// Fiat 126 family — real-world data gathered from Wikipedia, carfolio,
// FCA Heritage and period buying guides. Values marked "~" are approximations.
// `physics` uses documented gearsets (centoventisei.it data sheet: all 126s
// share 3.25 / 2.067 / 1.30 / 0.872; final 8/39 = 4.875, Bis 9/39 = 4.333).
// Drag area, not gearing, is trimmed so simulated top speeds match the
// published figures.

export const VARIANTS = [
  {
    id: '126-594',
    paint: 'maluch',
    name: 'Fiat 126',
    years: '1972–1977',
    cc: 594,
    engine: '594 cc air-cooled inline twin',
    hp: 23,
    kw: 17,
    hpRpm: 4800,
    torque: 39,
    torqueRpm: 3400,
    mass: 580,
    topSpeed: 105,
    zeroTo100: 38,
    idleRpm: 850,
    redline: 5200,
    sound: { lilt: 0.24, brightness: 0.35, clatter: 0.9, starter: { drive: 'direct', whine: 360, chatter: 32, sag: 0.19 } }, // 180° air-cooled twin
    note: 'The original. Drum brakes all round, 1st gear unsynchronized.',
    physics: { finalDrive: 4.875, gears: [3.25, 2.067, 1.30, 0.872], rearWeight: 0.60, cda: 0.85, reverseRatio: 4.024 },
  },
  {
    id: '126p-652',
    paint: 'maluch',
    name: 'Polski Fiat 126p',
    years: '1977–1987',
    cc: 652,
    engine: '652 cc air-cooled inline twin',
    hp: 24,
    kw: 17.6,
    hpRpm: 4800,
    torque: 43,
    torqueRpm: 3400,
    mass: 600,
    topSpeed: 110,
    zeroTo100: 35,
    idleRpm: 900,
    redline: 5400,
    sound: { lilt: 0.22, brightness: 0.4, clatter: 0.85, starter: { drive: 'direct', whine: 380, chatter: 34, sag: 0.17 } },
    note: 'Bigger bore, more torque. The people\'s car of the PRL.',
    physics: { finalDrive: 4.875, gears: [3.25, 2.067, 1.30, 0.872], rearWeight: 0.60, cda: 0.83, reverseRatio: 4.024 },
  },
  {
    id: '126-bis',
    paint: 'maluch',
    name: 'Fiat 126 Bis',
    years: '1987–1991',
    cc: 704,
    engine: '704 cc water-cooled flat twin',
    hp: 26,
    kw: 19,
    hpRpm: 5000,
    torque: 49,
    torqueRpm: 3500,
    mass: 615,
    topSpeed: 115,
    zeroTo100: 30,
    idleRpm: 950,
    redline: 5500,
    sound: { lilt: 0.05, brightness: 0.5, clatter: 0.55, starter: { drive: 'direct', whine: 420, chatter: 36, sag: 0.12 } }, // flat twin: smoother
    note: 'Water-cooled flat twin under the floor, rear hatchback. The "sporty" one.',
    physics: { finalDrive: 4.333, gears: [3.25, 2.067, 1.30, 0.872], rearWeight: 0.58, cda: 0.86, reverseRatio: 4.024 },
  },
  {
    id: 'swap',
    paint: 'maluch',
    name: 'Engine swap',
    years: 'locked',
    locked: true,
    note: 'The swap bay. Six for the Maluch (K75, Hayabusa, FIRE, D16Y2, Type 4, EJ22), five for the Mk1 Golf (1.8T, 2.0 16V, 2.0 TSI, turbo VR6, B16A) and five for the Polonez (Rover K 1.8, Opel 2.0 16V, Opel 2.5 V6, BMW M52, Mercedes Kompressor) — open the Customs Shop.',
  },
];

// Milestone 3 unlocks. Both Syrenas are FF: the engine sits ahead of the
// front axle and drives the front wheels, so CarPhysics routes drive torque
// through the front friction circle (drive: 'fwd'). Gearset from the Syrena
// workshop manual (Glinka, "Naprawa Samochodów Syrena"): 3.90 / 2.357 /
// 1.474 / 0.958, final 4.875. The Sport used the Syrena 100 gearbox.
// Sources: Wikipedia, Auta5P, automobile-catalog, Lane Motor Museum.
export const SYRENA_SPORT = {
  id: 'syrena-sport',
  name: 'FSO Syrena Sport',
  years: '1957–1960',
  cc: 698,
  engine: '698 cc air-cooled flat-twin (S-16)',
  hp: 35, kw: 26, hpRpm: 5000,
  torque: 51, torqueRpm: 4000, // estimated; no preserved test data
  mass: 710,
  topSpeed: 125,
  zeroTo100: null, // performance test results were not preserved
  idleRpm: 900,
  redline: 6200,
  sound: { lilt: 0.05, brightness: 0.7, clatter: 0.5, starter: { drive: 'direct', whine: 430, chatter: 36, sag: 0.11 } }, // Junak-based flat twin
  gearbox: '4-speed manual',
  layout: 'FF · front engine / FWD',
  size: '3.80 x 1.45 x 1.30 m',
  wheelbase: 2.30,
  tank: null,
  length: 3.80,
  sprite: 'syrena-sport',
  paint: 'syrena',
  defaultColor: 'sy-turkus',
  spriteWidthPx: 637,
  spriteScale: 0.53,
  note: 'Cezary Nawrot\'s fibreglass dream. 35 hp from a Junak-based flat-twin, 710 kg. The press loved it, the state did not; the sole prototype was destroyed in the late 1970s.',
  physics: {
    reverseRatio: 7.5, // early unsynchronised Syrena box
    drive: 'fwd',
    finalDrive: 4.875,
    gears: [3.90, 2.357, 1.474, 0.958],
    rearWeight: 0.38, // heavy nose: engine ahead of the front axle
    wheelbase: 2.30,
    wheelRadius: 0.28,
    halfTrack: 0.62,
    cda: 0.77, // sleek fibreglass coupé
  },
};

export const SYRENA_100 = {
  id: 'syrena-100',
  name: 'FSO Syrena 100',
  years: '1957–1960',
  cc: 746,
  engine: '746 cc 2-stroke I2 (S-15)',
  hp: 27, kw: 19.9, hpRpm: 3800,
  torque: 55, torqueRpm: 3000, // estimated
  mass: 950,
  topSpeed: 100,
  zeroTo100: null,
  idleRpm: 900,
  redline: 4800,
  sound: { twoStroke: true, lilt: 0.12, brightness: 1, clatter: 0.7, starter: { drive: 'direct', whine: 500, chatter: 46, sag: 0.08 } }, // S-15: fires every rev
  gearbox: '4-speed manual · unsynchronized',
  layout: 'FF · front engine / FWD',
  size: '4.03 x 1.53 x 1.52 m',
  wheelbase: 2.30,
  tank: null,
  length: 4.03,
  sprite: 'syrena-100',
  paint: 'syrena',
  defaultColor: 'sy-krem',
  spriteWidthPx: 623,
  spriteScale: 0.53,
  note: 'The first production Syrena. DKW-derived running gear and shared Warszawa parts made it far heavier than intended — 950 kg for 27 two-stroke horsepower.',
  physics: {
    reverseRatio: 7.5, // early unsynchronised Syrena box
    drive: 'fwd',
    finalDrive: 4.875,
    gears: [3.90, 2.357, 1.474, 0.958],
    rearWeight: 0.40,
    wheelbase: 2.30,
    wheelRadius: 0.28,
    halfTrack: 0.65,
    cda: 1.15, // upright, boxy saloon
  },
};

// Suzuki Cappuccino family: the belt-driven F6A EA11R (1991–95) and the
// lighter, chain-driven K6A EA21R (1995–98) with either the five-speed or the
// three-speed automatic. All three keep the 50:50 front-mid/RWD layout and
// no electronic speed governor. Gearsets: Suzuki Cappuccino Owners
// Register (5MT 3.478 / 2.021 / 1.352 / 1.000 / 0.790, final 5.125) and
// Carfolio / carfromjapan's EA21R 3AT data (2.727 / 1.536 / 1.000, final
// 4.625). Sources: Wikipedia, SCORE, Carfolio and What Car (February 1994).
const CAPPUCCINO_BODY = {
  aiSkill: 0.62, // pure-pursuit needs slower corner targets than the Maluch
  cylinders: 3,
  turbo: true,
  sound: { brightness: 0.95, clatter: 0.3, starter: { drive: 'geared', whine: 980, chatter: 48, sag: 0.07 } }, // even 1.5 pulses/rev + turbo
  layout: 'FR · front-mid engine / RWD',
  size: '3.30 x 1.40 x 1.19 m',
  wheelbase: 2.06,
  tank: 30,
  length: 3.295,
  sprite: 'cappuccino',
  paint: 'cappuccino',
  spriteWidthPx: 627,
  spriteScale: 0.52,
};

export const CAPPUCCINO = {
  ...CAPPUCCINO_BODY,
  id: 'cappuccino', // stable id — saves and tests use it
  label: 'EA11R',
  name: 'Cappuccino EA11R',
  years: '1991–1995',
  cc: 657,
  engine: '657 cc turbo DOHC I3 (F6A)',
  hp: 63, kw: 47, hpRpm: 6500,
  torque: 85, torqueRpm: 4000, // 8.7 kgm; SCORE / carfromjapan
  mass: 725,
  topSpeed: 137,
  zeroTo100: 8.5, // What Car: 8.0 s to 62 mph
  idleRpm: 950,
  redline: 7500,
  gearbox: '5-speed manual',
  defaultColor: 'cap-0pz', // Cordoba Red, the 1991 launch color
  note: 'The "C" of the sporty kei-car ABC trio. 64 PS was the legal kei limit; the belt-driven F6A, 50:50 with both seats occupied and a three-panel roof that stows in the tiny boot.',
  physics: {
    reverseRatio: 3.26, // Suzuki factory brochure
    finalDrive: 5.125,
    gears: [3.478, 2.021, 1.352, 1.0, 0.79],
    rearWeight: 0.5,
    wheelbase: 2.06,
    wheelRadius: 0.27,
    halfTrack: 0.7,
    cda: 0.62, // low-drag roadster; no electronic speed governor
  },
};

export const CAPPUCCINO_EA21R_MT = {
  ...CAPPUCCINO_BODY,
  id: 'cappuccino-ea21r-mt',
  label: 'EA21R 5MT',
  name: 'Cappuccino EA21R 5MT',
  years: '1995–1998',
  cc: 658,
  engine: '658 cc turbo DOHC I3 (K6A)',
  hp: 63, kw: 47, hpRpm: 6500,
  torque: 103, torqueRpm: 3500, // 10.5 kgm; lighter chain-driven K6A
  mass: 690, // Carfolio's kerb weight for the EA21R manual
  topSpeed: 137,
  zeroTo100: 8.2,
  idleRpm: 950,
  redline: 7500,
  gearbox: '5-speed manual',
  defaultColor: 'cap-y28', // Antares Red, the EA21R brochure color
  note: 'The revised Cappuccino: an aluminium, chain-cam K6A with 103 Nm lower down, lighter wheels and 35 kg less to carry. Still 64 PS — the kei limit; no 137 km/h electronic governor.',
  physics: {
    reverseRatio: 3.26, // Suzuki factory brochure
    finalDrive: 5.125,
    gears: [3.478, 2.021, 1.352, 1.0, 0.79],
    rearWeight: 0.5,
    wheelbase: 2.06,
    wheelRadius: 0.27,
    halfTrack: 0.7,
    cda: 0.62,
  },
};

export const CAPPUCCINO_EA21R_AT = {
  ...CAPPUCCINO_BODY,
  id: 'cappuccino-ea21r-at',
  label: 'EA21R 3AT',
  name: 'Cappuccino EA21R 3AT',
  years: '1995–1998',
  cc: 658,
  engine: '658 cc turbo DOHC I3 (K6A)',
  hp: 63, kw: 47, hpRpm: 6500,
  torque: 103, torqueRpm: 3500,
  mass: 700, // Carfolio's kerb weight for the automatic
  topSpeed: 137,
  zeroTo100: 9.5,
  aiSkill: 0.6, // three ratios and a torque converter need gentler corner targets
  idleRpm: 950,
  redline: 7000,
  automatic: true, // the controller picks the three ratios; E/Q only selects R
  gearbox: '3-speed automatic',
  defaultColor: 'cap-1vn', // Mercury Silver Metallic
  note: 'The automatic Cappuccino: the same 64 PS K6A through a three-speed with a 4.625 final drive and power steering. Fewer ratios, more relaxed, still an open-top kei roadster.',
  physics: {
    reverseRatio: 2.222, // Suzuki factory brochure (3AT)
    finalDrive: 4.625,
    gears: [2.727, 1.536, 1.0],
    rearWeight: 0.5,
    wheelbase: 2.06,
    wheelRadius: 0.27,
    halfTrack: 0.7,
    cda: 0.62,
  },
};

export const CAPPUCCINO_VARIANTS = [CAPPUCCINO, CAPPUCCINO_EA21R_MT, CAPPUCCINO_EA21R_AT];

// Milestone 3 unlocks. The Trabant is FF like the Syrena 100 — its tiny
// two-stroke twin fires every revolution, so it reuses the two-stroke sound
// profile. Gearset is from the Sachsenring owner's handbook (4.08 / 2.32 /
// 1.52 / 1.103, final 4.33); cda is trimmed so the sim matches the book's
// 100 km/h. Sources: Wikipedia (handbook), trabant.gr, fastestlaps.
export const TRABANT_601 = {
  id: 'trabant-601',
  name: 'Trabant 601',
  years: '1964–1990',
  cc: 594,
  engine: '594.5 cc air-cooled 2-stroke I2 (P65/66)',
  hp: 26, kw: 19.1, hpRpm: 4200,
  torque: 54, torqueRpm: 3000,
  mass: 615,
  topSpeed: 100,
  zeroTo100: 30.3,
  idleRpm: 900,
  redline: 4800,
  sound: { twoStroke: true, lilt: 0.12, brightness: 0.95, clatter: 0.75, starter: { drive: 'direct', whine: 510, chatter: 46, sag: 0.08 } },
  gearbox: '4-speed manual · unsynchronized',
  layout: 'FF · transverse engine / FWD',
  size: '3.56 x 1.51 x 1.44 m',
  wheelbase: 2.02,
  tank: 24,
  length: 3.555,
  sprite: 'trabant',
  paint: 'trabant',
  defaultColor: 'tra-gruen',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'Duroplast-bodied people’s car of the GDR: 2.8 million built, 594 cc of smoky two-stroke and a 4.33 final drive. Green ones are supposed to bring luck.',
  physics: {
    reverseRatio: 3.83, // Sachsenring Betriebsanleitung
    drive: 'fwd',
    finalDrive: 4.33,
    gears: [4.08, 2.32, 1.52, 1.103],
    rearWeight: 0.42, // transverse engine ahead of the front axle: nose-heavy
    wheelbase: 2.02,
    wheelRadius: 0.267, // 145/70R13
    halfTrack: 0.65,
    cda: 1.18, // upright Duroplast saloon
  },
};

// The original MR'78 hatchback — the shape the line-art sprite shows. Unlike
// the other FSOs this is FR/RWD on the 125p floorpan with a De Dion rear axle.
// Both launch engines are the Fiat 125p OHV four: the 1,295 cc "1300" and the
// 1,481 cc "1500", premiered together in May 1978. The gearset is the
// documented Polish "Fiat" box (3.778 / 1.944 / 1.307 / 1.000, reverse 3.526)
// from the FIA homologation form 5215 and the Żuk/Polonez workshop manual; the
// optional early 5-speed added 0.880, later 0.803. The 1500 used a 4.10 final
// drive, the 1300 a 4.30 (carfolio's 1978 data sheet). Drag area is trimmed
// per variant to the published top speeds. Sources: FIA Historic Database,
// Wikipedia, carfolio, UltimateSpecs, automobile-catalog, Auta5P.
export const POLONEZ_1500 = {
  id: 'polonez-1500',
  label: '1500',
  name: 'FSO Polonez 1500',
  years: '1978–1991',
  cc: 1481,
  engine: '1481 cc OHV I4 (Fiat 125p-derived)',
  hp: 75, kw: 55.6, hpRpm: 5200,
  torque: 114, torqueRpm: 3400,
  mass: 1125,
  topSpeed: 145,
  zeroTo100: null,
  aiSkill: 0.62, // heavy front-engine saloon: needs slower corner targets
  idleRpm: 850,
  redline: 5800,
  cylinders: 4,
  sound: { lilt: 0, brightness: 0.55, clatter: 0.45, starter: { drive: 'geared', whine: 780, chatter: 40, sag: 0.09 } }, // OHV four
  gearbox: '4-speed manual',
  layout: 'FR · longitudinal engine / RWD',
  size: '4.27 x 1.65 x 1.42 m',
  wheelbase: 2.509,
  tank: 45,
  length: 4.272,
  sprite: 'polonez',
  paint: 'polonez',
  defaultColor: 'pol-czerwień',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The original 1.5-litre MR\'78. Giugiaro-styled liftback on Fiat 125p running gear with a De Dion rear axle. In 1978 the only Eastern-bloc car to pass US crash tests.',
  physics: {
    reverseRatio: 3.867, // FIA homologation 656
    finalDrive: 4.10,
    gears: [3.778, 1.944, 1.307, 1.0], // optional 5th: 0.880 (later 0.803)
    rearWeight: 0.49,
    wheelbase: 2.509,
    wheelRadius: 0.29,
    halfTrack: 0.66,
    cda: 1.02, // tuned to the published 145 km/h
  },
};

// The cheaper launch variant: the 125p's 1.3-litre engine in the same body,
// with a 4.30 final drive and 175 SR13 tires. Polish Wikipedia's BA engine
// sheet gives 65 KM @ 5,600, 93.2 Nm @ 3,400, 22 s to 100 and 140 km/h (the
// low-octane BB version made 60.5 KM); carfolio lists 1,125 kg and the same
// 140 km/h. The 1300 also spawned the scarce 3-door shell in 1980. Sources:
// Polish / English Wikipedia, carfolio, Auta5P, FIA Historic Database.
export const POLONEZ_1300 = {
  id: 'polonez-1300',
  label: '1300',
  name: 'FSO Polonez 1300',
  years: '1978–1991',
  cc: 1295,
  engine: '1,295 cc OHV I4 (Fiat 125p-derived)',
  hp: 65, kw: 47.8, hpRpm: 5600,
  torque: 93.2, torqueRpm: 3400,
  mass: 1125,
  topSpeed: 140,
  zeroTo100: 22,
  aiSkill: 0.66, // less torque than the 1500: gentler corner targets
  idleRpm: 850,
  redline: 5800,
  cylinders: 4,
  sound: { lilt: 0, brightness: 0.5, clatter: 0.47, starter: { drive: 'geared', whine: 760, chatter: 39, sag: 0.095 } }, // OHV four
  gearbox: '4-speed manual',
  layout: 'FR · longitudinal engine / RWD',
  size: '4.27 x 1.65 x 1.42 m',
  wheelbase: 2.509,
  tank: 45,
  length: 4.272,
  sprite: 'polonez',
  paint: 'polonez',
  defaultColor: 'pol-czerwień',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The baby Polonez: the 125p\'s 1.3-litre four, a 4.30 axle and a 140 km/h claim. The one you bought when the 1500 was out of reach.',
  physics: {
    reverseRatio: 3.867, // FIA homologation 656
    finalDrive: 4.30,
    gears: [3.778, 1.944, 1.307, 1.0], // optional 5th: 0.880 (later 0.803)
    rearWeight: 0.49,
    wheelbase: 2.509,
    wheelRadius: 0.29,
    halfTrack: 0.66,
    cda: 0.865, // tuned to the published 140 km/h (3-door/economy spec)
  },
};

// The state-fleet halo car: Fiat's 132-series twin cam in the Polonez shell,
// on the optional five-speed box. Polish Wikipedia gives 112 KM @ 5,600,
// 157.9 Nm @ 3,000, 12 s and 165/175 km/h; English Wikipedia quotes 82 kW
// (110 hp), a five-speed and 175 km/h. Mass is an estimate (~) between the
// 1,125 kg four-cylinder cars and the range's 1,290 kg upper figure.
export const POLONEZ_2000 = {
  id: 'polonez-2000',
  label: '2000',
  name: 'FSO Polonez 2000',
  years: '1979–1982',
  cc: 1995,
  engine: '1,995 cc DOHC I4 (Fiat 132 twin cam, Weber 34 ADF)',
  hp: 112, kw: 82.4, hpRpm: 5600,
  torque: 158, torqueRpm: 3000,
  mass: 1150, // ~
  topSpeed: 175,
  zeroTo100: 12,
  aiSkill: 0.64, // strong engine, but a heavy twin cam over the nose
  idleRpm: 850,
  redline: 6200,
  cylinders: 4,
  sound: {
    lilt: 0, brightness: 0.85, clatter: 0.28,
    harmonics: [1, 0.72, 0.52, 0.36, 0.24, 0.16, 0.1], // DOHC: smoother and richer than the pushrod four
    starter: { drive: 'geared', whine: 900, chatter: 38, sag: 0.07 },
  },
  gearbox: '5-speed manual',
  layout: 'FR · longitudinal engine / RWD',
  size: '4.27 x 1.65 x 1.42 m',
  wheelbase: 2.509,
  tank: 45,
  length: 4.272,
  sprite: 'polonez',
  paint: 'polonez',
  defaultColor: 'pol-granat',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The official\'s Polonez: Fiat\'s twin-cam two-litre, a five-speed box and a 175 km/h claim. Built in short runs, mostly for the state fleet.',
  physics: {
    reverseRatio: 3.244, // FIA homologation 657
    finalDrive: 4.10,
    gears: [3.778, 1.944, 1.307, 1.0, 0.88], // the later overdrive was 0.803
    rearWeight: 0.48, // aluminium-head twin cam is heavier up front
    wheelbase: 2.509,
    wheelRadius: 0.29,
    halfTrack: 0.66,
    cda: 0.84, // tuned to the published 175 km/h
  },
};

// The range-topping MR'83: the AB version of the 1.5 with 82 KM, the five-speed
// box and a 4.30 axle. Auta5P's 1500 X data sheet gives 82 PS @ 5,200, 114 Nm
// @ 3,400, 14.5 s to 100 and 155 km/h; Polish Wikipedia lists 15 s / 155–160.
// Sources: Auta5P, Polish / English Wikipedia, FIA Historic Database.
export const POLONEZ_1500_X = {
  id: 'polonez-1500x',
  label: '1500 X',
  name: 'FSO Polonez 1500 X',
  years: '1980–1991',
  cc: 1481,
  engine: '1,481 cc high-compression OHV I4 (AB)',
  hp: 82, kw: 60.4, hpRpm: 5200,
  torque: 114, torqueRpm: 3400,
  mass: 1125,
  topSpeed: 155,
  zeroTo100: 14.5,
  aiSkill: 0.64,
  idleRpm: 850,
  redline: 6000,
  cylinders: 4,
  sound: { lilt: 0, brightness: 0.62, clatter: 0.42, starter: { drive: 'geared', whine: 800, chatter: 40, sag: 0.08 } },
  gearbox: '5-speed manual',
  layout: 'FR · longitudinal engine / RWD',
  size: '4.27 x 1.65 x 1.42 m',
  wheelbase: 2.509,
  tank: 45,
  length: 4.272,
  sprite: 'polonez',
  paint: 'polonez',
  defaultColor: 'pol-biel',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The best-trimmed MR\'83: the 82 KM AB four, a five-speed with a 4.30 axle, a radio and the plushest cabin in the range.',
  physics: {
    reverseRatio: 3.867, // FIA homologation 656
    finalDrive: 4.30,
    gears: [3.778, 1.944, 1.307, 1.0, 0.88], // the later overdrive was 0.803
    rearWeight: 0.49,
    wheelbase: 2.509,
    wheelRadius: 0.29,
    halfTrack: 0.66,
    cda: 0.84, // tuned to the published 155 km/h
  },
};

export const POLONEZ_VARIANTS = [POLONEZ_1500, POLONEZ_1300, POLONEZ_2000, POLONEZ_1500_X];

// The one-off 1977 Ogar LS: FSO's sports-coupé prototype on the Polski Fiat
// 125p floorpan, with the 1,481 cc OHV four and rear drive. Sources: Polish /
// English Wikipedia and Auta5P (82 PS @ 5,400, 115 Nm @ 3,400, 900 kg,
// 155 km/h, 2,506 mm wheelbase, 1,298 / 1,275 mm tracks). The Ogar's own gear
// ratios and final drive are not published, so the 125p four-speed figures are
// used as a documented fallback; see docs/fso-ogar-research.md.
export const FSO_OGAR = {
  id: 'ogar-ls',
  name: 'FSO Ogar LS',
  years: '1977',
  cc: 1481,
  engine: '1,481 cc OHV I4 (Fiat 125p-derived)',
  hp: 82, kw: 60, hpRpm: 5400,
  torque: 115, torqueRpm: 3400, // Auta5P: the only published torque figure
  mass: 900,
  topSpeed: 155,
  zeroTo100: null, // not documented
  aiSkill: 0.64,
  idleRpm: 850,
  redline: 5800,
  cylinders: 4,
  sound: { lilt: 0, brightness: 0.58, clatter: 0.44, starter: { drive: 'direct', whine: 560, chatter: 38, sag: 0.1 } }, // OHV four, 125p starter
  gearbox: '4-speed manual',
  layout: 'FR · front engine / RWD',
  size: '4.46 x 1.63 x 1.32 m',
  wheelbase: 2.506,
  tank: null,
  length: 4.455,
  sprite: 'ogar',
  paint: 'polonez',
  defaultColor: 'pol-czerwień',
  spriteWidthPx: 633,
  spriteScale: 0.53,
  note: 'FSO\'s 1977 sports-car prototype: a fiberglass coupé by Cezary Nawrot on 125p running gear, with pop-up headlights and 82 hp. The Polonez won the production budget.',
  physics: {
    reverseRatio: 3.867, // ~ 125p / Polonez four-speed fallback
    finalDrive: 4.00, // ~ 125p-style fallback, trimmed to the published 155 km/h
    gears: [3.778, 1.944, 1.307, 1.0], // ~ 125p four-speed
    rearWeight: 0.52, // ~ front engine, rear drive
    wheelbase: 2.506,
    wheelRadius: 0.29,
    halfTrack: 0.643, // mean of the documented 1,298 / 1,275 mm tracks
    cda: 0.842, // ~ trimmed to the published 155 km/h
  },
};

// FSO 1300 Coupé family - the one-off 1974 wedge coupé, documented under two
// names and two engines. The contemporary road test (Zdzisław Podbielski,
// Młody Technik 1/1975) describes a "Polski Fiat 1100 Coupé": 1,116 cc,
// 55 KM DIN @ 6,000, ~900 kg, 140 km/h, 165 SR13 tyres, four-wheel disc brakes,
// transverse mid-mounted engine and a 2+2 body. Later FSO historians
// (Glajzer) and the chief constructor recalled the 1,290 cc Fiat 128 Rally
// unit, 75 KM in the Polish sources - the FSO 1300 name. Both are offered
// here; see docs/fso-1300-coupe-research.md.
const FSO_1300_BODY = {
  aiSkill: 0.66, // short mid-engine car: quick direction change, lift-off risk
  cylinders: 4,
  sound: { lilt: 0, brightness: 0.6, clatter: 0.38, starter: { drive: 'geared', whine: 800, chatter: 40, sag: 0.09 } }, // SOHC four, geared Fiat starter
  gearbox: '4-speed manual · synchronized',
  layout: 'MR · transverse mid engine / RWD',
  size: '~3.8 x 1.55 x 1.16 m', // no published dimensions; X1/9-sized package
  wheelbase: 2.2,
  tank: 38, // documented fuel tank (Motofaktor)
  length: 3.8, // ~ no published overall length; the 2.2 m wheelbase is documented
  sprite: 'fso-1300',
  paint: 'polonez',
  defaultColor: 'pol-zielono-zolty', // L53 - the documented canary yellow-green
  spriteWidthPx: 608, // measured ink width of FSO 1300 Coupe.png (640x480 canvas)
  spriteScale: 0.53,
};

export const FSO_1100_COUPE = {
  ...FSO_1300_BODY,
  id: 'fso-1100-coupe',
  label: '1100',
  name: 'Polski Fiat 1100 Coupé',
  years: '1974',
  cc: 1116,
  engine: '1,116 cc OHC I4 (Fiat 128 1100)',
  hp: 56, kw: 41.2, hpRpm: 6000, // Młody Technik 1/1975: 55 KM DIN @ 6,000
  torque: 78, torqueRpm: 3200, // ~ derived estimate; no published torque
  mass: 900,
  topSpeed: 140,
  zeroTo100: null, // not documented
  idleRpm: 850,
  redline: 6300, // ~ SOHC four
  note: 'The car the 1974 press actually tested: Młody Technik called it the Polski Fiat 1100 Coupé, 1,116 cc and 55 KM DIN. Mid-engine, four-wheel discs, pop-up lights and a wedge body - the "Polish Lotus Esprit".',
  physics: {
    reverseRatio: 3.714, // Fiat 128 transaxle
    finalDrive: 4.30, // ~ shorter axle for the small engine, Fiat 128 practice
    gears: [3.583, 2.235, 1.454, 1.042], // Fiat 128 four-speed
    rearWeight: 0.58, // ~ transverse engine behind the cabin
    wheelbase: 2.2,
    wheelRadius: 0.29, // 165 SR13
    halfTrack: 0.655, // ~ Fiat 128 track
    cda: 0.81, // ~ trimmed to the documented 140 km/h (1.1 needs the smaller drag)
  },
};

export const FSO_1300_COUPE = {
  ...FSO_1300_BODY,
  id: 'fso-1300-coupe',
  label: '1300',
  name: 'FSO 1300 Coupé',
  years: '1974',
  cc: 1290,
  engine: '1,290 cc OHC I4 (Fiat 128 Rally)',
  hp: 75, kw: 55.2, hpRpm: 6000, // Motofaktor quotes 67 KM (DIN) for the same unit
  torque: 88, torqueRpm: 3600, // ~ no published torque
  mass: 900,
  topSpeed: 140, // the car's documented figure; the 1.3 is not measured separately
  zeroTo100: null, // not documented
  idleRpm: 850,
  redline: 6500, // ~
  note: 'The engine FSO historians and the chief constructor remembered: the 1,290 cc Fiat 128 Rally four, 75 KM. Same wedge body and pop-up lights - the version that earned the "Polish Lotus" nickname.',
  physics: {
    reverseRatio: 3.714, // Fiat 128 transaxle
    finalDrive: 4.08, // Fiat 128 Rally (carfolio / Ultimate Specs)
    gears: [3.583, 2.235, 1.454, 1.042], // Fiat 128 four-speed
    rearWeight: 0.58, // ~
    wheelbase: 2.2,
    wheelRadius: 0.29,
    halfTrack: 0.655, // ~
    cda: 1.0, // ~ trimmed to the documented 140 km/h
  },
};

export const FSO_1300_VARIANTS = [FSO_1100_COUPE, FSO_1300_COUPE];

// The earlier of FSO's two sports-car studies: the 1971 Polski Fiat 125p
// Coupé 2+2 1500, styled by Zbigniew Watson/Wattson. Unlike the 1974 wedge
// this is a conventional front-engine RWD car on the *unmodified* 125p
// floorpan, with a plastic 2+2 body, two carburettors on the 115C.076 four
// and the 10:4 (4.10) production axle. Two prototypes were built and neither
// reached production; the surviving incomplete one is in the Chlewiska
// museum. Sources: pl/fr Wikipedia, Motofaktor (Andrzej Glajzer), FSO
// Autoklub; see docs/polski-fiat-125p-coupe-research.md.
export const FSO_125P_COUPE = {
  id: 'fso-125p-coupe',
  name: 'Polski Fiat 125p Coupé',
  years: '1971',
  cc: 1481,
  engine: '1,481 cc OHV I4 (115C.076, twin downdraft carburettors)',
  hp: 90, kw: 66.2, hpRpm: 6500, // period figure; no DIN/SAE convention published
  torque: 120, torqueRpm: 4000, // ~ no published torque figure
  mass: 990,
  topSpeed: 170,
  zeroTo100: null, // not documented
  aiSkill: 0.66, // light, short-wheelbase front-engine coupé
  idleRpm: 850,
  redline: 6800, // ~
  cylinders: 4,
  sound: { lilt: 0, brightness: 0.58, clatter: 0.44, starter: { drive: 'direct', whine: 560, chatter: 38, sag: 0.1 } }, // 125p OHV four, direct-drive starter
  gearbox: '4-speed manual',
  layout: 'FR · front engine / RWD',
  size: '4.30 x 1.78 x 1.32 m',
  wheelbase: 2.505,
  tank: null,
  length: 4.30,
  sprite: 'fso-125p-coupe',
  paint: 'pf125p',
  defaultColor: 'pf-braz',
  spriteWidthPx: 615, // measured ink width of Polski Fiat 125 Coupe.png
  spriteScale: 0.53,
  note: 'FSO\'s first sports study: a fibreglass 2+2 on the stock 125p floorpan and running gear, with twin carburettors, a smaller steering wheel and 170 km/h. Bold, noisy, impractical — and never built. The survivor is a bare body at Chlewiska.',
  physics: {
    reverseRatio: 3.867, // ~ 125p / Polonez four-speed fallback
    finalDrive: 4.10, // the documented 10:4 hypoid axle in the coupé
    gears: [3.778, 1.944, 1.307, 1.0], // ~ 125p four-speed
    rearWeight: 0.53, // ~ front engine, rear drive on the 125p floorpan
    wheelbase: 2.505,
    wheelRadius: 0.295, // 185/70 SB 13
    halfTrack: 0.643, // mean of the 1,298 / 1,275 mm tracks
    cda: 0.795, // ~ trimmed to the published 170 km/h (sim gives 170.1)
  },
};

// Mini Cooper Mark I family — five A-series derivatives of Issigonis's Mk I
// shell. FF like the Syrena and Trabant, with the Cooper's close-ratio
// three-synchro gearset (3.200 / 1.916 / 1.357 / 1.000); the 3.76 diff went
// into the 997/998 and the 970/1071 S, while the 1275 S used a 3.44 axle.
// All five share the 2.04 m wheelbase, 10-inch wheels and the same Mk I body
// art. Drag areas are trimmed so the sim matches the published top speeds.
// Sources: Wikipedia (Mini Mk I), Classic Mini DIY model archive (the
// austinminiwebsearch.com spec sheets: power, torque, mass, axle and v-max),
// Autozine (Autocar tests), Mini gearbox master list, Calver workshop notes,
// minimania A-type parts catalogue.
const MINI_MK1_BODY = {
  aiSkill: 0.62, // short-wheelbase FF: pure pursuit needs slower corner targets
  cylinders: 4,
  sound: { lilt: 0, brightness: 0.62, clatter: 0.45, starter: { drive: 'geared', whine: 820, chatter: 42, sag: 0.1 } },
  gearbox: '4-speed manual · 3-sync close ratio',
  layout: 'FF · transverse engine / FWD',
  size: '3.05 x 1.39 x 1.35 m',
  wheelbase: 2.04,
  length: 3.048,
  sprite: 'mini-cooper',
  paint: 'mini',
  defaultColor: 'mini-brg',
  spriteWidthPx: 640,
  spriteScale: 0.53,
};

export const MINI_COOPER = {
  ...MINI_MK1_BODY,
  id: 'mini-cooper', // stable id — saves and the engine-audio test use it
  label: '997cc',
  name: 'Cooper 997cc',
  years: '1961–1963',
  cc: 997,
  engine: '997 cc OHV A-series I4',
  hp: 55, kw: 41, hpRpm: 5500,
  torque: 73, torqueRpm: 3600, // 54 lb-ft; peak rpm not published
  mass: 650,
  topSpeed: 137,
  zeroTo100: 19.2, // from Autocar's 17.6 s 0-60 mph
  idleRpm: 900,
  redline: 6500,
  note: 'Issigonis’s packaging miracle: a transverse engine, gearbox in the sump and 10-inch wheels made a real four-seater out of ten feet. The original Cooper added 55 hp and a Monte Carlo halo.',
  physics: {
    reverseRatio: 3.2, // A-type: same as 1st
    drive: 'fwd',
    finalDrive: 3.76,
    gears: [3.2, 1.916, 1.357, 1.0],
    rearWeight: 0.40, // engine and gearbox ahead of the front axle
    wheelbase: 2.04,
    wheelRadius: 0.254, // 10-inch wheels
    halfTrack: 0.64,
    cda: 0.92,
  },
};

export const MINI_COOPER_998 = {
  ...MINI_MK1_BODY,
  id: 'mini-cooper-998',
  label: '998cc',
  name: 'Cooper 998cc',
  years: '1964–1967',
  cc: 998,
  engine: '998 cc OHV A-series I4',
  hp: 55, kw: 40, hpRpm: 5800,
  torque: 77, torqueRpm: 3000, // 56.9 lb-ft; Classic Mini DIY archive
  mass: 635,
  topSpeed: 138,
  zeroTo100: 17.5,
  idleRpm: 900,
  redline: 6500,
  note: 'The longer-stroke replacement for the 997: the same 55 hp a little higher up the rev range, more torque lower down, and the most-built of the Mk I Coopers.',
  physics: {
    reverseRatio: 3.2, // A-type: same as 1st
    drive: 'fwd',
    finalDrive: 3.76,
    gears: [3.2, 1.916, 1.357, 1.0],
    rearWeight: 0.40,
    wheelbase: 2.04,
    wheelRadius: 0.254,
    halfTrack: 0.64,
    cda: 0.92,
  },
};

export const MINI_COOPER_S_970 = {
  ...MINI_MK1_BODY,
  id: 'mini-cooper-s-970',
  label: 'S 970cc',
  name: 'Cooper S 970cc',
  years: '1964–1965',
  cc: 970,
  engine: '970 cc OHV A-series I4',
  hp: 64, kw: 47, hpRpm: 6500,
  torque: 74, torqueRpm: 3500, // 54.9 lb-ft; 9.75:1 compression
  mass: 640,
  topSpeed: 143,
  zeroTo100: 13.4,
  idleRpm: 900,
  redline: 7000,
  note: 'The oversquare 970 S existed to slip under the 1,000 cc racing class limit: 64 hp at 6,500 rpm from 970 cc, larger disc brakes and just 976 built.',
  physics: {
    reverseRatio: 3.2, // A-type: same as 1st
    drive: 'fwd',
    finalDrive: 3.76,
    gears: [3.2, 1.916, 1.357, 1.0],
    rearWeight: 0.40,
    wheelbase: 2.04,
    wheelRadius: 0.26, // 4.5x10 wheels on the Cooper S
    halfTrack: 0.64,
    cda: 0.86,
  },
};

export const MINI_COOPER_S_1071 = {
  ...MINI_MK1_BODY,
  id: 'mini-cooper-s-1071',
  label: 'S 1071cc',
  name: 'Cooper S 1071cc',
  years: '1963–1964',
  cc: 1071,
  engine: '1,071 cc OHV A-series I4',
  hp: 69, kw: 51, hpRpm: 6000,
  torque: 84, torqueRpm: 4500, // 61.9 lb-ft; nitrided crank
  mass: 640,
  topSpeed: 147,
  zeroTo100: 12.5,
  idleRpm: 900,
  redline: 6800,
  note: 'The first Cooper S: a 1,071 cc A-series with a nitrided crank, 69 hp and bigger discs. 4,017 built before it gave way to the 1275.',
  physics: {
    reverseRatio: 3.2, // A-type: same as 1st
    drive: 'fwd',
    finalDrive: 3.76,
    gears: [3.2, 1.916, 1.357, 1.0],
    rearWeight: 0.40,
    wheelbase: 2.04,
    wheelRadius: 0.26,
    halfTrack: 0.64,
    cda: 0.95,
  },
};

export const MINI_COOPER_S_1275 = {
  ...MINI_MK1_BODY,
  id: 'mini-cooper-s-1275',
  label: 'S 1275cc',
  name: 'Cooper S 1275cc',
  years: '1964–1967',
  cc: 1275,
  engine: '1,275 cc OHV A-series I4',
  hp: 75, kw: 56, hpRpm: 5800,
  torque: 107, torqueRpm: 3000, // 78.8 lb-ft; the Monte Carlo winner
  mass: 640,
  topSpeed: 159,
  zeroTo100: 10.9,
  idleRpm: 900,
  redline: 6800,
  note: 'The big-selling S: 75 hp and 107 Nm on a 3.44 final drive, good for 99 mph and repeated Monte Carlo victories. 14,313 Mk I cars built.',
  physics: {
    reverseRatio: 3.2, // A-type: same as 1st
    drive: 'fwd',
    finalDrive: 3.44,
    gears: [3.2, 1.916, 1.357, 1.0],
    rearWeight: 0.40,
    wheelbase: 2.04,
    wheelRadius: 0.26,
    halfTrack: 0.64,
    cda: 0.88,
  },
};

export const MINI_COOPER_VARIANTS = [
  MINI_COOPER, MINI_COOPER_998, MINI_COOPER_S_970,
  MINI_COOPER_S_1071, MINI_COOPER_S_1275,
];

// Fiat Nuova 500 family — seven variations on Dante Giacosa's city car, from
// the 13.5 CV first series to Abarth's 38 PS 695 SS. All share the 2.97 m RR
// shell and the 3.70 / 2.067 / 1.30 / 0.875 four-speed box (Italian Wikipedia's
// "Caratteristiche tecniche della Fiat Nuova 500"; autobelle.it's 500 D data
// sheet lists the same set). The N / D / F and the Abarth 595 use the 8/41
// (5.125) axle; the Sport, the 500 R and the 695 SS use taller final drives
// (8/39 = 4.875 and, for the 695 SS, 4.333). Drag area is trimmed per variant
// so the sim matches the published 85 / 105 / 95 / 95 / 100 / 120 / 140 km/h.
// Sources: Italian and English Wikipedia, FCA Heritage, Fiat Group Press
// ("Different models of the Fiat Nuova 500" and the Abarth 595 story),
// motor-car.net's Abarth 595/695 data sheet, autobelle.it and the Bacci Romano
// Fiat 500/126 speed tables.
export const FIAT_500_N = {
  id: 'fiat-500-nuova', // stable id — saves and the engine-audio test use it
  label: '500 N',
  name: 'Fiat 500 N',
  years: '1957–1960',
  cc: 479,
  engine: '479 cc air-cooled OHV I2 (110.000)',
  hp: 13.5, kw: 9.9, hpRpm: 4000,
  torque: 24, torqueRpm: 4000, // derived from 13.5 CV / 4000 rpm
  mass: 470,
  topSpeed: 85,
  zeroTo100: null,
  idleRpm: 900,
  redline: 4800,
  sound: { lilt: 0.22, brightness: 0.35, clatter: 0.9, starter: { drive: 'direct', whine: 350, chatter: 32, sag: 0.18 } },
  gearbox: '4-speed manual · 1st unsynchronized',
  layout: 'RR · rear engine / RWD',
  size: '2.97 x 1.32 x 1.33 m',
  wheelbase: 1.84,
  tank: 20,
  length: 2.97,
  sprite: 'fiat-500',
  paint: 'cinquecento',
  defaultColor: '500-rosso',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The original 479 cc twin behind the seats, a fabric roof that folds to the tail and a 5.125 axle. The later Normale made 15 CV and 90 km/h; this is the 13.5 CV first series launched in July 1957.',
  physics: {
    reverseRatio: 5.14, // ~ same early 500 box as D/F
    finalDrive: 5.125, // 8/41
    gears: [3.7, 2.067, 1.3, 0.875],
    rearWeight: 0.60,
    wheelbase: 1.84,
    wheelRadius: 0.25,
    halfTrack: 0.56,
    cda: 1.03,
  },
};

export const FIAT_500_SPORT = {
  id: 'fiat-500-sport',
  label: 'Sport',
  name: 'Fiat 500 Sport',
  years: '1958–1960',
  cc: 499.5,
  engine: '499.5 cc air-cooled OHV I2 (110.004)',
  hp: 21.5, kw: 15.8, hpRpm: 4600,
  torque: 33, torqueRpm: 4000, // ~32.8 Nm derived from 21.5 CV @ 4600
  mass: 510,
  topSpeed: 105,
  zeroTo100: null,
  idleRpm: 900,
  redline: 5400,
  sound: { lilt: 0.2, brightness: 0.45, clatter: 0.85, starter: { drive: 'direct', whine: 370, chatter: 33, sag: 0.16 } },
  gearbox: '4-speed manual · 1st unsynchronized',
  layout: 'RR · rear engine / RWD',
  size: '2.97 x 1.32 x 1.34 m',
  wheelbase: 1.84,
  tank: 20,
  length: 2.97,
  sprite: 'fiat-500',
  paint: 'cinquecento',
  defaultColor: '500-bianco',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The hot Cinquecento: a bored 499.5 cc twin with a steel cam, Weber 26 IMB2 and the shorter 8/39 axle. 21.5 CV, a ribbed steel roof and the white-with-red-stripe livery that won its class at Hockenheim in 1958.',
  physics: {
    reverseRatio: 5.14, // ~ same early 500 box as D/F
    finalDrive: 4.875, // 8/39 — the Sport's taller axle, later reused on the 500 R
    gears: [3.7, 2.067, 1.3, 0.875],
    rearWeight: 0.60,
    wheelbase: 1.84,
    wheelRadius: 0.25,
    halfTrack: 0.56,
    cda: 0.78, // trimmed to the published 105 km/h with the 8/39 axle
  },
};

export const FIAT_500_D = {
  id: 'fiat-500-d',
  label: '500 D',
  name: 'Fiat 500 D',
  years: '1960–1965',
  cc: 499.5,
  engine: '499.5 cc air-cooled OHV I2 (Weber 26 IMB4)',
  hp: 17.5, kw: 12.9, hpRpm: 4400,
  torque: 35, torqueRpm: 3500, // autobelle: 3.6 kgm SAE @ 3500
  mass: 500,
  topSpeed: 95,
  zeroTo100: null,
  idleRpm: 900,
  redline: 5000,
  sound: { lilt: 0.22, brightness: 0.4, clatter: 0.85, starter: { drive: 'direct', whine: 360, chatter: 32, sag: 0.17 } },
  gearbox: '4-speed manual · 2nd–4th synchronized',
  layout: 'RR · rear engine / RWD',
  size: '2.97 x 1.32 x 1.33 m',
  wheelbase: 1.84,
  tank: 21,
  length: 2.97,
  sprite: 'fiat-500',
  paint: 'cinquecento',
  defaultColor: '500-verde',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The family car: the Sport’s 499.5 cc engine softened to 17.5 CV, a folding rear seat, four-seat homologation and the old 8/41 axle. Still with rear-hinged “suicide” doors.',
  physics: {
    reverseRatio: 5.14, // Fiat data sheet
    finalDrive: 5.125, // 8/41
    gears: [3.7, 2.067, 1.3, 0.875],
    rearWeight: 0.58, // ~42/58 front/rear
    wheelbase: 1.84,
    wheelRadius: 0.25,
    halfTrack: 0.56,
    cda: 0.99, // trimmed to the published 95 km/h
  },
};

export const FIAT_500_F = {
  id: 'fiat-500-f',
  label: '500 F',
  name: 'Fiat 500 F',
  years: '1965–1972',
  cc: 499.5,
  engine: '499.5 cc air-cooled OHV I2 (Weber 26 IMB4)',
  hp: 18, kw: 13.2, hpRpm: 4600,
  torque: 36, torqueRpm: 3500, // ~
  mass: 520,
  topSpeed: 95,
  zeroTo100: null,
  idleRpm: 900,
  redline: 5000,
  sound: { lilt: 0.21, brightness: 0.42, clatter: 0.82, starter: { drive: 'direct', whine: 370, chatter: 32, sag: 0.16 } },
  gearbox: '4-speed manual · 2nd–4th synchronized',
  layout: 'RR · rear engine / RWD',
  size: '2.97 x 1.32 x 1.33 m',
  wheelbase: 1.84,
  tank: 22,
  length: 2.97,
  sprite: 'fiat-500',
  paint: 'cinquecento',
  defaultColor: '500-azzurro',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The one everybody remembers: front-hinged doors at last, a stronger gearbox, 18 CV and a 22 L tank. The base model beside the Lusso, and the 500 that became Lupin III’s car.',
  physics: {
    reverseRatio: 5.14, // Fiat data sheet
    finalDrive: 5.125, // 8/41
    gears: [3.7, 2.067, 1.3, 0.875],
    rearWeight: 0.58,
    wheelbase: 1.84,
    wheelRadius: 0.25,
    halfTrack: 0.56,
    cda: 1.02, // trimmed to the published 95 km/h at the heavier kerb weight
  },
};

// The last of the line: the 500 R borrowed the 126's 594 cc twin, detuned to
// 18 CV, but kept the Sport's tall 8/39 axle for 100 km/h (Italian Wikipedia,
// Fiat Group Press, Axel Gerstl data sheet: 18 PS, 3.7 mkg, ~100 km/h).
export const FIAT_500_R = {
  id: 'fiat-500-r',
  label: '500 R',
  name: 'Fiat 500 R',
  years: '1972–1975',
  cc: 594,
  engine: '594 cc air-cooled OHV I2 (126-derived, Weber 24 IMB)',
  hp: 18, kw: 13.2, hpRpm: 4000,
  torque: 36.3, torqueRpm: 2800, // 3.7 mkg @ 2800 (Axel Gerstl)
  mass: 530,
  topSpeed: 100,
  zeroTo100: null,
  idleRpm: 900,
  redline: 5000,
  sound: { lilt: 0.21, brightness: 0.44, clatter: 0.8, starter: { drive: 'direct', whine: 380, chatter: 32, sag: 0.16 } },
  gearbox: '4-speed manual · 1st unsynchronized',
  layout: 'RR · rear engine / RWD',
  size: '2.97 x 1.32 x 1.33 m',
  wheelbase: 1.84,
  tank: 21,
  length: 2.97,
  sprite: 'fiat-500',
  paint: 'cinquecento',
  defaultColor: '500-giallo',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  note: 'The last Cinquecento: the 126’s 594 cc twin detuned to 18 CV, the Sport’s 8/39 axle and pressed-steel wheels. Plainer than the Lusso, sold on beside the 126 until 1975.',
  physics: {
    reverseRatio: 4.024, // Fiat data sheet; later 3.25-first box
    finalDrive: 4.875, // 8/39, from the Nuova 500 Sport
    gears: [3.7, 2.067, 1.3, 0.875],
    rearWeight: 0.58,
    wheelbase: 1.84,
    wheelRadius: 0.25,
    halfTrack: 0.56,
    cda: 0.80, // trimmed to the published 100 km/h
  },
};

// Carlo Abarth's homologation special, unveiled at the 1963 Turin Show on the
// 500 D floorpan: 593.7 cc, raised-compression pistons, a hotter cam, a finned
// alloy sump, a Solex C 28 PBJ and the engine lid propped open to cool it.
// FCA Heritage gives 27 hp at 5,000 and 120 km/h; 1,000 were sold in four
// months. The 695 SS added 689.5 cc, 38 PS and the taller 4.333 axle — gearset
// and axle ratios from the motor-car.net Abarth 595/695 data sheet.
export const ABARTH_595 = {
  id: 'abarth-595',
  label: '595',
  name: 'Fiat-Abarth 595',
  years: '1963–1971',
  cc: 593.7,
  engine: '593.7 cc air-cooled OHV I2 (Abarth cam, Solex C 28 PBJ)',
  hp: 27, kw: 19.9, hpRpm: 5000,
  torque: 39, torqueRpm: 4000, // ~37.7 Nm derived from 27 PS @ 5000
  mass: 500,
  topSpeed: 120,
  zeroTo100: null,
  aiSkill: 0.56, // short-wheelbase Abarth: pure pursuit needs slower corners
  idleRpm: 900,
  redline: 6000,
  sound: { lilt: 0.18, brightness: 0.65, clatter: 0.7, starter: { drive: 'direct', whine: 420, chatter: 36, sag: 0.12 } },
  gearbox: '4-speed manual · 2nd–4th synchronized',
  layout: 'RR · rear engine / RWD',
  size: '2.97 x 1.32 x 1.34 m',
  wheelbase: 1.84,
  tank: 21,
  length: 2.97,
  sprite: 'fiat-500',
  paint: 'cinquecento',
  defaultColor: '500-bianco',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  specBarMax: { power: 35, torque: 50, vmax: 130 },
  note: 'The scorpion’s first 500: a 594 cc twin with raised-compression pistons, a hotter cam, a finned alloy sump and the engine lid permanently propped open. 27 PS, and 1,000 built in four months for homologation.',
  physics: {
    reverseRatio: 5.14, // ~ 500 D/F box as fitted to the Abarth
    finalDrive: 5.125, // 8/41
    gears: [3.7, 2.067, 1.3, 0.875],
    rearWeight: 0.58,
    wheelbase: 1.84,
    wheelRadius: 0.25,
    halfTrack: 0.56,
    cda: 0.67, // trimmed to FCA Heritage's 120 km/h
  },
};

export const ABARTH_695_SS = {
  id: 'abarth-695-ss',
  label: '695 SS',
  name: 'Fiat Abarth 695 SS',
  years: '1966–1971',
  cc: 689.5,
  engine: '689.5 cc air-cooled OHV I2 (Abarth head, Solex 34 PBIC)',
  hp: 38, kw: 28, hpRpm: 5200,
  torque: 57, torqueRpm: 4000, // factory figure
  mass: 500,
  topSpeed: 140,
  zeroTo100: null,
  aiSkill: 0.52, // 38 PS in a 1.84 m wheelbase: the tail steps out easily
  idleRpm: 1000,
  redline: 6500,
  sound: { lilt: 0.15, brightness: 0.8, clatter: 0.6, starter: { drive: 'direct', whine: 450, chatter: 38, sag: 0.1 } },
  gearbox: '4-speed manual · non-synchronized',
  layout: 'RR · rear engine / RWD',
  size: '2.97 x 1.34 x 1.34 m', // flared arches
  wheelbase: 1.84,
  tank: 21,
  length: 2.97,
  sprite: 'fiat-500',
  paint: 'cinquecento',
  defaultColor: '500-giallo',
  spriteWidthPx: 640,
  spriteScale: 0.53,
  specBarMax: { power: 45, torque: 65, vmax: 150 },
  note: 'The one that mattered: 689.5 cc, 9.8:1 and 38 PS on the taller 4.333 axle for 140 km/h. Flared arches over 10-inch Campagnolo wheels, a twin exhaust and the open engine lid. About 1,000 built, ~150 survive.',
  physics: {
    reverseRatio: 5.14, // ~ 500 D/F box as fitted to the Abarth
    finalDrive: 4.333, // motor-car.net Abarth 595/695 sheet (8/39 is the standard 500 R)
    gears: [3.7, 2.067, 1.3, 0.875],
    rearWeight: 0.58,
    wheelbase: 1.84,
    wheelRadius: 0.255, // 10-inch Campagnolo wheels
    halfTrack: 0.72, // 1,435 mm wide-arched track
    cda: 0.70, // trimmed to the published ~140 km/h
  },
};

export const FIAT_500_VARIANTS = [
  FIAT_500_N, FIAT_500_SPORT, FIAT_500_D, FIAT_500_F, FIAT_500_R,
  ABARTH_595, ABARTH_695_SS,
];

// Legacy name for callers that still import the original single-model spec.
export const FIAT_500_NUOVA = FIAT_500_N;

// The F40: Enzo's last road car, and the first real supercar in the roster.
// Gearset and final drive are the documented production numbers (2.77 / 1.71 /
// 1.23 / 0.96 / 0.77, final 2.90); the 43/57 balance, 335/35 R17 rear tyres and
// Cd 0.34 give the physics its weight bias, wheel radius and drag area. cda is
// trimmed so the sim matches the 324 km/h factory claim (independent tests
// measured 315-321). Sources: Ferrari official F40 data, Wikipedia,
// supercars.net US-spec sheet, UltimateSpecs, Motor Matchup (weight split).
export const FERRARI_F40 = {
  id: 'ferrari-f40',
  name: 'Ferrari F40',
  years: '1987–1992',
  cc: 2936,
  engine: '2,936 cc twin-turbo DOHC V8 (Tipo F120A)',
  hp: 478, kw: 352, hpRpm: 7000,
  torque: 577, torqueRpm: 4000,
  mass: 1235, // kerb; 1,100 kg dry, ~1,254 kg in other sources
  topSpeed: 324, // factory claim; Road & Track 315, Sport Auto / AMS 321
  zeroTo100: 4.1, // published 4.0-4.7 s depending on the test
  aiSkill: 0.6, // 478 hp in a short-wheelbase mid-engined chassis
  idleRpm: 1100,
  redline: 7750,
  cylinders: 8,
  turbo: true,
  sound: {
    lilt: 0, brightness: 1, clatter: 0.3,
    harmonics: [1, 0.82, 0.58, 0.4, 0.28, 0.18, 0.1], // even V8: richer than the pushrod fours
    starter: { drive: 'geared', whine: 1150, chatter: 44, sag: 0.05 },
  },
  gearbox: '5-speed manual',
  layout: 'MR · mid engine / RWD',
  size: '4.43 x 1.97 x 1.12 m',
  wheelbase: 2.45,
  tank: 120,
  length: 4.43,
  sprite: 'ferrari-f40',
  paint: 'ferrari',
  defaultColor: 'f40-rosso',
  spriteWidthPx: 614, // measured ink width of Ferrari F40.png (640x480 canvas)
  spriteScale: 0.53,
  note: 'Enzo’s final masterpiece: 478 PS from 2.9 litres of twin-turbo V8 in a Kevlar and carbon-fibre tub, 1,100 kg dry. No radio, no door handles, no carpets — 1,311 cars, all delivered in Rosso Corsa.',
  specBarMax: { power: 500, torque: 600, vmax: 330 },
  physics: {
    reverseRatio: 3.179, // manual: 9.220 overall / 2.90 final
    finalDrive: 2.90,
    gears: [2.77, 1.71, 1.23, 0.96, 0.77],
    rearWeight: 0.57, // 43/57 front/rear, engine behind the seats
    wheelbase: 2.45,
    wheelRadius: 0.333, // Pirelli P-Zero 335/35 R17 rear
    halfTrack: 0.803, // 1,606 mm rear track
    cda: 0.66, // Cd 0.34 x ~1.94 m²; trimmed to the published 324 km/h
  },
};

// First-generation Prius (XW10, NHW11 for the global market). The world's
// first mass-produced hybrid: a 1NZ-FXE Atkinson four, a 33 kW MG2 with 350 Nm
// from rest and a 1.78 kWh Ni-MH pack. Engine figures below are the real 1NZ
// numbers; the 101 hp in `hp` is Toyota's combined system rating. Drag area is
// trimmed to the governed 160 km/h; the eCVT has one planetary ratio, so the
// controller in HybridDrive picks engine rpm instead of the wheels doing it.
// Sources: Wikipedia "Toyota Prius (XW10)", auto-data.net NHW11 specs,
// Toyota UK history (Cd 0.29), eCRoTech power-split device (3.905 final drive).
export const PRIUS_XW10 = {
  id: 'prius-xw10',
  name: 'Toyota Prius (XW10)',
  years: '2000–2003', // NHW11; the Japan-only NHW10 ran 1997–2001
  cc: 1497,
  engine: '1,497 cc DOHC VVT-i Atkinson I4 (1NZ-FXE) + 33 kW MG2',
  hp: 101, kw: 75, hpRpm: 4500, // combined system; engine alone makes 70 hp / 52 kW
  torque: 110, torqueRpm: 4200, // engine; the motor adds 350 Nm from 0 rpm
  mass: 1254,
  topSpeed: 160,
  zeroTo100: 13.4,
  aiSkill: 0.62,
  idleRpm: 1000,
  redline: 5000,
  cylinders: 4,
  fuelInjected: true, // EFI: pumps and primes instead of needing a choke
  sound: {
    lilt: 0, brightness: 0.6, clatter: 0.35,
    motor: { baseHz: 60, hzPerRpm: 0.32, harmonic: 2.01, volume: 0.06, regenPitch: 1.35 },
    starter: { drive: 'geared', whine: 820, chatter: 40, sag: 0.08 },
  },
  gearbox: '1-speed eCVT · power-split',
  layout: 'FF · transverse engine / FWD',
  size: '4.308 x 1.695 x 1.463 m',
  wheelbase: 2.55,
  tank: 50,
  length: 4.308,
  sprite: 'prius',
  paint: 'prius',
  defaultColor: 'pri-silver',
  spriteWidthPx: 634, // measured ink width of Toyota Prius XW10.png (640x480)
  spriteScale: 0.53,
  note: 'The car that made hybrids mainstream: a Kammback tail with Cd 0.29, 70 hp from 1.5 litres on the Atkinson cycle, and a 44 hp electric motor that fills in from a standstill. About 123,000 first-generation cars were built.',
  specBarMax: { power: 120, torque: 150, vmax: 200 },
  hybrid: hybridPreset('power-split-gen1'),
  physics: {
    drive: 'fwd',
    finalDrive: 3.905,
    gears: [1.0], // single planetary ratio; rpm comes from HybridDrive
    rearWeight: 0.45, // engine ahead of the axle, battery low under the rear seat
    wheelbase: 2.55,
    wheelRadius: 0.31,
    halfTrack: 0.74,
    cda: 0.66, // Cd 0.29 x ~2.5 m2; no electronic governor
  },
};

// GM EV1 (Gen I, 1997): the first modern mass-produced purpose-built EV.
// 102 kW / 150 Nm AC induction motor with flat torque from 0 to 7,000 rpm,
// single-speed 10.946:1 transaxle and a 16.5 kWh lead-acid pack. Cd 0.19 with
// a published CdA of 0.367 m2 — the drag area goes straight into `cda`, no
// tuning needed. Published top speed ~129 km/h; no electronic governor. Sources:
// Wikipedia (dimensions, CdA, motor, battery), AutoZine (R&T 0-60 7.9 s),
// V212 EV1 archive (10.946 reduction, factory paint codes).
export const GM_EV1 = {
  id: 'gm-ev1',
  name: 'GM EV1',
  years: '1997–1999',
  engine: '102 kW AC induction motor · 16.5 kWh lead-acid',
  hp: 137, kw: 102, hpRpm: 7000,
  torque: 150, torqueRpm: 0, // flat from 0 to 7,000 rpm
  mass: 1400, // lead-acid Gen I; NiMH Gen II was 1,319 kg
  topSpeed: 129,
  zeroTo100: 8.9, // from the published 0-60 mph of 7.9 s (Road & Track)
  aiSkill: 0.6, // heavy, narrow low-rolling-resistance tires
  redline: 13000,
  sound: {
    brightness: 0.9, clatter: 0.15, cylinders: 4,
    motor: { baseHz: 80, hzPerRpm: 0.45, harmonic: 3, volume: 0.075, regenPitch: 1.4 },
    starter: { drive: 'geared', whine: 900, chatter: 44, sag: 0.05 },
  },
  gearbox: 'Single-speed reduction · 10.946:1',
  layout: 'FF · transverse front motor / FWD',
  size: '4.310 x 1.770 x 1.280 m',
  wheelbase: 2.51,
  tank: null,
  length: 4.31,
  sprite: 'ev1',
  paint: 'ev1',
  defaultColor: 'ev1-red',
  spriteWidthPx: 608, // measured ink width of GM EV1.png (640x480 canvas)
  spriteScale: 0.53,
  note: 'Lease-only, never sold: 1,117 built, then nearly all reclaimed and crushed. An aluminium spaceframe, a 0.19 drag coefficient and 150 Nm from zero rpm made it a genuine revolution — and a cautionary tale.',
  specBarMax: { power: 160, torque: 200, vmax: 160 },
  hybrid: hybridPreset('battery-electric-gen1'),
  physics: {
    drive: 'fwd',
    finalDrive: 10.946,
    gears: [1.0], // single-speed transaxle
    rearWeight: 0.52, // motor up front, batteries low down and behind the seats
    wheelbase: 2.51,
    wheelRadius: 0.292, // P175/65R14 Michelin Proxima
    halfTrack: 0.72,
    cda: 0.367, // published CdA, not an estimate
  },
};

// 1978 FJ40 — the short-wheelbase, hardtop 40 Series with the 2F six. The
// first 4WD in the roster: a part-time system with a locked centre (an even
// 50/50 torque split) and a driver-selectable two-speed transfer case. Toyota's
// own 40 Series page gives the 1,480 kg kerb mass and 3,840 x 1,665 x 1,950 mm
// body; the H42 gearset and 1.959 low range come from the Toyota transmission
// tables (Marks 4WD / ih8mud), and the F-engine figures from Wikipedia's F/2F
// pages. Redline, drag area and CG height are game estimates, marked ~.
export const LAND_CRUISER_J40 = {
  id: 'land-cruiser-j40',
  name: 'Toyota Land Cruiser (J40)',
  years: '1975–1984', // the 2F-engined FJ40; the 40 Series itself ran 1960–84
  cc: 4230,
  engine: '4,230 cc OHV inline-six (2F)',
  hp: 135, kw: 101, hpRpm: 3600,
  torque: 284, torqueRpm: 2000, // Toyota 1977/78 sheets: 284 Nm (210 lb-ft); period tests quote 1,800–2,200 rpm
  mass: 1480,
  topSpeed: 130,
  zeroTo100: 16, // period road-test estimate
  aiSkill: 0.55, // tall, heavy and slow-steering: gentle corner targets
  idleRpm: 650,
  redline: 4200, // ~; Toyota never published a redline for the 2F
  cylinders: 6,
  sound: {
    lilt: 0, brightness: 0.3, clatter: 0.55,
    harmonics: [1, 0.78, 0.52, 0.36, 0.24, 0.15, 0.09], // even pushrod six
    starter: { drive: 'geared', whine: 700, chatter: 38, sag: 0.07 },
  },
  gearbox: '4-speed manual · 2-speed transfer case',
  layout: 'FR · front engine / part-time 4WD',
  size: '3.84 x 1.67 x 1.95 m',
  wheelbase: 2.285,
  tank: 70, // 18.5 US gal early cars, 22 gal later
  length: 3.84,
  sprite: 'land-cruiser',
  paint: 'landcruiser',
  defaultColor: 'lc-mustard',
  spriteWidthPx: 596, // measured ink width of Toyota Land Cruiser J40.png
  spriteScale: 0.53,
  note: 'The original go-anywhere Toyota. A cast-iron 2F six, leaf springs and a low-range transfer case that made the 40 Series a legend from the Australian outback to the Irish Army. Slow, thirsty and almost indestructible.',
  specBarMax: { power: 160, torque: 300, vmax: 160 },
  physics: {
    drive: 'awd',
    torqueSplit: 0.5, // locked centre, as on part-time 4x4 in four-wheel drive
    transferCases: [1.0, 1.959], // high / low (1975–80 one-piece case)
    reverseRatio: 4.271,
    finalDrive: 4.11,
    gears: [3.555, 2.292, 1.410, 1.0], // H42, 1974–83
    rearWeight: 0.45, // heavy cast-iron six ahead of the axle
    wheelbase: 2.285,
    wheelRadius: 0.39, // ~7.00-15 crossply on the short-wheelbase FJ40
    halfTrack: 0.70, // 1,400 mm track
    cgHeight: 0.80, // ~ tall hardtop: more load transfer than a saloon
    cda: 2.67, // ~ boxy 4x4; trimmed to the published ~130 km/h
  },
};

// 1976 BJ40 — the same short-wheelbase 40 Series with Toyota's B diesel four.
// The first diesel in the roster: compression ignition, no choke or flooding,
// a governed ~3,500 rpm and a 4.56 axle. Wikipedia's B-engine page gives
// 2,977 cc / 80 PS / 191 Nm (85 PS / 196 Nm later); Australian 40 Series
// sheets quote 80 hp @ 3,600 and ~105 km/h. The body, H42 gearset and 1.959
// low range are shared with the 2F FJ40 above. Redline and cda are estimates;
// cda is trimmed to the published ~105 km/h as for the other cars.
export const LAND_CRUISER_BJ40 = {
  id: 'land-cruiser-bj40',
  name: 'Toyota Land Cruiser BJ40',
  years: '1974–1980',
  cc: 2977,
  engine: '2,977 cc indirect-injection diesel inline-four (B)',
  hp: 84, kw: 62, hpRpm: 3600,
  torque: 196, torqueRpm: 2200,
  mass: 1580,
  topSpeed: 105,
  zeroTo100: 25,
  aiSkill: 0.45, // slower, heavier off the line than the 2F six
  idleRpm: 700,
  redline: 3500, // ~ governed; Toyota never published a redline for the B
  cylinders: 4,
  diesel: true, // compression ignition: glow plugs, knock, no choke or flood
  sound: {
    lilt: 0.04, brightness: 0.22, clatter: 0.85,
    harmonics: [1, 0.4, 0.22, 0.13, 0.08], // hard, low diesel knock
    starter: { drive: 'geared', whine: 620, chatter: 38, sag: 0.12 },
  },
  gearbox: '4-speed manual · 2-speed transfer case',
  layout: 'FR · front engine / part-time 4WD',
  size: '3.84 x 1.67 x 1.95 m',
  wheelbase: 2.285,
  tank: 62, // SWB diesel tank; the FJ40's later cars held ~70 L
  length: 3.84,
  sprite: 'land-cruiser',
  paint: 'landcruiser',
  defaultColor: 'lc-olive',
  spriteWidthPx: 596,
  spriteScale: 0.53,
  note: 'The diesel 40: the B four trades the six\'s torque for economy and a slow, thumpy pull. Leaf springs, locking hubs and the same low-range case — just 105 km/h and a lot of oil-fumed character.',
  specBarMax: { power: 100, torque: 220, vmax: 130 },
  physics: {
    drive: 'awd',
    torqueSplit: 0.5,
    transferCases: [1.0, 1.959],
    reverseRatio: 4.271,
    finalDrive: 4.56, // diesel axle: the petrol FJ40 used 4.11
    gears: [3.555, 2.292, 1.410, 1.0], // H42
    rearWeight: 0.45,
    wheelbase: 2.285,
    wheelRadius: 0.39,
    halfTrack: 0.70,
    cgHeight: 0.80,
    cda: 2.85, // ~ trimmed to the published ~105 km/h
  },
};

// 1968 FJ40 — the carburetted 3.9-litre F six, the original short-wheelbase
// petrol Land Cruiser. Toyota's 75-year lineage gives 3,878 cc / 125 PS @
// 3,600 / 2285 mm; the three-speed ratios and 2.313 low range come from the
// Toyota transmission tables via Marks 4WD. Redline and cda are estimates.
export const LAND_CRUISER_FJ40_F = {
  id: 'fj40-f',
  name: 'Toyota Land Cruiser FJ40 (F)',
  years: '1963–1975',
  cc: 3878,
  engine: '3,878 cc OHV inline-six (F)',
  hp: 125, kw: 93, hpRpm: 3600,
  torque: 283, torqueRpm: 2000,
  mass: 1480,
  topSpeed: 125,
  zeroTo100: 18,
  aiSkill: 0.50,
  idleRpm: 650,
  redline: 3900, // ~; Toyota never published a redline for the F
  cylinders: 6,
  sound: {
    lilt: 0, brightness: 0.28, clatter: 0.58,
    harmonics: [1, 0.78, 0.52, 0.36, 0.24, 0.15, 0.09],
    starter: { drive: 'geared', whine: 680, chatter: 38, sag: 0.07 },
  },
  gearbox: '3-speed manual · 2-speed transfer case',
  layout: 'FR · front engine / part-time 4WD',
  size: '3.84 x 1.67 x 1.95 m',
  wheelbase: 2.285,
  tank: 70,
  length: 3.84,
  sprite: 'land-cruiser',
  paint: 'landcruiser',
  defaultColor: 'lc-dune',
  spriteWidthPx: 596,
  spriteScale: 0.53,
  note: 'The original six: 3.9 litres, a single downdraught carb and 125 PS through a three-speed box. Lower-geared and slower than the 2F, with the same leaf-sprung, go-anywhere chassis.',
  specBarMax: { power: 150, torque: 300, vmax: 150 },
  physics: {
    drive: 'awd',
    torqueSplit: 0.5,
    transferCases: [1.0, 2.313], // early one-piece case
    reverseRatio: 3.676,
    finalDrive: 4.11,
    gears: [2.757, 1.691, 1.0], // early three-speed
    rearWeight: 0.45,
    wheelbase: 2.285,
    wheelRadius: 0.39,
    halfTrack: 0.70,
    cgHeight: 0.80,
    cda: 2.75, // ~ trimmed to the published ~125 km/h
  },
};

// 1980 FJ40 — the square-grille, 1979-on US car: still the 2F six, but with a
// 3.70 axle for freeway cruising. Wikipedia's J40 timeline records the 4.11 ->
// 3.70 change and the new grille bezels for 1979. Same body and audio as the
// 1975-84 FJ40; only the axle and mass change.
export const LAND_CRUISER_FJ40_1979 = {
  id: 'fj40-1979',
  name: 'Toyota Land Cruiser FJ40 (1979+)',
  years: '1979–1984',
  cc: 4230,
  engine: '4,230 cc OHV inline-six (2F)',
  hp: 135, kw: 101, hpRpm: 3600,
  torque: 284, torqueRpm: 2000,
  mass: 1540,
  topSpeed: 130,
  zeroTo100: 16,
  aiSkill: 0.52,
  idleRpm: 650,
  redline: 4200,
  cylinders: 6,
  sound: {
    lilt: 0, brightness: 0.3, clatter: 0.55,
    harmonics: [1, 0.78, 0.52, 0.36, 0.24, 0.15, 0.09],
    starter: { drive: 'geared', whine: 700, chatter: 38, sag: 0.07 },
  },
  gearbox: '4-speed manual · 2-speed transfer case',
  layout: 'FR · front engine / part-time 4WD',
  size: '3.84 x 1.67 x 1.95 m',
  wheelbase: 2.285,
  tank: 70,
  length: 3.84,
  sprite: 'land-cruiser',
  paint: 'landcruiser',
  defaultColor: 'lc-white',
  spriteWidthPx: 596,
  spriteScale: 0.53,
  note: 'The freeway-era FJ40: square grille bezels, optional power steering and a taller 3.70 axle. The same cast-iron 2F, now happier at speed and just as happy off it.',
  specBarMax: { power: 160, torque: 300, vmax: 160 },
  physics: {
    drive: 'awd',
    torqueSplit: 0.5,
    transferCases: [1.0, 1.959],
    reverseRatio: 4.271,
    finalDrive: 3.70,
    gears: [3.555, 2.292, 1.410, 1.0], // H42
    rearWeight: 0.45,
    wheelbase: 2.285,
    wheelRadius: 0.39,
    halfTrack: 0.70,
    cgHeight: 0.80,
    cda: 2.62, // ~ trimmed to the published ~130 km/h
  },
};

// 1997 BJ50 Bandeirante — the Brazilian short-wheelbase 40 Series continuation
// with the 14B direct-injection diesel and a five-speed box. Wikipedia's B
// engine page gives 3,661 cc / 98 PS @ 3,400 / 240 Nm @ 1,800. Reuses the
// 40 Series hardtop sprite; the distinct grille is a paint/trim idea for later.
export const LAND_CRUISER_BJ50 = {
  id: 'bj50-bandeirante',
  name: 'Toyota Bandeirante (BJ50)',
  years: '1994–2001',
  cc: 3661,
  engine: '3,661 cc direct-injection diesel inline-four (14B)',
  hp: 98, kw: 72, hpRpm: 3400,
  torque: 240, torqueRpm: 1800,
  mass: 1700,
  topSpeed: 115,
  zeroTo100: 22,
  aiSkill: 0.42,
  idleRpm: 650,
  redline: 3400, // ~ governed
  cylinders: 4,
  diesel: true,
  sound: {
    lilt: 0.04, brightness: 0.25, clatter: 0.9,
    harmonics: [1, 0.4, 0.22, 0.13, 0.08],
    starter: { drive: 'geared', whine: 650, chatter: 38, sag: 0.12 },
  },
  gearbox: '5-speed manual · 2-speed transfer case',
  layout: 'FR · front engine / part-time 4WD',
  size: '3.84 x 1.67 x 1.95 m',
  wheelbase: 2.285,
  tank: 70,
  length: 3.84,
  sprite: 'land-cruiser',
  paint: 'landcruiser',
  defaultColor: 'lc-rustic',
  spriteWidthPx: 596,
  spriteScale: 0.53,
  note: 'The Brazilian survivor: Toyota kept building the short 40 through 2001, eventually with the 14B direct-injection diesel and a five-speed. Rustic, frugal and utterly unpretentious.',
  specBarMax: { power: 120, torque: 260, vmax: 130 },
  physics: {
    drive: 'awd',
    torqueSplit: 0.5,
    transferCases: [1.0, 1.959],
    reverseRatio: 4.84, // H55F
    finalDrive: 4.56,
    gears: [4.84, 2.61, 1.51, 1.00, 0.84], // H55F five-speed
    rearWeight: 0.45,
    wheelbase: 2.285,
    wheelRadius: 0.39,
    halfTrack: 0.70,
    cgHeight: 0.80,
    cda: 2.57, // ~ trimmed to the published ~115 km/h
  },
};

// The short-wheelbase 40 Series family. All five share one sprite and one
// palette; MODELS keeps the original slots in place so saved builds survive.
export const LAND_CRUISER_VARIANTS = [
  LAND_CRUISER_FJ40_F,
  LAND_CRUISER_J40,
  LAND_CRUISER_FJ40_1979,
  LAND_CRUISER_BJ40,
  LAND_CRUISER_BJ50,
];

// 1937 C2P light artillery tractor — the first tracked machine in the roster.
// Based on the TKS tankette's running gear but with an open crew compartment,
// a rear-mounted Fiat 122B six and side clutches for steering. Wikipedia gives
// the 2,750 kg mass, 2.85 x 1.82 x 1.65 m size, 46 hp at 2,600 rpm, 40 km/h on
// road and 20 km/h across country; the 4-forward/1-reverse gearbox is confirmed
// by period sources. Individual ratios, final drive, sprocket size, drag area
// and the clutch/brake coefficients are game estimates, marked ~ below.
export const C2P = {
  id: 'c2p',
  name: 'C2P',
  years: '1937–1939',
  cc: 2952,
  engine: '2,952 cc Fiat 122B (PZInż 367) inline-six',
  hp: 46, kw: 34, hpRpm: 2600,
  torque: 135, torqueRpm: 2200, // ~: power figure is published, peak torque is not
  mass: 2750,
  topSpeed: 40, // published road maximum; cross-country is governed separately
  aiSkill: 0.4, // slow and clumsy on clutch steering: gentle corner targets
  idleRpm: 450,
  redline: 3000, // ~; 2,600 rpm is the published maximum-power speed
  cylinders: 6,
  sound: {
    lilt: 0.015, brightness: 0.28, clatter: 0.7,
    harmonics: [1, 0.82, 0.61, 0.42, 0.27, 0.16, 0.1], // even-firing six
    starter: { drive: 'geared', whine: 620, chatter: 40, sag: 0.08 },
    tracks: { linkPitch: 0.14, clatter: 0.8, brightness: 0.35, brakeSqueal: 0.75 },
  },
  gearbox: '4-speed manual · clutch-and-brake steering',
  layout: 'rear engine · tracked',
  size: '2.85 x 1.82 x 1.65 m',
  wheelbase: 2.0, // display only; track physics uses the contact patch
  tank: 70,
  length: 2.85,
  sprite: 'c2p',
  paint: 'c2p',
  defaultColor: 'c2p-olive',
  spriteWidthPx: 626, // measured ink width of C2P.png (640x480 canvas)
  spriteScale: 0.52,
  note: 'Poland\'s small artillery tractor: a TKS tankette chassis with its turret removed, four men in the open and side clutches for steering. Built to tow the 40 mm Bofors gun, it could hustle the gun along at 30–40 km/h where the earlier C4P managed 12. Only two survive today.',
  specBarMax: { power: 160, torque: 300, vmax: 160 },
  physics: {
    type: 'tracked',
    trackGauge: 1.45, // ~ centre-to-centre, from the 1.82 m overall width
    contactLength: 2.1, // ~ ground contact of the four-wheel bogies
    sprocketRadius: 0.22, // ~ effective drive radius
    inertiaFactor: 1.6, // ~ yaw inertia as a multiple of mass
    cda: 3.4, // ~ open boxy hull; no electronic speed governor
    rollingResistance: 0.045, // steel links on road wheels
    lateralStiffness: 45, // grousers resist sideways scrub
    yawDamping: 1.5, // ~ track scrub resisting rotation
    yawDampingQuad: 0.2, // ~ scrub rise at high yaw rates
    softGroundBonus: 0.3, // wide tracks float better than tires on turf
    // No speed-limit governor; `speedLimit`/`offRoadSpeedLimit` are not applied.
    steering: {
      type: 'clutch-brake',
      clutchStart: 0.05, // lever travel before the inside clutch slips
      brakeStart: 0.3, // lever travel before the inside brake bites
      clutchCut: 1.0, // share of inside-track torque handed to the outside
      brakeForce: 3.2, // m/s^2 at full brake pressure
      dragInside: 0.45, // m/s^2 of drag from a declutched track
    },
    reverseRatio: 4.0, // ~
    finalDrive: 5.4, // ~
    gears: [3.6, 2.1, 1.35, 1.0], // ~ only the 4+1 count is documented
  },
};

// 1936 C4P half-track artillery tractor — the wz. 34 half-track lorry in its
// best-known form. A reinforced Polski Fiat 621 front axle steers; the rear
// axle was replaced by Kégresse-style rubber-and-steel tracks driven by the
// same 46 hp Fiat 122B six. Wikipedia and Derela's monograph give the 3 t mass,
// 4.7 x 1.9 x 2.35 m size, 30–35 km/h road speed, 4+1 gearbox with an off-road
// reducer, 300 mm track width, 1.47 m wheel/track centres and drum brakes on
// both axles. Ratios, reducer value and drag area are estimates, marked ~.
export const C4P = {
  id: 'c4p',
  name: 'C4P',
  years: '1935–1938',
  cc: 2952,
  engine: '2,952 cc Fiat 122B (PZInż 367) inline-six',
  hp: 46, kw: 34, hpRpm: 2600,
  torque: 135, torqueRpm: 2200, // ~: the published figure is power, not torque
  mass: 3000,
  topSpeed: 35, // published range is 30–35 km/h
  aiSkill: 0.4, // long, top-heavy and slow to turn; gentle corner targets
  idleRpm: 450,
  redline: 3000, // ~
  cylinders: 6,
  sound: {
    lilt: 0.015, brightness: 0.26, clatter: 0.65,
    harmonics: [1, 0.82, 0.61, 0.42, 0.27, 0.16, 0.1],
    starter: { drive: 'geared', whine: 620, chatter: 40, sag: 0.08 },
    tires: { width: 1.3, pitch: 0.9, squeal: 0.8 }, // front truck tires
    tracks: { linkPitch: 0.13, clatter: 0.55, brightness: 0.4, brakeSqueal: 0.5 },
  },
  gearbox: '4-speed manual · off-road reducer',
  layout: 'front engine · half-track / rear tracks driven',
  size: '4.70 x 1.90 x 2.35 m',
  wheelbase: 3.4, // ~; 4.54/4.84/5.25 m frame lengths are documented
  tank: 90,
  length: 4.7,
  sprite: 'c4p-halftrack',
  paint: 'c4p',
  defaultColor: 'c4p-brwget',
  spriteWidthPx: 621, // measured ink width of C4P.png (640x480 canvas)
  spriteScale: 0.45,
  note: 'Half a truck and half a tank. Edward Habich bolted Kégresse-style rubber-and-steel tracks onto the Polski Fiat 621 lorry, kept the front axle for steering and made a tractor that could pull a 120 mm gun where ordinary trucks bogged down. About 400 wz. 34 half-tracks were built, at least 80 of them C4P artillery tractors. Thirsty and underpowered, but it worked.',
  specBarMax: { power: 160, torque: 300, vmax: 160 },
  physics: {
    type: 'halftrack',
    wheelbase: 3.4, // ~
    frontWeight: 0.4, // ~; the track bogies carry most of the weight
    halfTrack: 0.735, // 1.47 m wheel / track centres, as published
    wheelRadius: 0.45, // ~ truck tire
    sprocketRadius: 0.22, // ~
    contactLength: 1.6, // ~ rear bogie contact patch
    cda: 3.8, // ~ tall cab and open bed; trimmed to the published speed
    rollingResistance: 0.025,
    cgHeight: 0.75, // ~ high cab and crew benches
    inertiaFactor: 1.9,
    frontStiffness: 12, // ~ truck-tire cornering stiffness
    trackStiffness: 40, // ~ grousers resist sideways scrub
    yawDamping: 0.8,
    softGroundBonus: 0.2,
    // No `speedLimit` governor; published 30–35 km/h no longer capped.
    transferCases: [1.0, 1.5], // ~ off-road reducer (G toggles it)
    steering: {
      assistStart: 0.35, // steering fraction where the inside track brake bites
      clutchCut: 0.35, // ~ share of inside-track drive sacrificed
      torqueTransfer: 0.5, // ~ share handed to the outside track
      brakeForce: 1.5, // m/s^2 at full assist
      dragInside: 0.2,
    },
    reverseRatio: 4.2, // ~
    finalDrive: 6.1, // ~
    gears: [3.8, 2.2, 1.4, 1.0], // ~ only the 4+1 count is documented
  },
};

// FSC Star 25 / Star 27 — medium-duty lorries from Starachowice. The 25's
// S472 petrol six and the 27's S53 diesel shared the same cab, chassis and
// unsynchronised five-speed box; period sources say the grille badge was the
// only external difference, so both variants use the same line art. The flatbed
// body is a selectable cosmetic overlay (see src/data/tuning.js).
// Sources: Polish / Russian / French Wikipedia, the archived polskie-auta.pl
// history and bezpiecznapodroz.org (7.17 axle, 8.25-20 tires, 72 km/h).
// Ratios other than the axle, torque figures and drag areas are estimates (~).
export const STAR_25 = {
  id: 'star-25',
  name: 'FSC Star 25',
  years: '1960–1971',
  cc: 4196,
  engine: '4,196 cc S472 petrol inline-six',
  hp: 95, kw: 69.8, hpRpm: 2800,
  torque: 240, torqueRpm: 1800, // ~: estimated from the published power
  mass: 3425,
  topSpeed: 72,
  zeroTo100: null, // no published acceleration figure
  aiSkill: 0.35, // heavy and slow to turn: gentle traffic corner targets
  idleRpm: 450,
  redline: 2800, // ~ governed truck six
  cylinders: 6,
  sound: {
    lilt: 0.01, brightness: 0.3, clatter: 0.6,
    harmonics: [1, 0.82, 0.61, 0.42, 0.27, 0.16], // even-firing six
    starter: { drive: 'geared', whine: 580, chatter: 38, sag: 0.1 },
  },
  gearbox: '5-speed manual · unsynchronised',
  layout: 'FR · front engine / rear-wheel drive',
  size: '5.92 x 2.20 x 2.24 m',
  wheelbase: 3.0,
  tank: null,
  length: 5.92,
  sprite: 'star-25',
  paint: 'fsc',
  defaultColor: 'star-oliwka',
  spriteWidthPx: 631, // measured ink width of FSC Star 25.png
  spriteScale: 0.50,
  note: 'The workhorse of Starachowice: 95 hp from a 4.2-litre six, a 7.17 axle and 72 km/h on 8.25-20 tires. Tough, thirsty and happy on a leaf-sprung farm track. The later 25M1 got the 105 hp S474.',
  specBarMax: { power: 120, torque: 300, vmax: 100 },
  physics: {
    reverseRatio: 5.5, // ~
    finalDrive: 7.17, // published rear axle
    gears: [5.0, 2.85, 1.75, 1.15, 0.95], // ~: five speeds documented, ratios not
    rearWeight: 0.45, // ~
    wheelbase: 3.0,
    wheelRadius: 0.47, // ~ 8.25-20 tire
    halfTrack: 0.92, // ~ from the 2.20 m overall width
    cgHeight: 0.95, // ~ tall cab and ladder frame
    cda: 4.2, // ~; no electronic governor, published 72 km/h no longer capped
    // No `speedLimit`: the stock truck still aims for ~72 km/h on drag, but
    // performance parts can take it past the published road maximum.
  },
};

export const STAR_27 = {
  id: 'star-27',
  name: 'FSC Star 27',
  years: '1962–1971',
  cc: 5650,
  engine: '5,650 cc S53 indirect-injection diesel inline-six',
  hp: 100, kw: 73.6, hpRpm: 2800,
  torque: 250, torqueRpm: 1800, // ~: estimated; never published
  mass: 3635,
  topSpeed: 72, // ~: no published figure; Star 25 road limit used as a stand-in
  zeroTo100: null,
  aiSkill: 0.35,
  idleRpm: 450,
  redline: 2800, // ~
  cylinders: 6,
  diesel: true, // glow plugs, compression knock, no choke or flood
  sound: {
    lilt: 0.01, brightness: 0.25, clatter: 0.9,
    harmonics: [1, 0.42, 0.24, 0.14, 0.08, 0.05], // hard, low diesel knock
    starter: { drive: 'geared', whine: 620, chatter: 40, sag: 0.14, rattle: 0.55 },
  },
  gearbox: '5-speed manual · unsynchronised',
  layout: 'FR · front engine / rear-wheel drive',
  size: '5.92 x 2.20 x 2.24 m',
  wheelbase: 3.0,
  tank: null,
  length: 5.92,
  sprite: 'star-25', // same body: only the grille badge differed
  paint: 'fsc',
  defaultColor: 'star-szary',
  spriteWidthPx: 631,
  spriteScale: 0.50,
  note: 'The diesel Star: a 5.65-litre S53 rated at 100 hp but rarely making more than 90 on the dyno, with glow plugs, a 24 V starter and a second battery. Cold, smoky and stubborn — cheap to run once it catches. Built alongside the 25 until 1971.',
  specBarMax: { power: 120, torque: 320, vmax: 100 },
  physics: {
    reverseRatio: 5.5, // ~
    finalDrive: 7.17, // ~ shared with the Star 25
    gears: [5.0, 2.85, 1.75, 1.15, 0.95], // ~
    rearWeight: 0.46, // ~ heavier diesel up front
    wheelbase: 3.0,
    wheelRadius: 0.47, // ~
    halfTrack: 0.92, // ~
    cgHeight: 0.95, // ~
    cda: 4.2, // ~; no electronic governor, published ~72 km/h no longer capped
    // No `speedLimit`: mods can take the diesel past the published road maximum.
  },
};

export const STAR_VARIANTS = [STAR_25, STAR_27];

// FSC Żuk family — light commercial vehicles from Lublin, the long-lived
// Warsaw-derived workhorse built from 1959 to 1998. Three line-art bodies
// (A-05, A-07, A-13) cover six variants; the A-03, A-13 and A-13M also take
// the camping-tent overlay. The early A-05 uses the S-21 petrol four, the
// Warsaw three-speed and a 5.125 axle; the late A-13 furgon uses the Andoria
// 4C90 diesel, the four-speed box and the 4.777 axle.
// Sources: FSC Lublin 1976 and 1994 owner's manuals (gear and axle ratios),
// Polish / English Wikipedia and the archived polskie-auta.pl history.
// Torque, drag areas and some dimensions are estimates (~).
export const ZUK_A05 = {
  id: 'zuk-a05',
  name: 'FSC Żuk A-05',
  years: '1966–1973',
  cc: 2120,
  engine: '2,120 cc S-21 OHV petrol inline-four',
  hp: 70, kw: 51.5, hpRpm: 4000,
  torque: 150, torqueRpm: 2500, // ~: estimated from the published power
  mass: 1340,
  topSpeed: 95, // 1976 owner's manual
  zeroTo100: null,
  aiSkill: 0.4, // boxy van: gentle corner targets
  idleRpm: 600,
  redline: 4600, // ~
  cylinders: 4,
  sound: {
    lilt: 0.02, brightness: 0.45, clatter: 0.55,
    starter: { drive: 'direct', whine: 430, chatter: 36, sag: 0.14 },
  },
  gearbox: '3-speed manual',
  layout: 'FR · front engine / rear-wheel drive',
  size: '4.31 x 1.82 x 2.18 m',
  wheelbase: 2.7,
  tank: 55,
  length: 4.31,
  sprite: 'zuk-a05',
  paint: 'zuk',
  defaultColor: 'zuk-krem',
  spriteWidthPx: 633, // measured ink width of FSC Zuk A-05.png
  spriteScale: 0.42,
  note: 'The first serial Żuk van: Warsaw mechanicals under a boxy Lublin body. 70 hp from the 2.1-litre S-21, a three-speed box and a 5.125 axle — 95 km/h flat out, with the steering and brakes to match. The right-side sliding door and two-piece rear doors made it the delivery standard of its day.',
  specBarMax: { power: 80, torque: 170, vmax: 110 },
  physics: {
    reverseRatio: 3.7388, // 1976 owner's manual
    finalDrive: 5.125, // 41:8 hypoid, 1976 owner's manual
    gears: [3.115, 1.772, 1.0], // 1976 owner's manual, Warsaw three-speed
    rearWeight: 0.46, // ~
    wheelbase: 2.7,
    wheelRadius: 0.37, // ~ 6.50-16 tires
    halfTrack: 0.72, // ~ from the 1.82 m body
    cgHeight: 0.85, // ~
    cda: 2.8, // ~: tall, blunt van
  },
};

export const ZUK_A13 = {
  id: 'zuk-a13',
  name: 'FSC Żuk A-13',
  years: '1988–1998',
  cc: 2417,
  engine: '2,417 cc 4C90 SOHC diesel inline-four',
  hp: 70, kw: 51.5, hpRpm: 3000,
  torque: 146, torqueRpm: 2500, // ~
  mass: 1400,
  topSpeed: 90, // ~: no published figure; diesel-era road speeds
  zeroTo100: null,
  aiSkill: 0.4,
  idleRpm: 550,
  redline: 3200, // ~
  cylinders: 4,
  diesel: true, // glow plugs, compression knock, no choke or flood
  sound: {
    lilt: 0.02, brightness: 0.24, clatter: 0.9,
    starter: { drive: 'geared', whine: 640, chatter: 40, sag: 0.13, rattle: 0.5 },
  },
  gearbox: '4-speed manual · all gears synchronised',
  layout: 'FR · front engine / rear-wheel drive',
  size: '4.45 x 1.87 x 2.30 m',
  wheelbase: 2.7,
  tank: 55,
  length: 4.45,
  sprite: 'zuk-a13', // the late van has its own line art
  paint: 'zuk',
  defaultColor: 'zuk-groszek',
  spriteWidthPx: 633, // measured ink width of FSC Zuk A-13.png
  spriteScale: 0.42,
  note: 'The last Żuk: Andoria 4C90 diesel, four-speed box and the tall 4.777 axle. Slow, loud and almost unkillable — the pea-green furgon that outlasted the country that designed it. Glow plugs, a rattle on the catch and 90 km/h of Polish commerce.',
  specBarMax: { power: 80, torque: 170, vmax: 105 },
  physics: {
    reverseRatio: 3.752, // 1994 owner's manual
    finalDrive: 4.777, // 43:9 hypoid, 1994 owner's manual
    gears: [3.752, 2.372, 1.482, 1.0], // 1994 owner's manual
    rearWeight: 0.47, // ~ diesel up front
    wheelbase: 2.7,
    wheelRadius: 0.38, // ~ 6.50 R 16
    halfTrack: 0.74, // ~
    cgHeight: 0.88, // ~
    cda: 3.0, // ~
  },
};

// The rest of the Żuk family, from the owner's manuals and the history in
// docs/fsc-zuk-research.md. Only three Żuk sprites exist (A-05, A-07, A-13):
// the A-06B shares the early A-05 art and the pickups / late van share the
// A-13 art, as other families in the roster do.
export const ZUK_A03 = {
  id: 'zuk-a03',
  name: 'FSC Żuk A-03',
  years: '1959–1973',
  cc: 2120,
  engine: '2,120 cc M-20 flathead petrol inline-four',
  hp: 52, kw: 38.2, hpRpm: 3600,
  torque: 122, torqueRpm: 2200, // ~
  mass: 1340,
  topSpeed: 90,
  zeroTo100: null,
  aiSkill: 0.4,
  idleRpm: 600,
  redline: 4200, // ~
  cylinders: 4,
  sound: {
    lilt: 0.03, brightness: 0.38, clatter: 0.65,
    starter: { drive: 'direct', whine: 400, chatter: 32, sag: 0.16 },
  },
  gearbox: '3-speed manual',
  layout: 'FR · front engine / rear-wheel drive',
  size: '4.31 x 1.82 x 2.18 m',
  wheelbase: 2.7,
  tank: 55,
  length: 4.31,
  sprite: 'zuk-a13', // pickup body: shares the late cab art
  paint: 'zuk',
  defaultColor: 'zuk-krem',
  spriteWidthPx: 633,
  spriteScale: 0.42,
  note: 'The original Żuk pickup: M-20 flathead power, a three-speed box and the Warszawa 5.125 axle under a boxy steel bed. 900 kg of cargo, 90 km/h, and the truck that put Lublin on the map.',
  specBarMax: { power: 70, torque: 150, vmax: 105 },
  physics: {
    reverseRatio: 3.7388, // 1976 owner's manual
    finalDrive: 5.125, // 41:8
    gears: [3.115, 1.772, 1.0], // Warsaw three-speed
    rearWeight: 0.46, // ~
    wheelbase: 2.7,
    wheelRadius: 0.37, // ~ 6.00-16
    halfTrack: 0.72, // ~
    cgHeight: 0.85, // ~
    cda: 2.8, // ~
  },
};

export const ZUK_A13M = {
  id: 'zuk-a13m',
  name: 'FSC Żuk A-13M',
  years: '1973–1975',
  cc: 2120,
  engine: '2,120 cc S-21 OHV petrol inline-four',
  hp: 70, kw: 51.5, hpRpm: 4000,
  torque: 147, torqueRpm: 2500, // 15 kGm, 1976 manual
  mass: 1425,
  topSpeed: 95,
  zeroTo100: null,
  aiSkill: 0.4,
  idleRpm: 600,
  redline: 4600, // ~
  cylinders: 4,
  sound: {
    lilt: 0.02, brightness: 0.45, clatter: 0.55,
    starter: { drive: 'direct', whine: 430, chatter: 36, sag: 0.14 },
  },
  gearbox: '4-speed manual',
  layout: 'FR · front engine / rear-wheel drive',
  size: '4.33 x 1.82 x 2.24 m',
  wheelbase: 2.7,
  tank: 55,
  length: 4.33,
  sprite: 'zuk-a13', // shares the late cab art
  paint: 'zuk',
  defaultColor: 'zuk-czerwony',
  spriteWidthPx: 633,
  spriteScale: 0.42,
  note: 'The M-cab pickup: the January 1973 modernization brought a higher windscreen, twin heaters, a wide hinged engine cover and a floor gear lever. Still the S-21 and the 5.125 axle, and the last of the rounded-line pickups before the B series.',
  specBarMax: { power: 80, torque: 170, vmax: 110 },
  physics: {
    reverseRatio: 3.7528, // 1976 owner's manual
    finalDrive: 5.125, // 41:8
    gears: [3.7528, 2.372, 1.482, 1.0], // 1976 owner's manual
    rearWeight: 0.46, // ~
    wheelbase: 2.7,
    wheelRadius: 0.37, // ~ 6.50-16
    halfTrack: 0.72, // ~
    cgHeight: 0.85, // ~
    cda: 2.7, // ~
  },
};

export const ZUK_A06B = {
  id: 'zuk-a06b',
  name: 'FSC Żuk A-06B',
  years: '1975–1994',
  cc: 2120,
  engine: '2,120 cc S-21 OHV petrol inline-four',
  hp: 70, kw: 51.5, hpRpm: 4000,
  torque: 147, torqueRpm: 2500, // 15 kGm, 1976 manual
  mass: 1525, // 1976 manual kerb weight
  topSpeed: 95,
  zeroTo100: null,
  aiSkill: 0.4,
  idleRpm: 600,
  redline: 4600, // ~
  cylinders: 4,
  sound: {
    lilt: 0.02, brightness: 0.45, clatter: 0.55,
    starter: { drive: 'direct', whine: 430, chatter: 36, sag: 0.14 },
  },
  gearbox: '4-speed manual',
  layout: 'FR · front engine / rear-wheel drive',
  size: '4.33 x 1.82 x 2.20 m',
  wheelbase: 2.7,
  tank: 55,
  length: 4.33,
  sprite: 'zuk-a05', // the B-series panel van keeps the early van art
  paint: 'zuk',
  defaultColor: 'zuk-ocean',
  spriteWidthPx: 633,
  spriteScale: 0.42,
  note: 'The B-series panel van: the August 1975 modernization brought a quieter S-21, a floor shift and better brakes. 5.73 m³ of cargo, 900 kg payload and 95 km/h of Polish deliveries.',
  specBarMax: { power: 80, torque: 170, vmax: 110 },
  physics: {
    reverseRatio: 3.7528,
    finalDrive: 5.125, // 41:8
    gears: [3.7528, 2.372, 1.482, 1.0], // 1976 owner's manual
    rearWeight: 0.48, // ~
    wheelbase: 2.7,
    wheelRadius: 0.37, // ~ 6.50-16
    halfTrack: 0.72, // ~
    cgHeight: 0.88, // ~
    cda: 3.0, // ~
  },
};

export const ZUK_A07 = {
  id: 'zuk-a07',
  name: 'FSC Żuk A-07',
  years: '1970–1994',
  cc: 2120,
  engine: '2,120 cc S-21 OHV petrol inline-four',
  hp: 70, kw: 51.5, hpRpm: 4000,
  torque: 147, torqueRpm: 2500, // 15 kGm, 1976 manual
  mass: 1550, // 1976 manual kerb weight
  topSpeed: 95,
  zeroTo100: null,
  aiSkill: 0.4,
  idleRpm: 600,
  redline: 4600, // ~
  cylinders: 4,
  sound: {
    lilt: 0.02, brightness: 0.45, clatter: 0.55,
    starter: { drive: 'direct', whine: 430, chatter: 36, sag: 0.14 },
  },
  gearbox: '4-speed manual',
  layout: 'FR · front engine / rear-wheel drive',
  size: '4.33 x 1.82 x 2.22 m',
  wheelbase: 2.7,
  tank: 55,
  length: 4.33,
  sprite: 'zuk-a07',
  paint: 'zuk',
  defaultColor: 'zuk-pomarancz',
  spriteWidthPx: 633, // measured ink width of FSC Zuk A-07.png
  spriteScale: 0.42,
  note: 'The towos: a van with windows and two folding benches, carrying seven people or 850 kg of freight. Family bus, market run and works crew transport all at once.',
  specBarMax: { power: 80, torque: 170, vmax: 110 },
  physics: {
    reverseRatio: 3.7528,
    finalDrive: 5.125, // 41:8
    gears: [3.7528, 2.372, 1.482, 1.0], // 1976 owner's manual
    rearWeight: 0.48, // ~
    wheelbase: 2.7,
    wheelRadius: 0.37, // ~ 6.50-16
    halfTrack: 0.72, // ~
    cgHeight: 0.90, // ~
    cda: 3.0, // ~
  },
};

// MODELS order: existing entries first so saved build indices stay valid.
export const ZUK_VARIANTS = [ZUK_A05, ZUK_A13, ZUK_A03, ZUK_A06B, ZUK_A07, ZUK_A13M];

// Garage display order: oldest body first.
export const ZUK_ROSTER_VARIANTS = [ZUK_A03, ZUK_A05, ZUK_A07, ZUK_A13M, ZUK_A06B, ZUK_A13];

// VW Golf Mk I (Typ 17) — the transverse-engined FWD hatchback that replaced
// the Beetle, here as a five-variant family: two carburetted hatchbacks, the
// K-Jetronic 1.6/1.8 GTIs (GTI sprite) and the Karmann-built Cabriolet.
// Three line-art bodies: plain hatch, GTI hatch and Cabriolet.
// Gearsets are documented 020 transaxle ratios from the Mk1 Golf Owners Club
// (GC four-speed 3.45/1.94/1.29/0.97, close-ratio FM/FD/FK five-speed
// 3.45/2.12/1.44/1.13/0.91, final 3.89). The early 1.1 uses motor-car.net's
// 3.454/2.055/1.350/0.960 box with its 4.570 axle. Drag areas are tuned to
// the published top speeds, as for every other car in the roster.
// Sources: VW Newsroom, Wikipedia, Mk1 Golf Owners Club, motor-car.net,
// DutchBuild paint codes.
export const GOLF_VARIANTS = [
  {
    id: 'golf-1100',
    label: '1.1',
    paint: 'golf',
    name: 'VW Golf 1.1',
    years: '1974–1983',
    cc: 1093,
    engine: '1,093 cc carburetted SOHC I4 (EA111)',
    hp: 50, kw: 37, hpRpm: 6000,
    torque: 77, torqueRpm: 3000,
    mass: 790,
    topSpeed: 140,
    zeroTo100: 17,
    aiSkill: 0.68, // carburetted hatch: slower corner targets than the GTIs
    idleRpm: 900,
    redline: 6200,
    cylinders: 4,
    sound: { lilt: 0.03, brightness: 0.55, clatter: 0.55, starter: { drive: 'direct', whine: 460, chatter: 38, sag: 0.1 } },
    gearbox: '4-speed manual',
    layout: 'FF · transverse engine / FWD',
    size: '3.705 x 1.610 x 1.410 m',
    wheelbase: 2.40,
    tank: 45,
    length: 3.705,
    sprite: 'golf-mk1',
    defaultColor: 'vw-alpinweiss',
    spriteWidthPx: 617,
    spriteScale: 0.53,
    specBarMax: { power: 80, torque: 120, vmax: 160 },
    note: 'The Beetle replacement: Giugiaro’s two-box hatch, a carburetted EA111 four, 145SR13 tyres and a 4.570 final drive.',
    physics: {
      reverseRatio: 3.167, // VW 020 reverse gear (12/20/38T)
      drive: 'fwd',
      finalDrive: 4.57,
      gears: [3.454, 2.055, 1.350, 0.960],
      rearWeight: 0.40,
      wheelbase: 2.40,
      wheelRadius: 0.284,
      halfTrack: 0.695,
      cda: 0.801,
    },
  },
  {
    id: 'golf-1500',
    label: '1.5',
    paint: 'golf',
    name: 'VW Golf 1.5',
    years: '1974–1975 · 1977–1983',
    cc: 1471,
    engine: '1,471 cc carburetted SOHC I4 (EA827)',
    hp: 70, kw: 51, hpRpm: 5800,
    torque: 112, torqueRpm: 3000,
    mass: 790,
    topSpeed: 150,
    zeroTo100: 14,
    aiSkill: 0.55, // quick EA827 hatch still needs slower corner targets
    idleRpm: 900,
    redline: 6000,
    cylinders: 4,
    sound: { lilt: 0.02, brightness: 0.62, clatter: 0.5, starter: { drive: 'direct', whine: 480, chatter: 38, sag: 0.09 } },
    gearbox: '4-speed manual',
    layout: 'FF · transverse engine / FWD',
    size: '3.705 x 1.610 x 1.410 m',
    wheelbase: 2.40,
    tank: 45,
    length: 3.705,
    sprite: 'golf-mk1',
    defaultColor: 'vw-riadgelb',
    spriteWidthPx: 617,
    spriteScale: 0.53,
    specBarMax: { power: 80, torque: 130, vmax: 170 },
    note: 'The first EA827 in the Golf: bucket tappets, a timing belt and 70 PS from 1.5 litres.',
    physics: {
      reverseRatio: 3.167, // VW 020 reverse gear
      drive: 'fwd',
      finalDrive: 3.89,
      gears: [3.45, 1.94, 1.29, 0.97],
      rearWeight: 0.40,
      wheelbase: 2.40,
      wheelRadius: 0.29,
      halfTrack: 0.695,
      cda: 0.972,
    },
  },
  {
    id: 'golf-gti-1600',
    label: 'GTI 1.6',
    paint: 'golf',
    name: 'VW Golf GTI 1.6',
    years: '1976–1982',
    cc: 1588,
    engine: '1,588 cc K-Jetronic SOHC I4 (EG)',
    hp: 108, kw: 81, hpRpm: 6100,
    torque: 140, torqueRpm: 5000,
    mass: 810,
    topSpeed: 182,
    zeroTo100: 9.2,
    aiSkill: 0.68,
    idleRpm: 900,
    redline: 6400,
    cylinders: 4,
    fuelInjected: true,
    sound: { lilt: 0.02, brightness: 0.8, clatter: 0.38, starter: { drive: 'direct', whine: 500, chatter: 40, sag: 0.08 } },
    gearbox: '5-speed close-ratio manual (4-speed to 1979)',
    layout: 'FF · transverse engine / FWD',
    size: '3.815 x 1.610 x 1.410 m',
    wheelbase: 2.40,
    tank: 45,
    length: 3.815,
    sprite: 'golf-gti',
    defaultColor: 'vw-marsrot',
    spriteWidthPx: 617,
    spriteScale: 0.53,
    specBarMax: { power: 130, torque: 170, vmax: 200 },
    note: 'The archetypal hot hatch: Bosch K-Jetronic, 175/70HR13 tyres, ventilated front discs and tartan seats. 5-speed from August 1979.',
    physics: {
      reverseRatio: 3.167, // VW 020 reverse gear
      drive: 'fwd',
      finalDrive: 3.89,
      gears: [3.45, 2.12, 1.44, 1.13, 0.91],
      rearWeight: 0.40,
      wheelbase: 2.40,
      wheelRadius: 0.288,
      halfTrack: 0.695,
      cda: 0.837,
    },
  },
  {
    id: 'golf-gti-1800',
    label: 'GTI 1.8',
    paint: 'golf',
    name: 'VW Golf GTI 1.8',
    years: '1982–1983',
    cc: 1781,
    engine: '1,781 cc K-Jetronic SOHC I4 (DX)',
    hp: 112, kw: 82, hpRpm: 5800,
    torque: 153, torqueRpm: 3500,
    mass: 810,
    topSpeed: 187,
    zeroTo100: 10,
    aiSkill: 0.68,
    idleRpm: 900,
    redline: 6300,
    cylinders: 4,
    fuelInjected: true,
    sound: { lilt: 0.02, brightness: 0.82, clatter: 0.36, starter: { drive: 'direct', whine: 510, chatter: 40, sag: 0.08 } },
    gearbox: '5-speed close-ratio manual',
    layout: 'FF · transverse engine / FWD',
    size: '3.815 x 1.610 x 1.410 m',
    wheelbase: 2.40,
    tank: 45,
    length: 3.815,
    sprite: 'golf-gti',
    defaultColor: 'vw-diamantsilber',
    spriteWidthPx: 617,
    spriteScale: 0.53,
    specBarMax: { power: 130, torque: 180, vmax: 200 },
    note: 'The last Mk1 GTI: 81 mm × 86.4 mm, 10.0:1 compression and a 3.94 close-ratio 020 box.',
    physics: {
      reverseRatio: 3.167, // VW 020 reverse gear
      drive: 'fwd',
      finalDrive: 3.94,
      gears: [3.45, 2.12, 1.44, 1.13, 0.91],
      rearWeight: 0.40,
      wheelbase: 2.40,
      wheelRadius: 0.29,
      halfTrack: 0.695,
      cda: 0.723,
    },
  },
  {
    id: 'golf-cabrio',
    label: 'Cabrio',
    paint: 'golf',
    name: 'VW Golf Cabriolet',
    years: '1979–1993',
    cc: 1588,
    engine: '1,588 cc K-Jetronic SOHC I4 (EG, GLI/GTI)',
    hp: 108, kw: 81, hpRpm: 6100,
    torque: 140, torqueRpm: 5000,
    mass: 940,
    topSpeed: 175,
    zeroTo100: 11,
    aiSkill: 0.68,
    idleRpm: 900,
    redline: 6400,
    cylinders: 4,
    fuelInjected: true,
    sound: { lilt: 0.02, brightness: 0.78, clatter: 0.4, starter: { drive: 'direct', whine: 500, chatter: 40, sag: 0.08 } },
    gearbox: '5-speed close-ratio manual',
    layout: 'FF · transverse engine / FWD',
    size: '3.815 x 1.610 x 1.412 m',
    wheelbase: 2.40,
    tank: 45,
    length: 3.815,
    sprite: 'golf-cabrio',
    defaultColor: 'vw-monacoblau',
    spriteWidthPx: 617,
    spriteScale: 0.53,
    specBarMax: { power: 130, torque: 170, vmax: 200 },
    note: 'Type 155, built by Karmann: a reinforced body, a transverse roll-over bar and a heated glass rear window. 1993 was the last year.',
    physics: {
      reverseRatio: 3.167, // VW 020 reverse gear
      drive: 'fwd',
      finalDrive: 3.89,
      gears: [3.45, 2.12, 1.44, 1.13, 0.91],
      rearWeight: 0.40,
      wheelbase: 2.40,
      wheelRadius: 0.288,
      halfTrack: 0.695,
      cda: 0.961,
    },
  },
];

// VW Type 1 Beetle / Käfer (Typ 11) — the rear-engined, air-cooled flat-four
// that the Mk1 Golf replaced. Five line-art bodies carry nine drivable
// variants: the plain shell covers the 1200 and the later 1600 / 1600i, the
// 1300 sprite covers the 1300, the wide Super Beetle shell covers the 1302,
// 1302 S and 1303 S, and the two Karmann Cabriolets keep their own art.
// All are RR: `rearWeight` is ~0.60 (0.58 on the wider IRS cars), the opposite
// of the nose-heavy FWD Golfs, so lift-off oversteer is the characteristic.
// Gearsets are documented air-cooled transaxle ratios (3.60/1.88/1.22/0.89
// early, 3.80/2.06/1.32/0.89 standard) with final drives by gearbox code:
// AB/AM 4.375 (1200/1300), AH 4.125 (1500/1302 S), AS/AT 3.875 (1303 S and
// Cabriolets). `cda` is trimmed to the published top speeds, as elsewhere.
// Sources and the full research note are in docs/vw-type1-beetle-research.md.
export const BEETLE_VARIANTS = [
  {
    id: 'beetle-1200',
    label: '1200',
    paint: 'beetle',
    name: 'VW Beetle 1200',
    years: '1954–1973',
    cc: 1192,
    engine: '1,192 cc air-cooled flat-four (Typ 122)',
    hp: 34, kw: 25, hpRpm: 3600,
    torque: 82, torqueRpm: 2000,
    mass: 750,
    topSpeed: 115,
    zeroTo100: 35,
    aiSkill: 0.50,
    idleRpm: 850,
    redline: 4200,
    cylinders: 4,
    sound: { lilt: 0.12, brightness: 0.40, clatter: 0.48, starter: { drive: 'direct', whine: 430, chatter: 38, sag: 0.12 } },
    gearbox: '4-speed manual (1st unsynchronized to 1961)',
    layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m',
    wheelbase: 2.40,
    tank: 40,
    length: 4.079,
    sprite: 'beetle-1300',
    defaultColor: 'kafer-pastelweiss',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 60, torque: 110, vmax: 140 },
    note: 'The people\'s car: 34 PS, swing axle, four drums and a 4.375 final drive.',
    physics: {
      finalDrive: 4.375,
      gears: [3.60, 1.88, 1.22, 0.89],
      reverseRatio: 4.63,
      rearWeight: 0.60,
      wheelbase: 2.40,
      wheelRadius: 0.305,
      halfTrack: 0.65,
      cda: 1.02,
    },
  },
  {
    id: 'beetle-1300',
    label: '1300',
    paint: 'beetle',
    name: 'VW Beetle 1300',
    years: '1965–1973',
    cc: 1285,
    engine: '1,285 cc air-cooled flat-four (77 × 69 mm)',
    hp: 44, kw: 32, hpRpm: 4000,
    torque: 94, torqueRpm: 2800,
    mass: 780,
    topSpeed: 125,
    zeroTo100: 24,
    aiSkill: 0.55,
    idleRpm: 900,
    redline: 4400,
    cylinders: 4,
    sound: { lilt: 0.10, brightness: 0.45, clatter: 0.46, starter: { drive: 'direct', whine: 450, chatter: 38, sag: 0.11 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m',
    wheelbase: 2.40,
    tank: 40,
    length: 4.079,
    sprite: 'beetle-1300',
    defaultColor: 'kafer-lotusweiss',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 70, torque: 120, vmax: 150 },
    note: 'The Type 3 crankshaft gives 69 mm of stroke — 44 PS from 1.3 litres.',
    physics: {
      finalDrive: 4.375,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.60,
      wheelbase: 2.40,
      wheelRadius: 0.31,
      halfTrack: 0.65,
      cda: 0.99,
    },
  },
  {
    id: 'beetle-1302',
    label: '1302',
    paint: 'beetle',
    name: 'VW Beetle 1302',
    years: '1970–1972',
    cc: 1285,
    engine: '1,285 cc air-cooled flat-four (single port)',
    hp: 44, kw: 32, hpRpm: 4000,
    torque: 94, torqueRpm: 2800,
    mass: 850,
    topSpeed: 125,
    zeroTo100: 25,
    aiSkill: 0.57,
    idleRpm: 900,
    redline: 4400,
    cylinders: 4,
    sound: { lilt: 0.10, brightness: 0.46, clatter: 0.45, starter: { drive: 'direct', whine: 450, chatter: 38, sag: 0.11 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD · MacPherson front / IRS',
    size: '4.140 x 1.585 x 1.500 m',
    wheelbase: 2.42,
    tank: 40,
    length: 4.140,
    sprite: 'beetle-1303',
    defaultColor: 'kafer-diamantgruen',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 70, torque: 120, vmax: 150 },
    note: 'First Super Beetle: MacPherson struts, IRS and a flat front boot; same 44 PS as the 1300.',
    physics: {
      finalDrive: 4.375,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.58,
      wheelbase: 2.42,
      wheelRadius: 0.31,
      halfTrack: 0.68,
      cda: 0.99,
    },
  },
  {
    id: 'beetle-1302-s',
    label: '1302 S',
    paint: 'beetle',
    name: 'VW Beetle 1302 S',
    years: '1970–1972',
    cc: 1584,
    engine: '1,584 cc air-cooled twin-port flat-four (Typ 126)',
    hp: 50, kw: 37, hpRpm: 4000,
    torque: 106, torqueRpm: 2800,
    mass: 900,
    topSpeed: 135,
    zeroTo100: 17,
    aiSkill: 0.61,
    idleRpm: 900,
    redline: 4500,
    cylinders: 4,
    sound: { lilt: 0.08, brightness: 0.52, clatter: 0.42, starter: { drive: 'direct', whine: 470, chatter: 40, sag: 0.09 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD · MacPherson front / IRS',
    size: '4.140 x 1.585 x 1.500 m',
    wheelbase: 2.42,
    tank: 40,
    length: 4.140,
    sprite: 'beetle-1303',
    defaultColor: 'kafer-biscayblau',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 80, torque: 140, vmax: 170 },
    note: 'Twin-port 1.6 gives the Super Beetle 50 PS; the 4.125 axle suits its longer legs.',
    physics: {
      finalDrive: 4.125,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.58,
      wheelbase: 2.42,
      wheelRadius: 0.31,
      halfTrack: 0.68,
      cda: 0.92,
    },
  },
  {
    id: 'beetle-1303',
    label: '1303 S',
    paint: 'beetle',
    name: 'VW Beetle 1303 S',
    years: '1972–1975',
    cc: 1584,
    engine: '1,584 cc air-cooled twin-port flat-four (Typ 126)',
    hp: 50, kw: 37, hpRpm: 4000,
    torque: 106, torqueRpm: 2800,
    mass: 890,
    topSpeed: 135,
    zeroTo100: 17,
    aiSkill: 0.62,
    idleRpm: 900,
    redline: 4500,
    cylinders: 4,
    sound: { lilt: 0.08, brightness: 0.52, clatter: 0.42, starter: { drive: 'direct', whine: 470, chatter: 40, sag: 0.09 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD · MacPherson front / IRS',
    size: '4.140 x 1.585 x 1.500 m',
    wheelbase: 2.42,
    tank: 40,
    length: 4.140,
    sprite: 'beetle-1303',
    defaultColor: 'kafer-saturngelb',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 80, torque: 140, vmax: 170 },
    note: 'The last Super Beetle: curved glass, elephant-foot lamps and a 3.875 axle.',
    physics: {
      finalDrive: 3.875,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.58,
      wheelbase: 2.42,
      wheelRadius: 0.31,
      halfTrack: 0.68,
      cda: 0.94,
    },
  },
  {
    id: 'beetle-1303-cabrio',
    label: '1303 Cab.',
    paint: 'beetle',
    name: 'VW Beetle 1303 Cabriolet',
    years: '1972–1980',
    cc: 1584,
    engine: '1,584 cc air-cooled twin-port flat-four (Typ 126)',
    hp: 50, kw: 37, hpRpm: 4000,
    torque: 106, torqueRpm: 2800,
    mass: 940,
    topSpeed: 130,
    zeroTo100: 19,
    aiSkill: 0.60,
    idleRpm: 900,
    redline: 4500,
    cylinders: 4,
    sound: { lilt: 0.08, brightness: 0.50, clatter: 0.42, starter: { drive: 'direct', whine: 470, chatter: 40, sag: 0.09 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD · MacPherson front / IRS',
    size: '4.140 x 1.585 x 1.500 m',
    wheelbase: 2.42,
    tank: 40,
    length: 4.140,
    sprite: 'beetle-1303-cabrio',
    defaultColor: 'kafer-alpinweiss',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 80, torque: 140, vmax: 170 },
    note: 'Karmann\'s reinforced open 1303, built until 1980 after the saloon ended.',
    physics: {
      finalDrive: 3.875,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.58,
      wheelbase: 2.42,
      wheelRadius: 0.31,
      halfTrack: 0.68,
      cda: 1.06,
    },
  },
  {
    id: 'beetle-1500-cabrio',
    label: '1500 Cab.',
    paint: 'beetle',
    name: 'VW Beetle 1500 Cabriolet',
    years: '1966–1970',
    cc: 1493,
    engine: '1,493 cc air-cooled flat-four (83 × 69 mm)',
    hp: 44, kw: 32, hpRpm: 4200,
    torque: 103, torqueRpm: 2600,
    mass: 830,
    topSpeed: 126,
    zeroTo100: 23,
    aiSkill: 0.54,
    idleRpm: 900,
    redline: 4400,
    cylinders: 4,
    sound: { lilt: 0.10, brightness: 0.46, clatter: 0.45, starter: { drive: 'direct', whine: 460, chatter: 38, sag: 0.10 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD · swing axle',
    size: '4.079 x 1.539 x 1.500 m',
    wheelbase: 2.40,
    tank: 40,
    length: 4.079,
    sprite: 'beetle-1500-cabrio',
    defaultColor: 'kafer-taubenblau',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 70, torque: 130, vmax: 160 },
    note: 'Karmann\'s open 1.5: 44 PS DIN (53 bhp SAE) on a 4.125 axle.',
    physics: {
      finalDrive: 4.125,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.60,
      wheelbase: 2.40,
      wheelRadius: 0.305,
      halfTrack: 0.65,
      cda: 1.09,
    },
  },
  {
    id: 'beetle-1600',
    label: '1600',
    paint: 'beetle',
    name: 'VW Beetle 1600',
    years: '1975–1992',
    cc: 1584,
    engine: '1,584 cc air-cooled single-port flat-four (Typ 126)',
    hp: 50, kw: 37, hpRpm: 4000,
    torque: 106, torqueRpm: 2800,
    mass: 900,
    topSpeed: 135,
    zeroTo100: 17,
    aiSkill: 0.60,
    idleRpm: 900,
    redline: 4500,
    cylinders: 4,
    sound: { lilt: 0.09, brightness: 0.49, clatter: 0.44, starter: { drive: 'direct', whine: 470, chatter: 40, sag: 0.09 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m',
    wheelbase: 2.40,
    tank: 40,
    length: 4.079,
    sprite: 'beetle-1303',
    defaultColor: 'kafer-rubinrot',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 80, torque: 140, vmax: 170 },
    note: 'The last carburetted European Beetle: 50 PS from 1.6 litres on a 3.875 axle.',
    physics: {
      finalDrive: 3.875,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.60,
      wheelbase: 2.40,
      wheelRadius: 0.31,
      halfTrack: 0.65,
      cda: 0.94,
    },
  },
  {
    id: 'beetle-1600i',
    label: '1600i',
    paint: 'beetle',
    name: 'VW Beetle 1600i',
    years: '1993–2003',
    cc: 1584,
    engine: '1,584 cc fuel-injected flat-four (Bosch Digifant, catalyst)',
    hp: 50, kw: 37, hpRpm: 4000,
    torque: 98, torqueRpm: 2200,
    mass: 930,
    topSpeed: 132,
    zeroTo100: 18,
    aiSkill: 0.60,
    idleRpm: 900,
    redline: 4800,
    cylinders: 4,
    fuelInjected: true,
    sound: { lilt: 0.08, brightness: 0.50, clatter: 0.40, starter: { drive: 'direct', whine: 480, chatter: 40, sag: 0.08 } },
    gearbox: '4-speed manual',
    layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m',
    wheelbase: 2.40,
    tank: 40,
    length: 4.079,
    sprite: 'beetle-1303',
    defaultColor: 'kafer-schwarz',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 80, torque: 140, vmax: 170 },
    note: 'The last Beetle: Digifant injection and a catalyst, so no choke to pull.',
    physics: {
      finalDrive: 3.875,
      gears: [3.80, 2.06, 1.32, 0.89],
      reverseRatio: 3.88,
      rearWeight: 0.60,
      wheelbase: 2.40,
      wheelRadius: 0.31,
      halfTrack: 0.65,
      cda: 0.89,
    },
  },
  {
    id: 'beetle-1100',
    label: '1100',
    paint: 'beetle',
    name: 'VW Beetle 1100',
    years: '1945–1953',
    cc: 1131,
    engine: '1,131 cc air-cooled flat-four (Typ 122)',
    hp: 25, kw: 18, hpRpm: 3000,
    torque: 71, torqueRpm: 2000,
    mass: 730,
    topSpeed: 100,
    zeroTo100: 45,
    aiSkill: 0.46,
    idleRpm: 800,
    redline: 3800,
    cylinders: 4,
    sound: { lilt: 0.12, brightness: 0.35, clatter: 0.5, starter: { drive: 'direct', whine: 400, chatter: 36, sag: 0.14 } },
    gearbox: '4-speed manual (1st unsynchronized)',
    layout: 'RR · rear engine / RWD',
    size: '4.079 x 1.539 x 1.500 m',
    wheelbase: 2.40,
    tank: 40,
    length: 4.079,
    sprite: 'beetle',
    defaultColor: 'kafer-schwarz',
    spriteWidthPx: 615,
    spriteScale: 0.53,
    specBarMax: { power: 60, torque: 110, vmax: 140 },
    note: 'The pre-1954 people\'s car: 25 PS from 1.1 litres, four drums and the early 4.375 axle.',
    physics: {
      finalDrive: 4.375,
      gears: [3.60, 1.88, 1.22, 0.89],
      reverseRatio: 4.63,
      rearWeight: 0.60,
      wheelbase: 2.40,
      wheelRadius: 0.305,
      halfTrack: 0.65,
      cda: 1.25,
    },
  },
];

// Peel P50 — world's smallest production car (Isle of Man, 1962–65; Guinness).
// A single-seat THREE-WHEELER with a side-mounted single-cylinder engine and a
// single rear contact patch, built on the `delta` wheel layout. (Sources split
// on whether production cars have two front + one rear or one front + two
// rear; production P50 is documented as a single rear wheel. `wheelLayout`
// supports either — set `'tadpole'` to invert it.)
// Researched specs marked ~ are estimates where production records are absent.
export const PEEL_P50 = {
  id: 'peel-p50',
  label: 'P50',
  name: 'Peel P50',
  years: '1962–1965',
  cc: 49,
  engine: '49 cc DKW air-cooled single-cylinder two-stroke',
  hp: 4.2, kw: 3.1, hpRpm: 6600,
  torque: 5, torqueRpm: 4500, // ~ estimate; production records don't give a curve
  mass: 59,
  topSpeed: 61, // ~38 mph claimed; some sources say 40 mph
  zeroTo100: null,
  idleRpm: 1500,
  redline: 6600,
  cylinders: 1,
  sound: { twoStroke: true, lilt: 0, brightness: 0.9, clatter: 0.6, starter: { drive: 'direct', whine: 380, chatter: 30, sag: 0.12 } },
  gearbox: '3-speed manual · no reverse ~',
  layout: 'RWD · side-mounted single / 3-wheel',
  size: '1.37 x 1.04 x 1.22 m',
  wheelbase: 1.2,
  tank: 4,
  length: 1.37,
  sprite: 'peel-p50',
  paint: 'peel',
  defaultColor: 'peel-white',
  spriteWidthPx: 410, // measured ink width on the 640x480 canvas
  spriteScale: 0.75,
  note: 'Guinness smallest production car (2010): 59 kg of Manx fibreglass, one seat + shopping bag. No reverse gear — a chrome rear handle lets you lift the tail and turn it round by hand. One headlight, one wiper. ~100 mpg imp. Ratios are ~ estimates.',
  physics: {
    wheelLayout: 'delta', // two front wheels, single driven rear patch
    noReverse: true, // selector stops at first; brake stays a brake
    drive: 'rwd',
    reverseRatio: 4.0, // ~ never used on the original
    finalDrive: 8.0, // ~ chain final drive; ratios not published
    gears: [3.6, 2.2, 1.4], // ~ three speeds
    rearWeight: 0.55, // side engine beside the driver
    wheelbase: 1.2,
    wheelRadius: 0.18,
    halfTrack: 0.49,
    cgHeight: 0.4,
    cda: 1.1, // ~ tiny footprint, high urban speed only
  },
};

// Modern revival (Peel Engineering Ltd, 2010+, Sutton-in-Ashfield): same
// shell, but a 49 cc FOUR-stroke single with CVT, or a 2.3 kW electric
// variant; crucially it HAS a reverse gear for modern road legality.
// This variant models the 49 cc four-stroke petrol CVT car.
export const PEEL_P50_REVIVAL = {
  id: 'peel-p50-revival',
  label: 'P50 revival',
  name: 'Peel P50 (2010 revival)',
  years: '2010–present',
  cc: 49,
  engine: '49 cc four-stroke single-cylinder',
  hp: 3.4, kw: 2.5, hpRpm: 5000,
  torque: 4, torqueRpm: 3000, // ~ estimate
  mass: 98,
  topSpeed: 45, // ~28 mph original revival; petrol revival quoted to 48 mph
  zeroTo100: null,
  idleRpm: 1200,
  redline: 5000,
  cylinders: 1,
  sound: { twoStroke: false, lilt: 0, brightness: 0.5, clatter: 0.4, starter: { drive: 'direct', whine: 360, chatter: 26, sag: 0.1 } },
  gearbox: 'CVT · reverse',
  layout: 'RWD · side-mounted single / 3-wheel',
  size: '1.37 x 1.04 x 1.22 m',
  wheelbase: 1.2,
  tank: 5.7, // modern revival ~1.5 L tank scaled; ~ not specified for petrol
  length: 1.37,
  sprite: 'peel-p50',
  paint: 'peel',
  defaultColor: 'peel-white',
  spriteWidthPx: 410,
  spriteScale: 0.75,
  automatic: true, // CVT picks its own ratio; reverse still from a near-stop
  note: 'Reissued P50 (2010+): reverse, modern road kit, 98 kg. 49 cc four-stroke + CVT (electric 2.3 kW variant exists). Same microscopic three-wheel shell. Numbers partly ~ estimates.',
  physics: {
    wheelLayout: 'delta',
    noReverse: false, // revival has a real reverse gear
    drive: 'rwd',
    reverseRatio: 4.0, // ~
    finalDrive: 8.0, // ~ CVT effective; not published
    gears: [3.0, 1.0], // ~ virtual CVT range for the auto controller
    rearWeight: 0.55,
    wheelbase: 1.2,
    wheelRadius: 0.18,
    halfTrack: 0.49,
    cgHeight: 0.4,
    cda: 1.1,
  },
};

// Modern electric P50 (revival, e.g. P50CARS "Electric"): 2.3 kW brushless
// DC motor, small pack, single reduction + REVERSE, same shell. Reuses the
// `hybrid.type:'battery-electric'` model with a small-motor preset; no engine,
// no starter, no choke, motor-only + regen. (Original 1962–65 P50 has no EV.)
export const PEEL_P50_EV = {
  id: 'peel-p50-ev',
  label: 'P50 EV',
  name: 'Peel P50 (electric)',
  years: '2010–present',
  cc: 0,
  engine: '2.3 kW brushless DC electric motor · ~1.5 kWh pack',
  hp: 3.1, kw: 2.3, hpRpm: 0,
  torque: 8, torqueRpm: 0, // ~ estimate
  mass: 105,
  topSpeed: 45,
  zeroTo100: null,
  idleRpm: 0,
  redline: 6000,
  sound: { brightness: 0.5, clatter: 0.1, motor: { baseHz: 60, hzPerRpm: 0.4, harmonic: 2, volume: 0.07, regenPitch: 1.3 } },
  gearbox: 'Single-speed reduction · ~8:1 + reverse ~',
  layout: 'RWD · electric / 3-wheel',
  size: '1.37 x 1.04 x 1.22 m',
  wheelbase: 1.2,
  tank: null,
  length: 1.37,
  sprite: 'peel-p50',
  paint: 'peel',
  defaultColor: 'peel-white',
  spriteWidthPx: 410,
  spriteScale: 0.75,
  note: 'Electric revival P50: 2.3 kW brushless motor, reverse, no engine. Only the original 1962–65 P50 has no reverse. Numbers partly ~ estimates.',
  hybrid: hybridPreset('battery-electric-micro'),
  physics: {
    wheelLayout: 'delta',
    noReverse: false, // revival has reverse; only the original has none
    drive: 'rwd',
    finalDrive: 8.0,
    reverseRatio: 4.0,
    gears: [1.0], // single speed
    rearWeight: 0.55,
    wheelbase: 1.2,
    wheelRadius: 0.18,
    halfTrack: 0.49,
    cgHeight: 0.4,
    cda: 1.7, // ~ trim to published ~45 km/h (a tiny EV is drag-limited low)
  },
};

export const PEEL_VARIANTS = [PEEL_P50, PEEL_P50_REVIVAL, PEEL_P50_EV];

// 1968 Oldsmobile Delta 88 — Oldsmobile's full-size B-body sedan, the first
// American big car in the roster. The Rocket 455 (7,456 cc) was new for 1968:
// 310 hp / 490 lb-ft with the 2-bbl carb, 365 hp / 510 lb-ft with the optional
// 4-bbl and 390 hp in the W-33 police package. THM400 automatic: 2.48 / 1.48 /
// 1.00, reverse 2.07, 2.73 axle (3.08 with the rare 3-speed manual).
// Dimensions from Carfolio / Classic Car Database: 5,532 mm long on a 3,124 mm
// wheelbase, 2,032 mm wide, 1,410 mm tall, ~1,915 kg. Top speed 196 km/h is
// automobile-catalog's figure for the 365 hp car; the others scale with power
// (~) and cda is trimmed on the same 2.2 drag area. The sprite is a 4-door
// sedan, so only sedan bodies are modelled. Full research:
// docs/oldsmobile-delta-88-research.md.
const OLDS_88_PHYSICS = {
  drive: 'rwd',
  reverseRatio: 2.07, // THM400
  finalDrive: 2.73, // automatic axle
  gears: [2.48, 1.48, 1.0], // THM400
  rearWeight: 0.45, // ~ 55/45 front/rear with the iron 455 up front
  wheelbase: 3.124, // 123 in
  wheelRadius: 0.363, // ~ 8.55-14 crossply
  halfTrack: 0.797, // average 62.75 in track
  cgHeight: 0.55, // ~ body on a perimeter frame
  cda: 2.42, // ~ shared body drag; trims the 365 hp car to its 196 km/h
};

const OLDS_88_COMMON = {
  years: '1968',
  cc: 7456,
  gearbox: '3-speed automatic',
  layout: 'FR · front engine / rear-wheel drive',
  size: '5.53 x 2.03 x 1.41 m',
  wheelbase: 3.124,
  tank: 94.7,
  length: 5.532,
  sprite: 'oldsmobile-delta-88',
  paint: 'oldsmobile',
  spriteWidthPx: 623, // measured ink width of 1968 Oldsmobile Delta 88.png
  spriteScale: 0.5,
  automatic: true, // THM400: the controller picks the three ratios
  idleRpm: 600, // ~
  redline: 5000, // ~; Oldsmobile never published a redline
  cylinders: 8,
  aiSkill: 0.45, // big, heavy and slow-steering
  specBarMax: { power: 400, torque: 700, vmax: 220 },
  sound: {
    lilt: 0, brightness: 0.35, clatter: 0.5,
    harmonics: [1, 0.85, 0.6, 0.42, 0.28, 0.18, 0.1], // even pushrod V8
    starter: { drive: 'geared', whine: 620, chatter: 42, sag: 0.12 },
  },
};

export const OLDSMOBILE_DELTA_88_TOWN_SEDAN = {
  ...OLDS_88_COMMON,
  id: 'oldsmobile-delta-88-town-sedan',
  name: 'Oldsmobile Delta 88',
  engine: '7,456 cc OHV V8 (Rocket 455)',
  hp: 310, kw: 231, hpRpm: 4200,
  torque: 664, torqueRpm: 2400,
  mass: 1915,
  topSpeed: 189, // ~ simulated with the shared body drag; no published figure
  zeroTo100: 11.0, // ~ no published figure
  defaultColor: 'olds-ocean-turquoise',
  note: 'The 1968 Delta 88: Oldsmobile’s full-size breadwinner on the GM B-body. A 7.5-litre Rocket 455, a THM400 and 4,222 lb of Detroit iron. The split grille was the styling news; the 455 was the real news.',
  physics: { ...OLDS_88_PHYSICS },
};

export const OLDSMOBILE_DELTA_88_HOLIDAY_SEDAN = {
  ...OLDS_88_COMMON,
  id: 'oldsmobile-delta-88-holiday-sedan',
  name: 'Oldsmobile Delta 88 Holiday',
  engine: '7,456 cc OHV V8 (Super Rocket 455, 4-bbl)',
  hp: 365, kw: 272, hpRpm: 4600,
  torque: 691, torqueRpm: 3000,
  mass: 1940, // ~ hardtop body
  topSpeed: 196, // automobile-catalog, Delta 88 Custom
  zeroTo100: 9.2, // ~
  defaultColor: 'olds-sapphire-blue',
  note: 'The 4-bbl Super Rocket: 365 hp and 510 lb-ft from the same 455 on a 10.25:1 squeeze and premium fuel. Still a pillowy full-size sedan, but one that outruns most of the ring’s oddballs.',
  physics: { ...OLDS_88_PHYSICS },
};

export const OLDSMOBILE_DELTA_88_W33 = {
  ...OLDS_88_COMMON,
  id: 'oldsmobile-delta-88-w33',
  name: 'Oldsmobile Delta 88 (W-33)',
  engine: '7,456 cc OHV V8 (W-33 Rocket 455)',
  hp: 390, kw: 291, hpRpm: 4800, // ~ police-spec rating
  torque: 678, torqueRpm: 3200, // ~ 500 lb-ft
  mass: 1940, // ~
  topSpeed: 197, // ~ simulated; no published figure for the W-33
  zeroTo100: 8.6, // ~
  defaultColor: 'olds-ebony-black',
  note: 'The police-package 88: the W-33 455 was rated 390 hp and offered as an RPO on any 88. Drum brakes, a THM400 and enough mass to make the badge credible.',
  physics: { ...OLDS_88_PHYSICS },
};

export const OLDSMOBILE_DELTA_88_VARIANTS = [
  OLDSMOBILE_DELTA_88_TOWN_SEDAN,
  OLDSMOBILE_DELTA_88_HOLIDAY_SEDAN,
  OLDSMOBILE_DELTA_88_W33,
];

// Garage/drive selection order: unlocked machines first, locked teaser last.
// The index is stored in the registry and passed to DriveScene. Append new
// machines before the locked teaser so saved build indices stay valid.
export const MODELS = [
  ...VARIANTS.filter((v) => !v.locked),
  CAPPUCCINO,
  SYRENA_SPORT,
  SYRENA_100,
  TRABANT_601,
  POLONEZ_1500,
  MINI_COOPER,
  FIAT_500_N,
  FERRARI_F40,
  PRIUS_XW10,
  GM_EV1,
  LAND_CRUISER_J40,
  C2P,
  C4P,
  ...GOLF_VARIANTS,
  POLONEZ_1300, // appended so every earlier saved build index stays valid
  POLONEZ_2000,
  POLONEZ_1500_X,
  FIAT_500_SPORT, // appended after the original 500 slot to keep saved indices valid
  FIAT_500_D,
  FIAT_500_F,
  FIAT_500_R,
  ABARTH_595,
  ABARTH_695_SS,
  MINI_COOPER_998, // appended after the original slot so saved indices stay valid
  MINI_COOPER_S_970,
  MINI_COOPER_S_1071,
  MINI_COOPER_S_1275,
  CAPPUCCINO_EA21R_MT, // appended after the original slot so saved indices stay valid
  CAPPUCCINO_EA21R_AT,
  ...BEETLE_VARIANTS, // appended so every earlier saved build index stays valid
  LAND_CRUISER_BJ40, // first diesel; kept in its original slot
  LAND_CRUISER_FJ40_F, // appended after the existing J40/BJ40 slots
  LAND_CRUISER_FJ40_1979,
  LAND_CRUISER_BJ50,
  ...STAR_VARIANTS, // appended so every earlier saved build index stays valid
  ...PEEL_VARIANTS, // appended before the locked teaser; saved indices stay valid
  ...OLDSMOBILE_DELTA_88_VARIANTS, // first US full-size car; appended last
  ...ZUK_VARIANTS, // appended so every earlier saved build index stays valid
  FSO_OGAR, // one-off FSO prototype; appended after the existing FSO slots
  ...FSO_1300_VARIANTS, // the 1974 wedge coupé under both documented engines
  FSO_125P_COUPE, // the 1971 2+2 prototype; appended before the locked teaser
  ...VARIANTS.filter((v) => v.locked),
];

// Countries and brands are separate tables so the garage can drill down
// country -> brand -> model -> variant. A country/brand has no `unlocked`
// flag: it is derived from its children, so a future locked region needs only
// one roster entry to appear as a teaser.
export const COUNTRIES = [
  { id: 'usa', label: 'USA' },
  { id: 'germany', label: 'Deutschland' },
  { id: 'italy', label: 'Italia' },
  { id: 'poland', label: 'Polska' },
  { id: 'japan', label: 'Japan' },
  { id: 'gdr', label: 'DDR' },
  { id: 'uk', label: 'United Kingdom' },
];

export const BRANDS = [
  { id: 'gm', label: 'GM', country: 'usa' },
  { id: 'oldsmobile', label: 'Oldsmobile', country: 'usa' },
  { id: 'vw', label: 'VW', country: 'germany' },
  { id: 'fiat', label: 'Fiat', country: 'italy' },
  { id: 'ferrari', label: 'Ferrari', country: 'italy' },
  { id: 'fso', label: 'FSO', country: 'poland' },
  { id: 'fsc', label: 'FSC', country: 'poland' },
  { id: 'pzinz', label: 'PZInż', country: 'poland' },
  { id: 'suzuki', label: 'Suzuki', country: 'japan' },
  { id: 'toyota', label: 'Toyota', country: 'japan' },
  { id: 'trabant', label: 'Trabant', country: 'gdr' },
  { id: 'mini', label: 'Mini', country: 'uk' },
  { id: 'peel', label: 'Peel', country: 'uk' },
];

// The Overdrive roster. The Fiat 126 family is the first unlocked entry;
// further machines join in Milestone 3. Locked entries with a `spec` show a
// research preview in the garage; only unlocked variants are drivable.
export const ROSTER = [
  { id: 'gm-ev1', label: 'EV1', country: 'usa', brand: 'gm', unlocked: true, spec: GM_EV1 },
  { id: 'oldsmobile-delta-88', label: 'Delta 88', country: 'usa', brand: 'oldsmobile', unlocked: true, variants: OLDSMOBILE_DELTA_88_VARIANTS },
  { id: 'golf-mk1', label: 'VW Golf Mk I', country: 'germany', brand: 'vw', unlocked: true, variants: GOLF_VARIANTS },
  { id: 'beetle', label: 'VW Beetle (Type 1)', country: 'germany', brand: 'vw', unlocked: true, variants: BEETLE_VARIANTS },
  { id: 'fiat-126', label: 'Fiat 126', country: 'italy', brand: 'fiat', unlocked: true, variants: VARIANTS },
  { id: 'fiat-500', label: 'Fiat Nuova 500', country: 'italy', brand: 'fiat', unlocked: true, variants: FIAT_500_VARIANTS },
  { id: 'ferrari-f40', label: 'F40', country: 'italy', brand: 'ferrari', unlocked: true, spec: FERRARI_F40 },
  { id: 'syrena-sport', label: 'Syrena Sport', country: 'poland', brand: 'fso', unlocked: true, spec: SYRENA_SPORT },
  { id: 'syrena-100', label: 'Syrena 100', country: 'poland', brand: 'fso', unlocked: true, spec: SYRENA_100 },
  { id: 'polonez', label: 'FSO Polonez', country: 'poland', brand: 'fso', unlocked: true, variants: POLONEZ_VARIANTS },
  { id: 'ogar', label: 'FSO Ogar', country: 'poland', brand: 'fso', unlocked: true, spec: FSO_OGAR },
  { id: 'fso-1300', label: 'FSO 1300 Coupé', country: 'poland', brand: 'fso', unlocked: true, variants: FSO_1300_VARIANTS },
  { id: 'fso-125p-coupe', label: '125p Coupé', country: 'poland', brand: 'fso', unlocked: true, spec: FSO_125P_COUPE },
  { id: 'star', label: 'FSC Star', country: 'poland', brand: 'fsc', unlocked: true, variants: STAR_VARIANTS },
  { id: 'zuk', label: 'FSC Żuk', country: 'poland', brand: 'fsc', unlocked: true, variants: ZUK_ROSTER_VARIANTS },
  { id: 'c2p', label: 'C2P', country: 'poland', brand: 'pzinz', unlocked: true, spec: C2P },
  { id: 'c4p', label: 'C4P', country: 'poland', brand: 'pzinz', unlocked: true, spec: C4P },
  { id: 'cappuccino', label: 'Cappuccino', country: 'japan', brand: 'suzuki', unlocked: true, variants: CAPPUCCINO_VARIANTS },
  { id: 'prius-xw10', label: 'Prius XW10', country: 'japan', brand: 'toyota', unlocked: true, spec: PRIUS_XW10 },
  { id: 'land-cruiser-40', label: 'Land Cruiser 40 Series', country: 'japan', brand: 'toyota', unlocked: true, variants: LAND_CRUISER_VARIANTS },
  { id: 'trabant', label: 'Trabant 601', country: 'gdr', brand: 'trabant', unlocked: true, spec: TRABANT_601 },
  { id: 'mini', label: 'Mini Cooper Mark I', country: 'uk', brand: 'mini', unlocked: true, variants: MINI_COOPER_VARIANTS },
  { id: 'peel-p50', label: 'Peel P50', country: 'uk', brand: 'peel', unlocked: true, variants: PEEL_VARIANTS },
];

// The variants a roster entry can be driven as. A model with a single spec
// needs no extra choice; the 126 family exposes its four VARIANTS (including
// the locked swap slot).
export function variantsFor(model) {
  if (!model) return [];
  return model.variants ?? (model.spec ? [model.spec] : []);
}

// Derive the drill-down tree from the flat roster. Called once per garage
// entry; the tree nodes wrap the original model/variant objects by reference.
export function selectionTree() {
  return COUNTRIES.map((country) => {
    const brands = BRANDS.filter((b) => b.country === country.id).map((brand) => {
      const models = ROSTER.filter((m) => m.country === country.id && m.brand === brand.id);
      return { ...brand, unlocked: models.some((m) => m.unlocked), children: models };
    });
    return { ...country, unlocked: brands.some((b) => b.unlocked), children: brands };
  });
}

// Locate a drivable variant's country/brand/model path. Used to open the
// garage on the car remembered from the last session.
export function findModelPath(variantIndex, tree = selectionTree()) {
  const variant = MODELS[variantIndex];
  if (!variant) return null;
  for (const country of tree) {
    for (const brand of country.children) {
      for (const model of brand.children) {
        if (variantsFor(model).some((v) => v === variant)) {
          return { country, brand, model };
        }
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Paint shop. Colors have stable ids instead of array indexes: the garage
// stores an id, so a selection survives palette edits and scene restarts. Each
// model points at a palette plus an optional factory default; models with no
// palette fall back to the classic Maluch set. paint.js bakes the hex into a
// sprite texture, so no new image assets are needed for new colors.
// ---------------------------------------------------------------------------

export const PAINT_COLORS = {
  // Classic Fiat 126 / 126p palette.
  rosso:         { id: 'rosso', name: 'Rosso', hex: 0xc0392b },
  bianco:        { id: 'bianco', name: 'Bianco', hex: 0xe8e6e0 },
  giallo:        { id: 'giallo', name: 'Giallo "Happy End"', hex: 0xf1c40f },
  beige:         { id: 'beige', name: 'Beige', hex: 0xd6c6a8 },
  azzurro:       { id: 'azzurro', name: 'Azzurro', hex: 0x8fb8d0 },
  verde:         { id: 'verde', name: 'Verde', hex: 0x6f8f6a },

  // Period-inspired FSO Syrena colors. Two models share one palette but pick
  // different factory defaults (the Sport's turquoise, the 100's cream).
  'sy-krem':      { id: 'sy-krem', name: 'Krem', hex: 0xe6dcc3 },
  'sy-turkus':    { id: 'sy-turkus', name: 'Turkus', hex: 0x4a9ea8 },
  'sy-czerwien':  { id: 'sy-czerwien', name: 'Czerwień', hex: 0xb0392f },
  'sy-zolty':     { id: 'sy-zolty', name: 'Żółty', hex: 0xe0b32b },
  'sy-granat':    { id: 'sy-granat', name: 'Granat', hex: 0x334a6b },
  'sy-zielony':   { id: 'sy-zielony', name: 'Zielony', hex: 0x6f8a5a },

  // Suzuki Cappuccino factory colors, with the paint codes listed in Erix7's
  // Cappuccino color archive (taken from the 1991 red and Sept 1995 green
  // Japanese dealer brochures, plus the 1992–96 additions). Hex values are
  // screen approximations of the original finishes.
  'cap-0pz':      { id: 'cap-0pz', name: 'Cordoba Red (0PZ)', hex: 0xb02b2b },
  'cap-0de':      { id: 'cap-0de', name: 'Satellite Silver Metallic (0DE)', hex: 0xa9adb2 },
  'cap-73l':      { id: 'cap-73l', name: 'Bright Red (73L)', hex: 0xc8272d },
  'cap-0vp':      { id: 'cap-0vp', name: 'Dark Classic Jade Pearl Green (0VP)', hex: 0x2f5d3a },
  'cap-1fg':      { id: 'cap-1fg', name: 'Deep Blue Pearl (1FG)', hex: 0x2b4d8c },
  'cap-wal':      { id: 'cap-wal', name: 'Indigo Blue Metallic (WAL)', hex: 0x334a6b },
  'cap-y28':      { id: 'cap-y28', name: 'Antares Red (Y28)', hex: 0xb02b2b },
  'cap-1vn':      { id: 'cap-1vn', name: 'Mercury Silver Metallic (1VN)', hex: 0xb8b9bb },
  'cap-y33':      { id: 'cap-y33', name: 'Dark Turquoise Metallic (Y33)', hex: 0x2f6f78 },
  'cap-0dg':      { id: 'cap-0dg', name: 'Saturn Black Metallic (0DG)', hex: 0x242424 },

  // Legacy palette ids kept so saved builds from before the factory-color
  // update still paint instead of falling back to the default.
  'cap-fireball': { id: 'cap-fireball', name: 'Fireball Red', hex: 0xc8272d },
  'cap-mellow':   { id: 'cap-mellow', name: 'Mellow Yellow', hex: 0xeccb32 },
  'cap-sonic':    { id: 'cap-sonic', name: 'Sonic Blue', hex: 0x2f6fa8 },
  'cap-silver':   { id: 'cap-silver', name: 'Graphite Silver', hex: 0xa9adb2 },
  'cap-pearl':    { id: 'cap-pearl', name: 'Pearl White', hex: 0xeae8e3 },
  'cap-mint':     { id: 'cap-mint', name: 'Mint Green', hex: 0x7fb59a },

  // Period GDR colors for the Trabant 601. Grün is the factory default — the
  // green "Trabi" is the one everyone remembers.
  'tra-gruen':     { id: 'tra-gruen', name: 'Grün', hex: 0x3f6f4f },
  'tra-gelb':      { id: 'tra-gelb', name: 'Gelb', hex: 0xe3b72b },
  'tra-blau':      { id: 'tra-blau', name: 'Blau', hex: 0x3a6f9e },
  'tra-rot':       { id: 'tra-rot', name: 'Rot', hex: 0xa8322a },
  'tra-weiss':     { id: 'tra-weiss', name: 'Weiß', hex: 0xe8e6e0 },
  'tra-beige':     { id: 'tra-beige', name: 'Beige', hex: 0xcdbb9c },

  // Polish factory-inspired colors for the FSO Polonez.
  'pol-czerwień':  { id: 'pol-czerwień', name: 'Czerwień', hex: 0xb0392f },
  'pol-biel':      { id: 'pol-biel', name: 'Biel', hex: 0xe8e6e0 },
  'pol-zolty':     { id: 'pol-zolty', name: 'Żółty', hex: 0xd8a72b },
  'pol-zielony':   { id: 'pol-zielony', name: 'Zielony', hex: 0x4f7d55 },
  'pol-granat':    { id: 'pol-granat', name: 'Granat', hex: 0x334a6b },
  'pol-bez':       { id: 'pol-bez', name: 'Beż', hex: 0xcbb99a },
  // FSO factory code L53 "Zielono-żółty" (Green-Yellow) - the documented
  // canary yellow-green of the FSO 1300 Coupé prototype. Screen approximation.
  'pol-zielono-zolty': { id: 'pol-zielono-zolty', name: 'Zielono-żółty (L53)', hex: 0xd9d63b },
  // The second 1971 125p Coupé prototype had a steel body painted brown;
  // no code survives, so this is a screen approximation for the pf125p palette.
  'pf-braz':        { id: 'pf-braz', name: 'Brąz (steel prototype)', hex: 0x7a5230 },

  // Peel P50 period factory colours (Daytona White / Dragon Red / Dark Blue),
  // shared by the original and the 2010 revival.
  'peel-white':   { id: 'peel-white', name: 'Daytona White', hex: 0xe8e6e0 },
  'peel-red':     { id: 'peel-red', name: 'Dragon Red', hex: 0xb02b2b },
  'peel-blue':    { id: 'peel-blue', name: 'Dark Blue', hex: 0x2f4a6b },

  // 1968 Oldsmobile factory colors (Classic Car Database exterior-color list).
  // Ten of the twenty period colors are in the in-game palette: the paint tab
  // lays swatches out five per row and only fits two rows above the trim
  // controls. Hex values are screen approximations, as for the other palettes.
  'olds-provincial-white': { id: 'olds-provincial-white', name: 'Provincial White', hex: 0xf2efe6 },
  'olds-ebony-black': { id: 'olds-ebony-black', name: 'Ebony Black', hex: 0x1a1a1a },
  'olds-ocean-turquoise': { id: 'olds-ocean-turquoise', name: 'Ocean Turquoise Metallic', hex: 0x2e8b8b },
  'olds-sapphire-blue': { id: 'olds-sapphire-blue', name: 'Sapphire Blue Metallic', hex: 0x2a4d8f },
  'olds-nocturne-blue': { id: 'olds-nocturne-blue', name: 'Nocturne Blue Metallic', hex: 0x1f2f4a },
  'olds-willow-gold': { id: 'olds-willow-gold', name: 'Willow Gold Metallic', hex: 0xb09a5a },
  'olds-cinnamon-bronze': { id: 'olds-cinnamon-bronze', name: 'Cinnamon Bronze Metallic', hex: 0x8a5a3a },
  'olds-burgundy': { id: 'olds-burgundy', name: 'Burgundy Metallic', hex: 0x5f2230 },
  'olds-scarlet': { id: 'olds-scarlet', name: 'Scarlet', hex: 0xc0392b },
  'olds-peruvian-silver': { id: 'olds-peruvian-silver', name: 'Peruvian Silver Metallic', hex: 0xa8adb2 },

  // Period British colors for the Morris Mini Cooper.
  'mini-brg':      { id: 'mini-brg', name: 'British Racing Green', hex: 0x2f5d3a },
  'mini-cherry':   { id: 'mini-cherry', name: 'Cherry Red', hex: 0xb02b2b },
  'mini-white':    { id: 'mini-white', name: 'Old English White', hex: 0xe8e6e0 },
  'mini-black':    { id: 'mini-black', name: 'Black', hex: 0x2b2b2b },
  'mini-blue':     { id: 'mini-blue', name: 'Talisman Blue', hex: 0x3a6f9e },
  'mini-yellow':   { id: 'mini-yellow', name: 'Yellow', hex: 0xe3b72b },

  // Period VW colors for the Mk1 Golf (DutchBuild code list). Hex values are
  // screen approximations of single-stage enamel, as for the other palettes.
  'vw-marsrot':    { id: 'vw-marsrot', name: 'Marsrot (L31B)', hex: 0xb02b2b },
  'vw-alpinweiss': { id: 'vw-alpinweiss', name: 'Alpinweiss (L90E)', hex: 0xe8e6e0 },
  'vw-schwarz':    { id: 'vw-schwarz', name: 'Schwarz (L041)', hex: 0x242424 },
  'vw-diamantsilber': { id: 'vw-diamantsilber', name: 'Diamantsilber (L97A)', hex: 0xa9adb2 },
  'vw-riadgelb':   { id: 'vw-riadgelb', name: 'Riadgelb (L11A)', hex: 0xe3b72b },
  'vw-monacoblau': { id: 'vw-monacoblau', name: 'Monacoblau (LA5D)', hex: 0x2f5d9e },
  'vw-lidogrün':   { id: 'vw-lidogrün', name: 'Lidogrün (LA6B)', hex: 0x3f6f4f },
  'vw-malaga':     { id: 'vw-malaga', name: 'Malagarot (L30C)', hex: 0xa8322a },

  // Period VW colors for the Type 1 Beetle. Codes from the big Beetle paint
  // table (paintref.com via cricketseed.com); hex values are screen
  // approximations of single-stage enamel, as for the Golf palette above.
  'kafer-lotusweiss': { id: 'kafer-lotusweiss', name: 'Lotus White (L282)', hex: 0xf3eacd },
  'kafer-pastelweiss': { id: 'kafer-pastelweiss', name: 'Pastel White (L90D)', hex: 0xf4f1d6 },
  'kafer-alpinweiss': { id: 'kafer-alpinweiss', name: 'Alpinweiss (L90E)', hex: 0xe8e6e0 },
  'kafer-schwarz': { id: 'kafer-schwarz', name: 'Schwarz (L041)', hex: 0x242424 },
  'kafer-poppyrot': { id: 'kafer-poppyrot', name: 'Poppy Red (L54)', hex: 0xbf2d27 },
  'kafer-rubinrot': { id: 'kafer-rubinrot', name: 'Ruby Red (L456)', hex: 0x862c29 },
  'kafer-zitronengelb': { id: 'kafer-zitronengelb', name: 'Lemon Yellow (L11E)', hex: 0xceb73e },
  'kafer-saturngelb': { id: 'kafer-saturngelb', name: 'Saturn Yellow (L13M)', hex: 0xfec810 },
  'kafer-biscayblau': { id: 'kafer-biscayblau', name: 'Biscay Blue (L52B)', hex: 0x0c2a64 },
  'kafer-taubenblau': { id: 'kafer-taubenblau', name: 'Dove Blue (L31)', hex: 0x45586c },
  'kafer-diamantgruen': { id: 'kafer-diamantgruen', name: 'Diamond Green (L412)', hex: 0x95a58b },

  // Early Fiat colors for the Nuova 500 (period Italian names).
  '500-rosso':     { id: '500-rosso', name: 'Rosso', hex: 0xc0392b },
  '500-bianco':    { id: '500-bianco', name: 'Bianco', hex: 0xe8e6e0 },
  '500-giallo':    { id: '500-giallo', name: 'Giallo', hex: 0xe8b42b },
  '500-verde':     { id: '500-verde', name: 'Verde', hex: 0x4f7d55 },
  '500-azzurro':   { id: '500-azzurro', name: 'Azzurro', hex: 0x8fb8d0 },
  '500-grigio':    { id: '500-grigio', name: 'Grigio', hex: 0x9a9b98 },

  // Ferrari F40. Every road car left the factory in Rosso Corsa; the others
  // are special-order / later repaints (the Brunei cars, for example).
  'f40-rosso':     { id: 'f40-rosso', name: 'Rosso Corsa', hex: 0xd40000 },
  'f40-giallo':    { id: 'f40-giallo', name: 'Giallo', hex: 0xf1c40f },
  'f40-blu':       { id: 'f40-blu', name: 'Blu', hex: 0x2b4d8c },
  'f40-verde':     { id: 'f40-verde', name: 'Verde', hex: 0x3f6f4f },
  'f40-nero':      { id: 'f40-nero', name: 'Nero', hex: 0x242424 },
  'f40-argento':   { id: 'f40-argento', name: 'Argento', hex: 0xb8b9bb },

  // Factory colors of the 2001–2003 NHW11 (importarchive, US brochures).
  // Codes: 1C5, 040, 202, 6R4, 761, 8P5, 8K8, 057. Silver Strata was the
  // default and is the most-seen first-generation Prius color. Hex values are
  // screen approximations of the mica/pearl finishes, not paint formulas.
  'pri-silver':    { id: 'pri-silver', name: 'Silver Strata Metallic (1C5)', hex: 0xa9adb2 },
  'pri-white':     { id: 'pri-white', name: 'Super White (040)', hex: 0xf0efe9 },
  'pri-black':     { id: 'pri-black', name: 'Black (202)', hex: 0x2b2b2b },
  'pri-green':     { id: 'pri-green', name: 'Electric Green Mica (6R4)', hex: 0x43644b },
  'pri-aqua':      { id: 'pri-aqua', name: 'Aqua Ice Opalescent (761)', hex: 0xa4d2d0 },
  'pri-bluemoon':  { id: 'pri-bluemoon', name: 'Blue Moon Pearl (8P5)', hex: 0x4a7fa8 },
  'pri-brilliant': { id: 'pri-brilliant', name: 'Brilliant Blue Pearl (8K8)', hex: 0x2f5d9e },
  'pri-gold':      { id: 'pri-gold', name: 'Golden Pearl (057)', hex: 0xcbb07a },

  // GM EV1 factory colors. The V212 archive lists the 1997 option/WA codes;
  // Wikipedia also records silver Gen I cars. Hex values are approximations.
  'ev1-red':       { id: 'ev1-red', name: 'Bright Red (WA 8774)', hex: 0xb02b2b },
  'ev1-green':     { id: 'ev1-green', name: 'Medium Green Metallic (WA 9539)', hex: 0x3f6f4f },
  'ev1-blue':      { id: 'ev1-blue', name: 'Light Adriatic Blue Mtc (WA 121A)', hex: 0x86accb },
  'ev1-silver':    { id: 'ev1-silver', name: 'Silver', hex: 0xa9adb2 },

  // Period 40 Series colors. Codes from Toyota FJ40 paint-code charts and
  // factory lists; hex values are screen approximations of single-stage enamel.
  'lc-mustard':    { id: 'lc-mustard', name: 'Mustard Yellow (532)', hex: 0xd4a01f },
  'lc-dune':       { id: 'lc-dune', name: 'Dune Beige (416)', hex: 0xc2a878 },
  'lc-rustic':     { id: 'lc-rustic', name: 'Rustic Green (621)', hex: 0x41543a },
  'lc-olive':      { id: 'lc-olive', name: 'Sicilian Olive (653)', hex: 0x5c6342 },
  'lc-red':        { id: 'lc-red', name: 'Freeborn Red (309)', hex: 0xb03a2e },
  'lc-white':      { id: 'lc-white', name: 'Cygnus White (012)', hex: 0xe8e6e0 },

  // Interwar Polish military finishes for the C2P. The surviving tractor in
  // Belgium wears German wartime camouflage grey; the others are period olive
  // and khaki approximations rather than matched paint formulas.
  'c2p-olive':     { id: 'c2p-olive', name: 'Olive Drab', hex: 0x4b5334 },
  'c2p-khaki':     { id: 'c2p-khaki', name: 'Khaki', hex: 0x8a825c },
  'c2p-feldgrau':  { id: 'c2p-feldgrau', name: 'Feldgrau', hex: 0x6b7066 },
  'c2p-sand':      { id: 'c2p-sand', name: 'Sand', hex: 0xb9a77a },
  'c2p-darkgreen': { id: 'c2p-darkgreen', name: 'Dark Green', hex: 0x3f5233 },
  'c2p-charcoal':  { id: 'c2p-charcoal', name: 'Charcoal', hex: 0x2c2c2c },

  // Wz. 34 / C4P camouflage: irregular patches of greyish sand and sepia over
  // brown-green, or plain brown-green. Period source: Jońca / Szubański /
  // Tarczyński, "Wrzesień 1939 — Pojazdy Wojska Polskiego".
  'c4p-brwget':    { id: 'c4p-brwget', name: 'Brown-Green', hex: 0x4a4f3a },
  'c4p-piasek':    { id: 'c4p-piasek', name: 'Greyish Sand', hex: 0xa79a76 },
  'c4p-sepia':     { id: 'c4p-sepia', name: 'Sepia', hex: 0x4b3b2a },
  'c4p-olive':     { id: 'c4p-olive', name: 'Olive', hex: 0x3f4a33 },
  'c4p-feldgrau':  { id: 'c4p-feldgrau', name: 'Feldgrau', hex: 0x6b7066 },
  'c4p-brezent':   { id: 'c4p-brezent', name: 'Canvas', hex: 0x8d8569 },
  // FSC Star — period Polish commercial vehicle colors. The cab is where the
  // paint lands; the flatbed overlay stays dark as drawn.
  'star-oliwka':   { id: 'star-oliwka', name: 'Oliwka', hex: 0x6b7351 },
  'star-szary':    { id: 'star-szary', name: 'Szary', hex: 0x858a86 },
  'star-niebieski': { id: 'star-niebieski', name: 'Niebieski', hex: 0x4a6b8a },
  'star-krem':     { id: 'star-krem', name: 'Krem', hex: 0xd8cfb0 },
  'star-czerwony': { id: 'star-czerwony', name: 'Czerwony', hex: 0xa33a2e },
  'star-zolty':    { id: 'star-zolty', name: 'Żółty', hex: 0xc9a13b },
  // FSC Żuk — factory paint names reported by Polish owners and brochures:
  // L-10A pea green (the common 1990s colour), L-45 ocean blue, L-64 steppe
  // green, F-208 orange, plus cream, red and grey survivors. Hexes are matched
  // to period photographs, not to paint-code chips.
  'zuk-krem':      { id: 'zuk-krem', name: 'Kremowy', hex: 0xd9d2ba },
  'zuk-groszek':   { id: 'zuk-groszek', name: 'Zieleń groszkowa (L-10A)', hex: 0x7c8a55 },
  'zuk-stepowy':   { id: 'zuk-stepowy', name: 'Zieleń stepowa (L-64)', hex: 0x69704a },
  'zuk-ocean':     { id: 'zuk-ocean', name: 'Błękit oceaniczny (L-45)', hex: 0x3f6b8f },
  'zuk-pomarancz': { id: 'zuk-pomarancz', name: 'Pomarańczowy (F-208)', hex: 0xc47a2e },
  'zuk-czerwony':  { id: 'zuk-czerwony', name: 'Czerwony', hex: 0xa63b31 },
  'zuk-szary':     { id: 'zuk-szary', name: 'Szary', hex: 0x8a8d88 },
};

// Optional paint trims are overlays baked onto the same line-art sprite. A
// trim is an id (not an index) so a saved garage selection survives edits.
// `stripe` paints the green/white/red bands from `texture trim.png` only onto
// the body pixels found by paint.js, leaving outlines, glass and the
// silhouette exactly as drawn.
export const PAINT_TRIMS = {
  none:   { id: 'none',   name: 'None',              short: 'OFF' },
  stripe: { id: 'stripe', name: 'Tricolore stripe', short: 'STRIPE' },
};

export const TRIM_IDS = ['none', 'stripe'];

// Unknown or legacy values fall back to an untrimmed paint job.
export function resolveTrim(value) {
  return typeof value === 'string' && PAINT_TRIMS[value] ? value : 'none';
}

export const PALETTES = {
  maluch: {
    colors: ['rosso', 'bianco', 'giallo', 'beige', 'azzurro', 'verde'],
    default: 'rosso',
  },
  golf: {
    colors: ['vw-marsrot', 'vw-alpinweiss', 'vw-schwarz', 'vw-diamantsilber',
      'vw-riadgelb', 'vw-monacoblau', 'vw-lidogrün', 'vw-malaga'],
    default: 'vw-marsrot',
  },
  beetle: {
    colors: ['kafer-lotusweiss', 'kafer-pastelweiss', 'kafer-alpinweiss',
      'kafer-schwarz', 'kafer-poppyrot', 'kafer-rubinrot', 'kafer-zitronengelb',
      'kafer-saturngelb', 'kafer-biscayblau', 'kafer-taubenblau', 'kafer-diamantgruen'],
    default: 'kafer-lotusweiss',
  },
  syrena: {
    colors: ['sy-krem', 'sy-turkus', 'sy-czerwien', 'sy-zolty', 'sy-granat', 'sy-zielony'],
    default: 'sy-krem',
  },
  cappuccino: {
    colors: ['cap-0pz', 'cap-0de', 'cap-73l', 'cap-0vp', 'cap-1fg',
      'cap-wal', 'cap-y28', 'cap-1vn', 'cap-y33', 'cap-0dg'],
    default: 'cap-0pz',
  },
  trabant: {
    colors: ['tra-gruen', 'tra-gelb', 'tra-blau', 'tra-rot', 'tra-weiss', 'tra-beige'],
    default: 'tra-gruen',
  },
  polonez: {
    colors: ['pol-czerwień', 'pol-biel', 'pol-zolty', 'pol-zielony', 'pol-granat', 'pol-bez', 'pol-zielono-zolty'],
    default: 'pol-czerwień',
  },
  // Period FSO colours for the 1971 125p Coupé study. Brown is the documented
  // finish of the steel-bodied prototype; the rest are contemporary 125p hues.
  pf125p: {
    colors: ['pf-braz', 'pol-czerwień', 'pol-biel', 'pol-zolty', 'pol-zielony', 'pol-granat'],
    default: 'pf-braz',
  },
  mini: {
    colors: ['mini-brg', 'mini-cherry', 'mini-white', 'mini-black', 'mini-blue', 'mini-yellow'],
    default: 'mini-brg',
  },
  cinquecento: {
    colors: ['500-rosso', '500-bianco', '500-giallo', '500-verde', '500-azzurro', '500-grigio'],
    default: '500-rosso',
  },
  ferrari: {
    colors: ['f40-rosso', 'f40-giallo', 'f40-blu', 'f40-verde', 'f40-nero', 'f40-argento'],
    default: 'f40-rosso',
  },
  prius: {
    colors: ['pri-silver', 'pri-white', 'pri-black', 'pri-green', 'pri-aqua',
      'pri-bluemoon', 'pri-brilliant', 'pri-gold'],
    default: 'pri-silver',
  },
  ev1: {
    colors: ['ev1-red', 'ev1-green', 'ev1-blue', 'ev1-silver'],
    default: 'ev1-red',
  },
  landcruiser: {
    colors: ['lc-mustard', 'lc-dune', 'lc-rustic', 'lc-olive', 'lc-red', 'lc-white'],
    default: 'lc-mustard',
  },
  c2p: {
    colors: ['c2p-olive', 'c2p-khaki', 'c2p-feldgrau', 'c2p-sand', 'c2p-darkgreen', 'c2p-charcoal'],
    default: 'c2p-olive',
  },
  c4p: {
    colors: ['c4p-brwget', 'c4p-piasek', 'c4p-sepia', 'c4p-olive', 'c4p-feldgrau', 'c4p-brezent'],
    default: 'c4p-brwget',
  },
  fsc: {
    colors: ['star-oliwka', 'star-szary', 'star-niebieski', 'star-krem',
      'star-czerwony', 'star-zolty'],
    default: 'star-oliwka',
  },
  zuk: {
    colors: ['zuk-krem', 'zuk-groszek', 'zuk-stepowy', 'zuk-ocean',
      'zuk-pomarancz', 'zuk-czerwony', 'zuk-szary'],
    default: 'zuk-groszek',
  },
  peel: {
    colors: ['peel-white', 'peel-red', 'peel-blue'],
    default: 'peel-white',
  },
  oldsmobile: {
    colors: ['olds-provincial-white', 'olds-ebony-black', 'olds-ocean-turquoise',
      'olds-sapphire-blue', 'olds-nocturne-blue', 'olds-willow-gold',
      'olds-cinnamon-bronze', 'olds-burgundy', 'olds-scarlet', 'olds-peruvian-silver'],
    default: 'olds-ocean-turquoise',
  },
};

// Resolve a model's palette into plain color objects, ready for swatches.
export function paletteFor(model) {
  const id = model?.paint && PALETTES[model.paint] ? model.paint : 'maluch';
  const raw = PALETTES[id];
  const colors = raw.colors.map((cid) => PAINT_COLORS[cid]).filter(Boolean);
  const wanted = model?.defaultColor ?? raw.default;
  return {
    id,
    colors,
    default: colors.find((c) => c.id === wanted) ?? colors[0] ?? PAINT_COLORS.rosso,
  };
}

export function defaultColorFor(model) {
  return paletteFor(model).default;
}

export function colorById(id) {
  return PAINT_COLORS[id] ?? null;
}

// Full-RGB paint: any 24-bit hex becomes a paintable color object. The customs
// shop stores it as `custom:<hex>` in the registry so it survives a restart.
export function customColor(hex) {
  return { id: 'custom', name: 'Custom mix', hex: Number(hex) & 0xffffff };
}

// Accepts a stable id, a `custom:<hex>` string, a custom color object, a legacy
// numeric index into the classic palette, or nothing at all — always returns a
// color object that can be painted.
export function resolveColor(value, model) {
  if (value && typeof value === 'object' && Number.isFinite(value.hex)) {
    return customColor(value.hex);
  }
  if (typeof value === 'string') {
    if (/^custom:/i.test(value)) {
      const hex = parseInt(value.slice(7), 16);
      if (Number.isInteger(hex) && hex >= 0 && hex <= 0xffffff) return customColor(hex);
    }
    return PAINT_COLORS[value] ?? defaultColorFor(model);
  }
  if (typeof value === 'number') {
    // 0..5 are the legacy Maluch palette indexes; anything else is RGB hex.
    return value >= 0 && value < COLORS.length ? COLORS[value] : customColor(value);
  }
  return defaultColorFor(model);
}

// Classic Maluch swatches as an array, kept for legacy callers.
export const COLORS = PALETTES.maluch.colors.map((id) => PAINT_COLORS[id]);

export const DIMENSIONS = {
  length: 3.054, // m
  width: 1.378, // m
  height: 1.302, // m
  size: '3.05 x 1.38 x 1.30 m',
  wheelbase: 1.84, // m
  layout: 'RR (rear engine, rear drive)',
  gearbox: '4-speed manual (1st unsync)',
  tank: 21, // L
};
