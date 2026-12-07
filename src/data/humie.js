// Palette and resolver for the on-foot sprite. The torso and legs are painted
// independently; the yellow head and the black line art stay as drawn because
// only near-white pixels take the color (see paint.js / humieKey).
//
// Colors are stored as preset ids or 'custom:rrggbb', the same stable form the
// car paint uses, so editing a preset later never breaks a saved build.

export const HUMIE_PARTS = ['torso', 'legs'];

export const HUMIE_PRESETS = [
  { id: 'chalk', name: 'Chalk', hex: 0xf2f2ec },
  { id: 'rust', name: 'Rust red', hex: 0xc0392b },
  { id: 'denim', name: 'Denim', hex: 0x2f6fa3 },
  { id: 'moss', name: 'Moss', hex: 0x4f7a3a },
  { id: 'honey', name: 'Honey', hex: 0xe8c33a },
  { id: 'slate', name: 'Slate', hex: 0x2f3540 },
];

export const HUMIE_DEFAULT = { torso: 0xf2f2ec, legs: 0x2f3540 };

export function resolveHumieColor(value, part) {
  const fallback = HUMIE_DEFAULT[part] ?? 0xffffff;
  if (Number.isInteger(value)) return value & 0xffffff;
  if (typeof value !== 'string' || !value) return fallback;
  if (value.startsWith('custom:')) {
    const hex = parseInt(value.slice(7), 16);
    return Number.isNaN(hex) ? fallback : hex & 0xffffff;
  }
  return HUMIE_PRESETS.find((p) => p.id === value)?.hex ?? fallback;
}

export function humieColorName(hex) {
  return HUMIE_PRESETS.find((p) => p.hex === hex)?.name ?? 'Custom';
}

// Next preset in the ring; custom mixes jump to the first one.
export function nextHumieColor(hex) {
  const at = HUMIE_PRESETS.findIndex((p) => p.hex === hex);
  return HUMIE_PRESETS[(at + 1) % HUMIE_PRESETS.length].hex;
}
