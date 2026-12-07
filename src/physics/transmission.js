// Which gearboxes have no synchromesh on the lowest gears? Before synchro,
// engaging 1st or reverse while anything is still turning means the dog teeth
// have to be matched by hand; in the sim that is a 'grind' from shift(). The
// variant's gearbox label is the documented source of truth. A few early
// entries describe it in their note instead, so those are listed by id.
export function hasUnsynchronizedFirst(variant) {
  if (!variant) return false;
  const flag = variant.physics?.unsynchronizedFirst;
  if (typeof flag === 'boolean') return flag;
  const label = (variant.gearbox || '').toLowerCase();
  if (/unsync|non-synchronized|3-sync|2nd.?4th synchronized/.test(label)) return true;
  if (/^126/.test(variant.id || '')) return true; // Fiat 126 family
  return variant.id === 'syrena-sport'; // early Syrena box, like the 100's
}
