// Which world the game is driving in. Kept in its own tiny module so the
// world facade, the elevation queries and the scenes can all read it without
// importing each other (and creating a cycle).

const KEY = 'od.map.v1';
const VALID = new Set(['countryside', 'europe']);

let active = 'countryside';

export function setActiveMapId(id) {
  active = VALID.has(id) ? id : 'countryside';
  try {
    if (globalThis.localStorage) localStorage.setItem(KEY, active);
  } catch { /* private browsing / storage disabled: session-only selection */ }
  return active;
}

export function activeMapId() {
  return active;
}

export function isEuropeMap() {
  return active === 'europe';
}

export function loadActiveMap() {
  try {
    const saved = globalThis.localStorage?.getItem(KEY);
    if (VALID.has(saved)) active = saved;
  } catch { /* keep the default */ }
  return active;
}
