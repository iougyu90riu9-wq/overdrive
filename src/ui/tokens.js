// Shared design tokens for the configurator UI.
//
// Phaser Shapes/Graphics need numeric colors while Text styles need CSS
// strings. Each color is defined once as a pair, so a theme change happens in
// this file only instead of in every scene (the old garage/customs scenes
// each carried their own copy of the palette and its numeric twin).

export const COLOR = {
  bg:         { css: '#0b0e13', n: 0x0b0e13 },
  panel:      { css: '#11161d', n: 0x11161d },
  raised:     { css: '#171e27', n: 0x171e27 },
  hover:      { css: '#1d2834', n: 0x1d2834 },
  line:       { css: '#232b36', n: 0x232b36 },
  lineBright: { css: '#334153', n: 0x334153 },
  text:       { css: '#e8edf4', n: 0xe8edf4 },
  muted:      { css: '#8492a6', n: 0x8492a6 },
  accent:     { css: '#5ad1ff', n: 0x5ad1ff },
  accentBright: { css: '#8ce4ff', n: 0x8ce4ff },
  accentSoft: { css: '#2a7a99', n: 0x2a7a99 },
  power:      { css: '#ffb020', n: 0xffb020 },
  good:       { css: '#5ce08a', n: 0x5ce08a },
  bad:        { css: '#ff6b6b', n: 0xff6b6b },
};

export const FONT = {
  sans: '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif',
  mono: 'Consolas, "SFMono-Regular", "Liberation Mono", monospace',
};

export const SIZE = {
  tiny: 9, xs: 10, sm: 11, md: 13, lg: 16, xl: 22, display: 30,
};

export const MOTION = {
  fast: 120, normal: 200, slow: 320, ease: 'Sine.easeOut',
};

export const RADIUS = 8;

// Fixed design canvas; Phaser.Scale.FIT letterboxes it to the window.
export const LAYOUT = {
  W: 1280, H: 720,
  headerH: 64, tabsH: 44, footerH: 64,
  railW: 252, detailsW: 312, gap: 16,
};

export const cssToNum = (css) => parseInt(css.slice(1), 16);
export const numToCss = (n) => '#' + n.toString(16).padStart(6, '0');

export function textStyle(size = SIZE.md, color = COLOR.text.css, extra = {}) {
  return { fontFamily: FONT.sans, fontSize: size + 'px', color, ...extra };
}
