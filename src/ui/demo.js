// Standalone showcase for the Phase 1 UI kit. Open ui-kit.html to review the
// visual direction without touching the game's scene wiring.

import {
  COLOR, FONT, SIZE, LAYOUT, textStyle,
} from './tokens.js';
import {
  text, panel, divider, button, chip, bar, slider, toast,
} from './primitives.js';

export class UiKitDemo extends Phaser.Scene {
  constructor() { super('UiKitDemo'); }

  create() {
    const g = this.add.graphics();
    g.fillStyle(COLOR.bg.n, 1);
    g.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
    g.fillStyle(COLOR.raised.n, 1);
    g.fillRect(0, 0, LAYOUT.W, LAYOUT.headerH);
    g.lineStyle(1, COLOR.accent.n, 0.55);
    g.lineBetween(0, LAYOUT.headerH - 1, LAYOUT.W, LAYOUT.headerH - 1);
    g.lineStyle(1, COLOR.line.n, 1);
    g.lineBetween(0, LAYOUT.H - LAYOUT.footerH, LAYOUT.W, LAYOUT.H - LAYOUT.footerH);

    text(this, 32, 22, 'UI KIT', { size: SIZE.display, color: COLOR.accent.css, fontStyle: 'bold' });
    text(this, 148, 36, '/  PHASE 01  ·  FOUNDATION', {
      size: SIZE.sm, color: COLOR.muted.css,
    });
    text(this, LAYOUT.W - 32, 34, 'OVERDRIVE  ·  BUILD STUDIO SYSTEM', {
      size: SIZE.xs, color: COLOR.muted.css,
    }).setOrigin(1, 0.5);

    this.notice = toast(this, { y: 668 });
    this.buildControlsPanel();
    this.buildDataPanel();
    this.buildTypePanel();

    text(this, 32, 692, 'click anything · drag the sliders', {
      size: SIZE.xs, color: COLOR.muted.css,
    });
  }

  buildControlsPanel() {
    panel(this, 32, 96, 372, 520, 'Controls');

    button(this, 56, 148, 150, 38, 'STANDARD', () => this.notice.show('Standard button.'));
    let isSelected = true;
    const selected = button(this, 224, 148, 150, 38, 'SELECTED', () => {
      isSelected = !isSelected;
      selected.setSelected(isSelected);
    });
    selected.setSelected(isSelected);

    button(this, 56, 196, 150, 38, 'PRIMARY ACTION', () => this.notice.show('Primary action.'), {
      primary: true,
    });
    const disabled = button(this, 224, 196, 150, 38, 'DISABLED', () => {});
    disabled.setEnabled(false);

    text(this, 56, 256, 'FILTER CHIPS', { size: SIZE.xs, color: COLOR.muted.css });
    const chips = ['ALL', 'ITALIA', 'POLSKA', 'JAPAN'].map((label, i) =>
      chip(this, 56 + i * 86, 276, label, () => {
        chips.forEach((c, j) => c.setSelected(i === j));
        this.notice.show('Filter · ' + label);
      }));
    chips[0].setSelected(true);

    divider(this, 56, 322, 324);
    text(this, 56, 340, 'SIGNAL', { size: SIZE.xs, color: COLOR.muted.css });

    this.readout = text(this, 356, 340, '', {
      size: SIZE.sm, color: COLOR.accent.css, font: FONT.mono,
    }).setOrigin(1, 0);
    const paint = slider(this, 56, 378, 300, 0.72, (v) => {
      this.readout.setText(String(Math.round(v * 255)).padStart(3, '0'));
      this.swatch.setFillStyle((Math.round(v * 255) << 16) | 0x40c0);
    });
    slider(this, 56, 428, 300, 0.35, () => {}, { color: COLOR.power.n });
    slider(this, 56, 478, 300, 0.55, () => {}, { color: COLOR.good.n });

    this.swatch = this.add.rectangle(80, 548, 48, 36, 0xb840c0).setStrokeStyle(1, COLOR.lineBright.n);
    text(this, 116, 542, 'LIVE PREVIEW', { size: SIZE.xs, color: COLOR.muted.css });
    text(this, 116, 558, 'one texture, repainted in place', {
      size: SIZE.tiny, color: COLOR.lineBright.css,
    });
  }

  buildDataPanel() {
    panel(this, 428, 96, 396, 520, 'Data presentation');

    this.metrics = [
      { label: 'POWER', value: 0.86, color: COLOR.power.n },
      { label: 'TORQUE', value: 0.62, color: COLOR.power.n },
      { label: 'LIGHTNESS', value: 0.78, color: COLOR.accent.n },
      { label: 'TOP SPEED', value: 0.45, color: COLOR.good.n },
    ];
    this.bars = this.metrics.map((m, i) => {
      const y = 158 + i * 54;
      text(this, 452, y - 4, m.label, { size: SIZE.xs, color: COLOR.muted.css });
      const value = text(this, 784, y - 4, String(Math.round(m.value * 100)), {
        size: SIZE.xs, color: COLOR.text.css, font: FONT.mono,
      }).setOrigin(1, 0);
      return { ...m, value, meter: bar(this, 452, y + 18, 332, m.value, { color: m.color }) };
    });

    button(this, 452, 392, 160, 36, 'RE-ROLL', () => {
      this.bars.forEach((b) => {
        b.valueRaw = Phaser.Math.FloatBetween(0.12, 1);
        b.meter.setValue(b.valueRaw, true);
        b.value.setText(String(Math.round(b.valueRaw * 100)));
      });
      this.notice.show('Bars tween from their current width.');
    });
    button(this, 624, 392, 176, 36, 'RESET', () => {
      this.bars.forEach((b, i) => {
        b.meter.setValue(this.metrics[i].value, true);
        b.value.setText(String(Math.round(this.metrics[i].value * 100)));
      });
    });

    panel(this, 452, 456, 348, 132, null, { fill: COLOR.raised.n });
    text(this, 470, 476, '126p 652', { size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold' });
    text(this, 470, 504, '72 HP   ·   105 NM   ·   650 KG', {
      size: SIZE.sm, color: COLOR.muted.css, font: FONT.mono,
    });
    divider(this, 470, 528, 312);
    text(this, 470, 542, 'tabular numbers · quiet borders · one accent', {
      size: SIZE.xs, color: COLOR.lineBright.css,
    });
  }

  buildTypePanel() {
    panel(this, 848, 96, 400, 520, 'Type & color');

    const samples = [
      ['DISPLAY 30', SIZE.display, COLOR.accent.css, 'bold'],
      ['HEADING 16', SIZE.lg, COLOR.text.css, 'bold'],
      ['Body copy 13', SIZE.md, COLOR.text.css, 'normal'],
      ['Caption 11', SIZE.sm, COLOR.muted.css, 'normal'],
      ['micro label 9', SIZE.tiny, COLOR.lineBright.css, 'normal'],
    ];
    samples.forEach(([label, size, color, style], i) => {
      text(this, 872, 146 + i * 38, label, {
        size, color, fontStyle: style,
      });
    });

    divider(this, 872, 358, 352);
    text(this, 872, 376, 'PALETTE', { size: SIZE.xs, color: COLOR.muted.css });
    const swatches = [
      ['bg', COLOR.bg], ['panel', COLOR.panel], ['line', COLOR.lineBright],
      ['text', COLOR.text], ['accent', COLOR.accent], ['power', COLOR.power], ['good', COLOR.good],
    ];
    swatches.forEach(([name, color], i) => {
      const x = 872 + (i % 4) * 88;
      const y = 404 + Math.floor(i / 4) * 78;
      this.add.rectangle(x + 28, y + 16, 52, 32, color.n).setStrokeStyle(1, COLOR.lineBright.n);
      text(this, x, y + 42, name, { size: SIZE.tiny, color: COLOR.muted.css });
    });
  }
}
