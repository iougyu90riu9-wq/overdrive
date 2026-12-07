// Visual tuning: bolt-ons for the Fiat 126 from Assets/tuning/, a selectable
// flatbed body for the FSC Star (Assets/FSC Star 25 flatbed.png) and the Żuk
// camping tent (Assets/tuning/FSC Zuk tent.png).
//
// Each PNG is a full 640x480 transparent overlay drawn at the same size and
// position as the base line-art sprite, so parts can be stacked in Phaser
// without baking new textures. Parts are grouped into slots: options inside a
// slot are alternatives (they occupy the same pixels), while different slots
// can be combined freely. Wings and spoilers also carry an `aero` spec that
// buildVariant() turns into downforce and drag; the flatbed remains cosmetic.
//
// The source filenames are kept verbatim, including their typos, so the assets
// can be swapped out later without touching the game code.

const FIAT_MODELS = ['126-594', '126p-652', '126-bis'];

export const TUNING_PARTS = {
  'back-spoiler': {
    id: 'back-spoiler',
    name: 'Rear lip spoiler',
    label: 'LIP',
    slot: 'rear',
    key: 'tune-back-spoiler',
    file: 'Fiat 126 back spioler.png', models: FIAT_MODELS,
    note: 'A modest bolt-on lip across the engine lid. Subtle and period-correct.',
    aero: { downforce: 0.45, front: 0.15, cda: 0.015 },
  },
  'mini-wing': {
    id: 'mini-wing',
    name: 'Mini Integrale wing',
    label: 'WING',
    slot: 'rear',
    key: 'tune-mini-wing',
    file: 'Fiat 126 Mini Integrale spoiler.png', models: FIAT_MODELS,
    note: 'Tall slatted rear wing in the Mini Integrale rally style. Painted to match the body; the black outline stays as drawn.',
    paint: true, // white fill takes the car's RGB paint, black line art stays
    aero: { downforce: 1.1, front: 0.2, cda: 0.05 },
  },
  louver: {
    id: 'louver',
    name: 'Rear window louver',
    label: 'LOUVER',
    slot: 'glass',
    key: 'tune-rear-louver',
    file: 'Fiat 126 rear window louver.png', models: FIAT_MODELS,
    note: 'Slatted cover over the rear glass and engine deck.',
    aero: { downforce: 0.1, front: 0.35, cda: 0.005 },
  },
  'roof-spoiler': {
    id: 'roof-spoiler',
    name: 'Roof spoiler',
    label: 'ROOF',
    slot: 'roof',
    key: 'tune-roof-spoiler',
    file: 'Fiat 126 roof spoiler.png', models: FIAT_MODELS,
    note: 'Outline-style deflector at the trailing edge of the roof. Painted to match the body.',
    paint: true,
    aero: { downforce: 0.35, front: 0.15, cda: 0.01 },
  },
  'roof-spoiler-ii': {
    id: 'roof-spoiler-ii',
    name: 'Roof spoiler II',
    label: 'ROOF II',
    slot: 'roof',
    key: 'tune-roof-spoiler-ii',
    file: 'Fiat 126 roof spoiler2.png', models: FIAT_MODELS,
    note: 'Solid, darker roof deflector — the louder alternative.',
    aero: { downforce: 0.55, front: 0.15, cda: 0.02 },
  },
  grille: {
    id: 'grille',
    name: 'Front grille',
    label: 'GRILLE',
    slot: 'front',
    key: 'tune-front-grille',
    file: 'Fiat 126 trunk grils.png', models: FIAT_MODELS,
    note: 'Bold front grille inserts. Stored in Assets/tuning as "trunk grils".',
  },
  // The Star's cargo bed is a second 640x480 overlay, drawn over the bare
  // cab-and-chassis art in exactly the same way as the Fiat bolt-ons. Cosmetic
  // only: the truck's mass and handling are the same with or without it.
  flatbed: {
    id: 'flatbed',
    name: 'Flatbed body',
    label: 'BED',
    slot: 'bed',
    key: 'star-flatbed',
    file: 'FSC Star 25 flatbed.png',
    models: ['star-25', 'star-27'], // only the Star family can fit it
    note: 'A steel drop-side bed bolted to the ladder chassis. Turns the cab-and-chassis Star into a working lorry.',
  },
  // The Żuk camping annex: a canvas awning pegged alongside the vehicle.
  // Fits the late vans and both pickup bodies; cosmetic like the flatbed.
  tent: {
    id: 'tent',
    name: 'Camping tent',
    label: 'TENT',
    slot: 'camp',
    key: 'zuk-tent',
    file: 'FSC Zuk tent.png',
    models: ['zuk-a03', 'zuk-a13', 'zuk-a13m'],
    note: 'A canvas annex pitched off the Żuk for a night at the track. Cosmetic: it adds shelter, not downforce.',
  },
};

// Draw order follows this list: the Fiat front/glass/roof/rear stack, then the
// Star bed and the Żuk camp overlay. Overlapping slots composite in this order
// so a roof spoiler sits under the rear wing, as on the real car.
export const TUNING_SLOTS = [
  { id: 'front', label: 'FRONT', options: ['none', 'grille'] },
  { id: 'glass', label: 'REAR GLASS', options: ['none', 'louver'] },
  { id: 'roof', label: 'ROOF', options: ['none', 'roof-spoiler', 'roof-spoiler-ii'] },
  { id: 'rear', label: 'REAR WING', options: ['none', 'back-spoiler', 'mini-wing'] },
  // Appended, not inserted: old saved tuning codes have four fields and must
  // keep meaning the same thing.
  { id: 'bed', label: 'BODY', options: ['none', 'flatbed'] },
  { id: 'camp', label: 'CAMP', options: ['none', 'tent'] },
];

// Parts can be scoped to a model family (the Fiat bolt-ons and the Star bed
// share the overlay machinery but are not interchangeable).
export function partFitsModel(part, model) {
  return !!part && (!part.models || part.models.includes(model?.id));
}

export function tuningSlotsFor(model) {
  return TUNING_SLOTS.map((slot) => ({
    ...slot,
    options: slot.options.filter((id) => id === 'none' || partFitsModel(TUNING_PARTS[id], model)),
  })).filter((slot) => slot.options.length > 1);
}

// The Star's flatbed is a covered load area: freight is carried underneath
// the tarp, so the crate art must not be drawn over the body.
export const bodyIsCovered = (selection) => selection?.bed === 'flatbed';

// Drop parts that cannot fit a newly selected model, so a saved Fiat wing
// never follows the player into a Star (or the other way round).
export function sanitizeTuning(selection, model) {
  const sel = { ...defaultTuning(), ...(selection ?? {}) };
  for (const slot of TUNING_SLOTS) {
    if (!partFitsModel(TUNING_PARTS[sel[slot.id]], model)) sel[slot.id] = 'none';
  }
  return sel;
}

export const PART_IDS = Object.keys(TUNING_PARTS);

export function defaultTuning() {
  const sel = {};
  for (const slot of TUNING_SLOTS) sel[slot.id] = 'none';
  return sel;
}

export function partById(id) {
  return TUNING_PARTS[id] ?? null;
}

// Stable string for the registry / scene hand-off. 'stock' means no parts.
export function tuningCode(selection) {
  const ids = TUNING_SLOTS.map((s) => selection?.[s.id] ?? 'none');
  return ids.every((id) => id === 'none') ? 'stock' : ids.join(':');
}

export function parseTuning(code) {
  const sel = defaultTuning();
  if (!code || code === 'stock') return sel;
  const ids = String(code).split(':');
  TUNING_SLOTS.forEach((slot, i) => {
    const id = ids[i];
    if (id && id !== 'none' && TUNING_PARTS[id]?.slot === slot.id) sel[slot.id] = id;
  });
  return sel;
}

// Parts in draw order, for both the customs preview and the drive sprite.
export function activeParts(selection) {
  const sel = selection ?? defaultTuning();
  const parts = [];
  for (const slot of TUNING_SLOTS) {
    const part = TUNING_PARTS[sel[slot.id]];
    if (part && part.slot === slot.id) parts.push(part);
  }
  return parts;
}
