// Saved builds for the configurator's BUILD tab.
//
// Three slots in localStorage, with a small pure core so the same rules can
// be exercised headlessly with a fake storage object (test/builds.mjs).
// A corrupt or stale entry reads back as empty rather than breaking the menu.

const KEY = 'od.builds.v1';
// Career keeps its own build slots so a saved build can never load a car the
// player does not own in that profile (or leak progress into the sandbox).
export const CAREER_BUILDS_KEY = 'od.career.builds.v1';
export const SLOT_COUNT = 3;

export const emptySlots = () => Array.from({ length: SLOT_COUNT }, () => null);

function defaultStore() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

function valid(build) {
  return !!build
    && Number.isInteger(build.variantIndex) && build.variantIndex >= 0
    && Number.isInteger(build.hex) && build.hex >= 0 && build.hex <= 0xffffff
    && typeof build.colorId === 'string'
    && typeof build.trimId === 'string'
    && typeof build.tuningCode === 'string'
    // Old saves predate performance parts; an absent code is an empty build.
    && (build.modsCode === undefined || typeof build.modsCode === 'string')
    && (build.swapId === null || typeof build.swapId === 'string');
}

export function loadSlots(store = defaultStore(), key = KEY) {
  const slots = emptySlots();
  if (!store) return slots;
  try {
    const raw = store.getItem(key);
    if (!raw) return slots;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return slots;
    for (let i = 0; i < SLOT_COUNT; i++) {
      if (valid(parsed[i])) slots[i] = { ...parsed[i] };
    }
  } catch { /* a broken save is treated as no save */ }
  return slots;
}

function write(slots, store, key) {
  if (!store) return slots;
  try { store.setItem(key, JSON.stringify(slots)); } catch { /* storage full or blocked */ }
  return slots;
}

export function saveBuildSlot(index, build, store = defaultStore(), key = KEY) {
  if (!Number.isInteger(index) || index < 0 || index >= SLOT_COUNT || !valid(build)) {
    return loadSlots(store, key);
  }
  const slots = loadSlots(store, key);
  slots[index] = { ...build, savedAt: Date.now() };
  return write(slots, store, key);
}

export function deleteBuildSlot(index, store = defaultStore(), key = KEY) {
  const slots = loadSlots(store, key);
  if (!Number.isInteger(index) || index < 0 || index >= SLOT_COUNT) return slots;
  slots[index] = null;
  return write(slots, store, key);
}

export function buildFromState(state) {
  return {
    variantIndex: state.variantIndex,
    hex: state.hex,
    colorId: state.colorId,
    trimId: state.trimId,
    swapId: state.swapId ?? null,
    tuningCode: state.tuningCode ?? 'stock',
    modsCode: state.modsCode ?? '',
  };
}
