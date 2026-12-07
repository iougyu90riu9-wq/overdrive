// Paint shop: recolor the line-art sprites in code, without new assets.
//
// Phaser's setTint() is MULTIPLICATIVE: tint * greyRoof(144) gives a muddy
// tinted roof instead of a neutral one. Here we bake a per-color texture and
// repaint only the near-white body pixels, leaving black outlines/glass, the
// grey (144/54) roofs and original trim details, protected near-whites
// (0xf2ffff), and the red/yellow details exactly as drawn.
//
// A short ramp (200 -> 255) keeps anti-aliased body edges smooth while never
// touching the 144/54 greys used for roofs.
//
// An optional trim overlay (the green/white/red bands in `texture trim.png`)
// is composited in the same pass. The PNG carries its own alpha: transparent
// pixels are empty, opaque white is a real part of the tricolore. Ink only
// lands on pixels that were paintable body in the source sprite, so stripes
// never spill over outlines, glass or the transparent surround.
//
// Two entry points:
//   paintedKey()  — immutable texture per hex, used by the fixed palettes.
//   livePaintKey()— one reusable texture per sprite, redrawn in place. The
//                   configurator's RGB sliders sweep through 16 million colors,
//                   so caching every intermediate hex would leak textures.

const WHITE_MIN = 200;
const TRIM_KEY = 'paint-trim';
// As-found barn finds get the rust/dust texture blended over their body
// pixels. Strong enough to read as rot, light enough to keep the paint color.
const RUST_KEY = 'rust-overlay';
export const RUST_STRENGTH = 0.8;
// Sampling the rust PNG once per canvas size keeps the RGB slider smooth:
// livePaintKey() runs on every pointer move.
const rustCache = new Map();

// Pure blend for one body pixel, so the rust rule is testable in Node.
export function rustPixel(r, g, b, rust, w = 1) {
  const a = ((rust?.[3] ?? 0) / 255) * w * RUST_STRENGTH;
  if (a <= 0) return [r, g, b];
  return [
    r + (rust[0] - r) * a,
    g + (rust[1] - g) * a,
    b + (rust[2] - b) * a,
  ];
}

function rustPixels(scene, canvas) {
  if (!scene.textures.exists(RUST_KEY)) return null;
  const key = canvas.width + 'x' + canvas.height;
  if (rustCache.has(key)) return rustCache.get(key);
  const src = scene.textures.get(RUST_KEY).getSourceImage();
  const c = document.createElement('canvas');
  c.width = canvas.width;
  c.height = canvas.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  rustCache.set(key, data);
  return data;
}

// Near-white colors that must stay exactly as drawn. 0xf2ffff is pale enough
// to pass the ramp above, so it needs an explicit exclusion.
const PROTECTED = [0xf2ffff];
const PROTECT_TOL = 8; // per channel; pure white differs by 13 in red, so it stays paintable

// Paint `colorHex` into an already-sized canvas from the source sprite. The
// source is redrawn every time, so repeated live repaints never accumulate.
function bakePaint(scene, baseKey, canvas, colorHex, trimId, rust = false) {
  const src = scene.textures.get(baseKey).getSourceImage();
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0);

  // The trim is baked from a normal PNG with a transparent background: sample
  // it at sprite size and use its alpha. Missing texture == no trim, no crash.
  let trimData = null;
  if (trimId !== 'none' && scene.textures.exists(TRIM_KEY)) {
    const trimSrc = scene.textures.get(TRIM_KEY).getSourceImage();
    const tc = document.createElement('canvas');
    tc.width = canvas.width;
    tc.height = canvas.height;
    const tctx = tc.getContext('2d', { willReadFrequently: true });
    tctx.drawImage(trimSrc, 0, 0, tc.width, tc.height);
    trimData = tctx.getImageData(0, 0, tc.width, tc.height).data;
  }
  const rustData = rust ? rustPixels(scene, canvas) : null;

  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  const cr = (colorHex >> 16) & 0xff;
  const cg = (colorHex >> 8) & 0xff;
  const cb = colorHex & 0xff;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];

    let keep = false;
    for (const hex of PROTECTED) {
      const pr = (hex >> 16) & 0xff, pg = (hex >> 8) & 0xff, pb = hex & 0xff;
      if (Math.abs(r - pr) <= PROTECT_TOL &&
          Math.abs(g - pg) <= PROTECT_TOL &&
          Math.abs(b - pb) <= PROTECT_TOL) {
        keep = true;
        break;
      }
    }
    if (keep) continue;

    const lo = Math.min(r, g, b);
    if (lo <= WHITE_MIN) continue; // black / grey roof / colored detail: untouched

    // whiteness: 200 -> 0 (no paint), 255 -> 1 (full paint)
    const w = (lo - WHITE_MIN) / (255 - WHITE_MIN);
    d[i]     += (cr - d[i])     * w;
    d[i + 1] += (cg - d[i + 1]) * w;
    d[i + 2] += (cb - d[i + 2]) * w;

    // Trim last, and only where there was body to paint. `w` fades the ink
    // along the car's anti-aliased edges; the PNG's own alpha fades its bands.
    if (trimData) {
      const a = w * (trimData[i + 3] / 255);
      if (a > 0) {
        d[i]     += (trimData[i]     - d[i])     * a;
        d[i + 1] += (trimData[i + 1] - d[i + 1]) * a;
        d[i + 2] += (trimData[i + 2] - d[i + 2]) * a;
      }
    }
    // Rust rides on the same body mask, so glass, outlines and roofs stay
    // clean while the paint underneath still shows through the dust.
    if (rustData) {
      const a = (rustData[i + 3] / 255) * w * RUST_STRENGTH;
      if (a > 0) {
        d[i]     += (rustData[i]     - d[i])     * a;
        d[i + 1] += (rustData[i + 1] - d[i + 1]) * a;
        d[i + 2] += (rustData[i + 2] - d[i + 2]) * a;
      }
    }
    // alpha is left alone — the sprite silhouette is unchanged
  }

  ctx.putImageData(image, 0, 0);
}

function newCanvas(scene, baseKey) {
  const src = scene.textures.get(baseKey).getSourceImage();
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  return canvas;
}

// Phaser's TextureManager is global and survives scene restarts, so the
// existence check is enough to make this idempotent.
export function paintedKey(scene, baseKey, colorHex, trimId = 'none', rust = false) {
  const trimmed = trimId !== 'none';
  const key = `${baseKey}-paint-${colorHex.toString(16).padStart(6, '0')}`
    + (trimmed ? `-trim-${trimId}` : '') + (rust ? '-rust' : '');
  if (scene.textures.exists(key)) return key;

  const canvas = newCanvas(scene, baseKey);
  bakePaint(scene, baseKey, canvas, colorHex, trimId, rust);
  scene.textures.addCanvas(key, canvas);
  return key;
}

// Baked light variants for AI traffic. The sprites are drawn front-left, so
// local -x is the nose (headlights) and local +x the tail (brake lights).
// Every state is a one-off canvas baked from the already-painted texture; the
// frame loop only swaps a Phaser Image's texture key, never creates graphics.
// 'off' has subtle headlights, 'brake' adds red tails, 'left'/'right' add amber
// corner indicators for the corner signal baked into each traffic path.
export function trafficLightKey(scene, baseKey, colorHex, state = 'off') {
  const painted = paintedKey(scene, baseKey, colorHex, 'none');
  const key = `${painted}-lights-${state}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get(painted).getSourceImage();
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const w = canvas.width, h = canvas.height;
  const glow = (x, y, r, rgb, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${alpha})`);
    g.addColorStop(0.45, `rgba(${rgb},${alpha * 0.5})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // Headlights, always faintly on, at the nose.
  glow(w * 0.055, h * 0.30, w * 0.04, '255,244,196', 0.5);
  glow(w * 0.055, h * 0.70, w * 0.04, '255,244,196', 0.5);
  if (state === 'brake') {
    glow(w * 0.945, h * 0.31, w * 0.045, '255,48,36', 0.95);
    glow(w * 0.945, h * 0.69, w * 0.045, '255,48,36', 0.95);
  } else if (state === 'left' || state === 'right') {
    const y = state === 'left' ? h * 0.24 : h * 0.76;
    glow(w * 0.10, y, w * 0.035, '255,158,0', 0.9);
    glow(w * 0.90, y, w * 0.035, '255,158,0', 0.9);
  }
  scene.textures.addCanvas(key, canvas);
  return key;
}

// Recolor one pixel of a bolt-on part. The paintable overlays (WING, ROOF)
// are white fill with black outlines: near-white pixels take the body paint,
// the line art and transparent surround stay exactly as drawn. Exported as a
// pure function so the color rule can be tested without a browser canvas.
export function partPixel(r, g, b, colorHex) {
  const lo = Math.min(r, g, b);
  if (lo <= WHITE_MIN) return [r, g, b];
  const w = (lo - WHITE_MIN) / (255 - WHITE_MIN);
  const cr = (colorHex >> 16) & 0xff;
  const cg = (colorHex >> 8) & 0xff;
  const cb = colorHex & 0xff;
  return [r + (cr - r) * w, g + (cg - g) * w, b + (cb - b) * w];
}

// Painted version of a tuning part, redrawn in place so RGB dragging never
// grows the texture cache. One texture per part id.
export function paintPartKey(scene, sourceKey, colorHex, partId) {
  const key = `tune-${partId}-painted`;
  const src = scene.textures.get(sourceKey).getSourceImage();
  if (!scene.textures.exists(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = src.width;
    canvas.height = src.height;
    scene.textures.addCanvas(key, canvas);
  }
  const texture = scene.textures.get(key);
  const canvas = texture.getSourceImage();
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue; // transparent surround
    const [r, g, b] = partPixel(d[i], d[i + 1], d[i + 2], colorHex);
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(image, 0, 0);
  texture.refresh();
  return key;
}

// On-foot sprite: one reusable canvas per source frame, repainted in place.
// Torso and legs are independent groups; the same legs canvas serves both
// walking frames of one color. Only near-white fill changes, so the yellow
// head, the black line art and the transparent surround survive untouched.
export function humieKey(scene, sourceKey, colorHex, part) {
  const key = `humie:${part}:${sourceKey}`;
  const src = scene.textures.get(sourceKey).getSourceImage();
  if (!scene.textures.exists(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = src.width;
    canvas.height = src.height;
    scene.textures.addCanvas(key, canvas);
  }
  const texture = scene.textures.get(key);
  const canvas = texture.getSourceImage();
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const [r, g, b] = partPixel(d[i], d[i + 1], d[i + 2], colorHex);
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(image, 0, 0);
  texture.refresh();
  return key;
}

// Full-RGB preview: one canvas per sprite+trim, overwritten on every call.
// Callers can sweep all 16.7 million colors without growing the texture cache.
export function livePaintKey(scene, baseKey, colorHex, trimId = 'none', rust = false) {
  const key = `${baseKey}-custom-paint${trimId !== 'none' ? `-trim-${trimId}` : ''}${rust ? '-rust' : ''}`;
  if (!scene.textures.exists(key)) {
    scene.textures.addCanvas(key, newCanvas(scene, baseKey));
  }
  const texture = scene.textures.get(key);
  bakePaint(scene, baseKey, texture.getSourceImage(), colorHex, trimId, rust);
  texture.refresh();
  return key;
}
