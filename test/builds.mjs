// Headless validation of the saved-build slots (no browser needed).
// Run: npm run builds
import {
  SLOT_COUNT, emptySlots, loadSlots, saveBuildSlot, deleteBuildSlot, buildFromState,
} from '../src/data/buildSlots.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

function fakeStore() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    raw: data,
  };
}

const store = fakeStore();
const build = buildFromState({
  variantIndex: 1, hex: 0xf1c40f, colorId: 'giallo', trimId: 'none',
  swapId: 'hayabusa', tuningCode: 'none:louver:none:mini-wing',
});

check(SLOT_COUNT === 3, 'expected three build slots');
check(emptySlots().length === SLOT_COUNT && emptySlots().every((s) => s === null), 'empty slots');
check(loadSlots(store).every((s) => s === null), 'fresh storage is empty');

const saved = saveBuildSlot(1, build, store);
check(saved[1]?.hex === 0xf1c40f && saved[1]?.swapId === 'hayabusa', 'saved slot round-trip');
check(loadSlots(store)[1]?.tuningCode === build.tuningCode, 'tuning code survives the save');
check(loadSlots(store)[0] === null && loadSlots(store)[2] === null, 'other slots untouched');

saveBuildSlot(0, buildFromState({
  variantIndex: 4, hex: 0x123456, colorId: 'rosso', trimId: 'stripe', swapId: null, tuningCode: 'stock',
}), store);
check(loadSlots(store).filter(Boolean).length === 2, 'two independent slots');

const cleared = deleteBuildSlot(1, store);
check(cleared[1] === null && loadSlots(store)[0]?.hex === 0x123456, 'delete only the chosen slot');
check(deleteBuildSlot(99, store).filter(Boolean).length === 1, 'out-of-range delete is a no-op');
check(saveBuildSlot(-1, build, store).filter(Boolean).length === 1, 'out-of-range save is a no-op');

store.raw.set('od.builds.v1', '{not json');
check(loadSlots(store).every((s) => s === null), 'corrupt save reads as empty');
store.raw.set('od.builds.v1', JSON.stringify([{ hex: 5 }, null, null]));
check(loadSlots(store).every((s) => s === null), 'incomplete entry is rejected');
check(loadSlots(null).every((s) => s === null), 'no storage is safe');

if (errors.length) {
  console.error('build slots FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, slots: SLOT_COUNT, checks: 12 }));
