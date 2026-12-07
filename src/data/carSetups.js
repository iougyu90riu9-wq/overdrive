// Per-car setups: paint, engine swap, bolt-on tuning and functional
// performance parts are stored on the specific car they were fitted to.
//
// Nothing migrates from car to car. Each roster model keeps its own setup
// keyed by its stable `id`; an untouched car starts stock (factory paint,
// no swap, no parts). Switching cars saves nothing onto the target and
// carries nothing over from the car you left.
//
// Same pure-core + storage pattern as buildSlots.js so it can be exercised
// headlessly with a fake storage object. The in-session Phaser registry
// mirrors this map under `od.carSetups`; localStorage persists it per mode.

import { defaultColorFor, resolveTrim } from './cars.js';
import { sanitizeTuning, parseTuning, tuningCode } from './tuning.js';
import { sanitizeMods, parseMods, modCode } from './mods.js';
import { swapFamilyForModel } from './swaps.js';

export const CAR_SETUPS_KEY = 'od.carSetups.v1';

// Stable per-car key: the roster model's id.
export function carKeyFor(model) {
  return typeof model?.id === 'string' ? model.id : '';
}

function defaultStore() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

// A fresh car: factory paint, no trim, stock engine, no parts.
export function emptyCarSetup(model) {
  const color = defaultColorFor(model);
  return {
    hex: (color?.hex ?? 0) & 0xffffff,
    colorId: color?.id ?? 'custom',
    trimId: 'none',
    swapId: null,
    tuningCode: 'stock',
    modsCode: '',
  };
}

// Coerce a saved (possibly stale or corrupt) per-car entry into a valid
// setup for this exact model: paint clamped, trim known, swap only if it
// belongs to this car's family, parts re-checked against the model + swap.
export function sanitizeCarSetup(saved, model) {
  const base = emptyCarSetup(model);
  if (!saved || typeof saved !== 'object') return base;

  const hex = Number.isInteger(saved.hex) && saved.hex >= 0 && saved.hex <= 0xffffff
    ? saved.hex : base.hex;
  const colorId = typeof saved.colorId === 'string' && saved.colorId ? saved.colorId : base.colorId;
  const trimId = resolveTrim(saved.trimId ?? saved.trim ?? base.trimId);

  let swapId = typeof saved.swapId === 'string' && saved.swapId ? saved.swapId : null;
  const family = swapFamilyForModel(model);
  if (swapId && !family?.engines.some((e) => e.id === swapId)) swapId = null;

  const tuningSel = sanitizeTuning(
    parseTuning(typeof saved.tuningCode === 'string' ? saved.tuningCode : base.tuningCode), model,
  );
  const modsSel = sanitizeMods(
    parseMods(typeof saved.modsCode === 'string' ? saved.modsCode : base.modsCode), model, swapId,
  );

  return {
    hex,
    colorId,
    trimId,
    swapId,
    tuningCode: tuningCode(tuningSel),
    modsCode: modCode(modsSel),
  };
}

// Read the whole per-car map. A corrupt or stale blob reads back as empty.
export function loadCarSetups(store = defaultStore(), key = CAR_SETUPS_KEY) {
  if (!store) return {};
  try {
    const raw = store.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out = {};
    for (const [id, setup] of Object.entries(parsed)) {
      if (setup && typeof setup === 'object' && !Array.isArray(setup)) out[id] = { ...setup };
    }
    return out;
  } catch { return {}; }
}

export function persistCarSetups(setups, store = defaultStore(), key = CAR_SETUPS_KEY) {
  if (!store) return setups;
  try { store.setItem(key, JSON.stringify(setups ?? {})); } catch { /* storage full or blocked */ }
  return setups;
}

export function clearCarSetups(store = defaultStore(), key = CAR_SETUPS_KEY) {
  if (!store) return;
  try { store.removeItem(key); } catch { /* ignore */ }
}

// The saved setup for one car, sanitized against that car; stock if untouched.
export function setupForCar(setups, model) {
  const key = carKeyFor(model);
  return sanitizeCarSetup(key ? setups?.[key] : null, model);
}
