// Small, stateful UI primitives shared by the configurator and its tabs.
//
// Each controller owns its objects and listeners and exposes destroy(), so a
// tab switch can tear down its whole content panel without leaking input
// handlers or stale tweens. Colors, type and motion all come from tokens.js.

import { COLOR, FONT, SIZE, MOTION, RADIUS, textStyle, cssToNum } from './tokens.js';

export function text(scene, x, y, content, opts = {}) {
  const { size = SIZE.md, color = COLOR.text.css, font, ...rest } = opts;
  return scene.add.text(x, y, content, {
    fontFamily: font ?? FONT.sans,
    fontSize: size + 'px',
    color,
    ...rest,
  });
}

export function panel(scene, x, y, w, h, title, opts = {}) {
  const radius = opts.radius ?? RADIUS;
  const g = scene.add.graphics();
  g.fillStyle(opts.fill ?? COLOR.panel.n, opts.alpha ?? 1);
  g.fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(1, opts.line ?? COLOR.line.n, 1);
  g.strokeRoundedRect(x, y, w, h, radius);
  // A one-pixel top highlight reads as a bevel without a second panel.
  if (opts.highlight !== false) {
    g.lineStyle(1, COLOR.text.n, 0.05);
    g.lineBetween(x + radius, y + 1, x + w - radius, y + 1);
  }
  const label = title
    ? text(scene, x + 16, y + 13, title.toUpperCase(), {
      size: SIZE.xs, color: COLOR.muted.css, fontStyle: 'bold',
    })
    : null;
  return {
    g, label,
    destroy() { g.destroy(); label?.destroy(); },
  };
}

export function divider(scene, x, y, w) {
  return scene.add.rectangle(x, y, w, 1, COLOR.line.n).setOrigin(0, 0.5);
}

// x/y are the top-left corner. Returns a controller with setLabel,
// setSelected, setEnabled and destroy. `primary` styles the main CTA.
export function button(scene, x, y, w, h, label, onClick, opts = {}) {
  const container = scene.add.container(x, y);
  const primary = !!opts.primary;
  const fill = primary
    ? { normal: COLOR.accent.n, hover: COLOR.accentBright.n, down: COLOR.accentSoft.n }
    : { normal: COLOR.raised.n, hover: COLOR.hover.n, down: COLOR.accentSoft.n };
  const bg = scene.add.rectangle(w / 2, h / 2, w, h, fill.normal)
    .setStrokeStyle(1, primary ? COLOR.accent.n : COLOR.line.n)
    .setInteractive({ useHandCursor: true });
  const caption = text(scene, w / 2, h / 2 - 1, label, {
    size: opts.size ?? SIZE.sm,
    color: primary ? COLOR.bg.css : COLOR.text.css,
    fontStyle: opts.bold === false ? 'normal' : 'bold',
  }).setOrigin(0.5);
  container.add([bg, caption]);

  const state = { hover: false, down: false, selected: false, enabled: true };
  function redraw() {
    if (!state.enabled) {
      bg.setAlpha(0.4); caption.setAlpha(0.4);
      return;
    }
    bg.setAlpha(1); caption.setAlpha(1);
    bg.setFillStyle(state.down ? fill.down : state.hover ? fill.hover : fill.normal);
    const stroke = primary ? COLOR.accent.n
      : state.selected ? COLOR.accent.n : COLOR.line.n;
    bg.setStrokeStyle(state.selected && !primary ? 2 : 1, stroke);
    caption.setColor(primary ? COLOR.bg.css
      : state.selected ? COLOR.accent.css : COLOR.text.css);
  }

  bg.on('pointerover', () => { state.hover = true; redraw(); });
  bg.on('pointerout', () => { state.hover = false; state.down = false; redraw(); });
  bg.on('pointerdown', () => {
    if (!state.enabled) return;
    state.down = true; redraw();
  });
  bg.on('pointerup', () => {
    if (!state.enabled) return;
    const clicked = state.down;
    state.down = false; redraw();
    if (clicked) onClick?.();
  });

  return {
    container, bg, caption,
    setLabel(value) { caption.setText(value); },
    setSelected(value) { state.selected = !!value; redraw(); },
    setEnabled(value) {
      state.enabled = !!value;
      if (!state.enabled) { state.hover = false; state.down = false; }
      bg.input.enabled = state.enabled;
      redraw();
    },
    destroy() { container.destroy(true); },
  };
}

// Compact button sized to its caption; used for filters and part chips.
export function chip(scene, x, y, label, onClick, opts = {}) {
  const measure = scene.make.text({
    text: label,
    style: textStyle(opts.size ?? SIZE.tiny, COLOR.text.css),
  });
  const w = opts.width ?? Math.max(44, Math.ceil(measure.width) + 22);
  measure.destroy();
  return button(scene, x, y, w, opts.height ?? 24, label, onClick, {
    ...opts, size: opts.size ?? SIZE.tiny, bold: false,
  });
}

// Horizontal meter. setValue(v, true) tweens from the current width.
export function bar(scene, x, y, w, value = 0, opts = {}) {
  const h = opts.height ?? 8;
  const track = scene.add.rectangle(x, y + h / 2, w, h, COLOR.bg.n)
    .setOrigin(0, 0.5).setStrokeStyle(1, COLOR.line.n);
  const fill = scene.add.rectangle(x + 1, y + h / 2, 0, h - 2, opts.color ?? COLOR.accent.n)
    .setOrigin(0, 0.5);
  const span = w - 2;
  let tween = null;
  function setValue(v, animate = false) {
    const width = span * Phaser.Math.Clamp(v, 0, 1);
    tween?.stop();
    if (animate) {
      tween = scene.tweens.add({
        targets: fill, width, duration: MOTION.slow, ease: MOTION.ease,
      });
    } else fill.width = width;
  }
  setValue(value);
  return {
    track, fill, setValue,
    destroy() { tween?.stop(); track.destroy(); fill.destroy(); },
  };
}

// Draggable 0..1 slider. Global pointer listeners are removed on destroy.
export function slider(scene, x, y, w, value = 0, onChange, opts = {}) {
  const h = opts.height ?? 8;
  const track = scene.add.rectangle(x, y + h / 2, w, h, COLOR.bg.n)
    .setOrigin(0, 0.5).setStrokeStyle(1, COLOR.line.n);
  const fill = scene.add.rectangle(x, y + h / 2, 0, h, opts.color ?? COLOR.accent.n)
    .setOrigin(0, 0.5);
  const thumb = scene.add.rectangle(x, y + h / 2, 10, 20, COLOR.text.n)
    .setStrokeStyle(1, COLOR.line.n);
  let current = 0;
  let dragging = false;

  function setValue(v, silent = false) {
    current = Phaser.Math.Clamp(v, 0, 1);
    fill.width = w * current;
    thumb.x = x + w * current;
    if (!silent) onChange?.(current);
  }

  const inBand = (p) => p.y >= y - 14 && p.y <= y + h + 14
    && p.x >= x - 12 && p.x <= x + w + 12;
  const onDown = (p) => {
    if (!inBand(p)) return;
    dragging = true;
    setValue((p.x - x) / w);
  };
  const onMove = (p) => { if (dragging) setValue((p.x - x) / w); };
  const onUp = () => { dragging = false; };
  scene.input.on('pointerdown', onDown);
  scene.input.on('pointermove', onMove);
  scene.input.on('pointerup', onUp);
  scene.input.on('gameout', onUp);
  setValue(value, true);

  return {
    track, fill, thumb, setValue,
    get value() { return current; },
    destroy() {
      scene.input.off('pointerdown', onDown);
      scene.input.off('pointermove', onMove);
      scene.input.off('pointerup', onUp);
      scene.input.off('gameout', onUp);
      track.destroy(); fill.destroy(); thumb.destroy();
    },
  };
}

// Single reusable notification; show() restarts its fade.
export function toast(scene, opts = {}) {
  const t = text(scene, opts.x ?? 640, opts.y ?? 660, '', {
    size: SIZE.sm, color: COLOR.accent.css,
    backgroundColor: COLOR.panel.css,
    padding: { x: 14, y: 8 },
  }).setOrigin(0.5).setAlpha(0).setDepth(100);
  let tween = null;
  return {
    show(message) {
      t.setText(message).setAlpha(1);
      tween?.stop();
      tween = scene.tweens.add({
        targets: t, alpha: 0, delay: opts.delay ?? 1600, duration: 300,
      });
    },
    destroy() { tween?.stop(); t.destroy(); },
  };
}

export { COLOR, FONT, SIZE, MOTION, RADIUS, textStyle, cssToNum };
