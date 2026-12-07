// Full-screen world atlas, opened with M (or by clicking the HUD minimap).
// Drive is paused and its audio muted while the map is up, so the world never
// moves under the survey. Geometry and clipping are shared with the minimap.

import { COLOR, FONT, SIZE } from '../ui/tokens.js';
import { clipSegment, fitView, formatDistance } from '../ui/minimap.js';
import { WORLD, ROAD_SEGMENTS, ROUNDABOUTS, LAKE, VILLAGE, PLACES } from '../world.js';
import { buildTrack } from '../data/track.js';
import { ZONE as AIRFIELD_ZONE, RUNWAY, APRON, TAXIWAY } from '../data/airfield.js';
import {
  ZONE as PORT_ZONE, WATER as PORT_WATER, SHIP, CRANES,
} from '../data/port.js';

const W = 1280, H = 720;
const MAP = { x: 28, y: 80, w: 600, h: 596 };
const SIDE = { x: 648, y: 80, w: 604, h: 596 };
const css = (n) => '#' + n.toString(16).padStart(6, '0');

export class MapScene extends Phaser.Scene {
  constructor() { super('Map'); }

  init(data) {
    const d = data ?? {};
    this.source = d.source ?? 'Drive';
    this.player = d.player ?? { x: 0, y: 0, heading: 0, onFoot: false };
    this.objective = d.objective ?? null;
    this.search = d.search ?? null;
    this.traffic = Array.isArray(d.traffic) ? d.traffic : [];
    this.car = d.car ?? '';
    this.zone = d.zone ?? '';
  }

  create() {
    this.add.rectangle(0, 0, W, H, COLOR.bg.n, 0.97).setOrigin(0);
    this.add.rectangle(0, 0, W, 64, COLOR.panel.n, 1).setOrigin(0);
    this.add.rectangle(0, 64, W, 1, COLOR.line.n, 1).setOrigin(0);
    const area = { x: MAP.x + 16, y: MAP.y + 16, w: MAP.w - 32, h: MAP.h - 32 };
    this.frame = fitView(WORLD, area, 40);
    this.mapG = this.add.graphics().setDepth(1);
    this.drawFrames();
    this.drawStatic(area);
    this.drawSide();
    this.drawLive();
    this.bindInput();
  }

  host() { return this.scene.get(this.source); }
  px(x) { return this.frame.ox + x * this.frame.s; }
  py(y) { return this.frame.oy + y * this.frame.s; }

  label(x, y, str, opts = {}) {
    const style = {
      fontFamily: FONT.sans,
      fontSize: (opts.size ?? SIZE.sm) + 'px',
      color: opts.color ?? COLOR.text.css,
    };
    if (opts.bold) style.fontStyle = 'bold';
    if (opts.stroke) {
      style.stroke = opts.stroke;
      style.strokeThickness = opts.strokeWidth ?? 3;
    }
    return this.add.text(x, y, str, style)
      .setOrigin(opts.ox ?? 0, opts.oy ?? 0)
      .setDepth(opts.depth ?? 3);
  }

  drawFrames() {
    const g = this.add.graphics();
    g.fillStyle(COLOR.panel.n, 1);
    g.fillRoundedRect(MAP.x, MAP.y, MAP.w, MAP.h, 8);
    g.fillRoundedRect(SIDE.x, SIDE.y, SIDE.w, SIDE.h, 8);
    g.lineStyle(1, COLOR.line.n, 1);
    g.strokeRoundedRect(MAP.x, MAP.y, MAP.w, MAP.h, 8);
    g.strokeRoundedRect(SIDE.x, SIDE.y, SIDE.w, SIDE.h, 8);

    this.label(28, 13, 'OVERDRIVE  /  WORLD MAP', {
      size: 18, color: COLOR.accent.css, bold: true,
    });
    this.label(28, 41, `${this.car}  ·  ${this.zone}  ·  2.9 × 2.25 km survey`, {
      size: SIZE.xs, color: COLOR.muted.css,
    });
    const btn = this.add.rectangle(W - 78, 32, 104, 30, COLOR.raised.n, 1)
      .setStrokeStyle(1, COLOR.lineBright.n)
      .setInteractive({ useHandCursor: true });
    this.label(W - 78, 32, 'CLOSE  M', {
      size: SIZE.xs, color: COLOR.text.css, ox: 0.5, oy: 0.5, depth: 4,
    });
    btn.on('pointerdown', () => this.close());
  }

  drawStatic(area) {
    const g = this.mapG, s = this.frame.s, v = this.frame.view;
    g.fillStyle(0x121a16, 1);
    g.fillRect(area.x, area.y, area.w, area.h);
    const line = (x1, y1, x2, y2) => {
      const c = clipSegment(x1, y1, x2, y2, v);
      if (c) g.lineBetween(this.px(c[0]), this.py(c[1]), this.px(c[2]), this.py(c[3]));
    };
    const rect = (b, color, alpha) => {
      g.fillStyle(color, alpha);
      g.fillRect(this.px(b.minX), this.py(b.minY),
        (b.maxX - b.minX) * s, (b.maxY - b.minY) * s);
    };

    // Land-use tints: real world districts, not invent-new-content filler.
    rect(AIRFIELD_ZONE, 0x232c34, 0.55);
    rect(PORT_ZONE, 0x1d2d36, 0.6);
    rect(VILLAGE, 0x6d5c45, 0.45);
    g.fillStyle(0x173443, 0.95);
    g.fillRect(this.px(PORT_WATER.minX), this.py(PORT_WATER.minY),
      (PORT_WATER.maxX - PORT_WATER.minX) * s, (PORT_WATER.maxY - PORT_WATER.minY) * s);
    g.fillStyle(0x1d3c4c, 0.95);
    g.fillEllipse(this.px(LAKE.cx), this.py(LAKE.cy), LAKE.rx * 2 * s, LAKE.ry * 2 * s);

    // Metre grid; labels every kilometre so the scale reads at a glance.
    g.lineStyle(1, 0x35404a, 0.45);
    for (let x = Math.ceil(v.minX / 500) * 500; x <= v.maxX; x += 500) {
      g.lineBetween(this.px(x), area.y, this.px(x), area.y + area.h);
      if (x % 1000 === 0) this.label(this.px(x) + 3, area.y + 3, String(x), {
        size: SIZE.tiny, color: '#566878',
      });
    }
    for (let y = Math.ceil(v.minY / 500) * 500; y <= v.maxY; y += 500) {
      g.lineBetween(area.x, this.py(y), area.x + area.w, this.py(y));
      if (y % 1000 === 0) this.label(area.x + 3, this.py(y) + 2, String(y), {
        size: SIZE.tiny, color: '#566878',
      });
    }

    // The road hierarchy matches the HUD minimap; the runway is widest.
    const styles = {
      grid: [3, 0xa89a78], road: [3, 0xa89a78], shortcut: [3, 0xa89a78],
      ramp: [2.5, 0xbaa980], highway: [6, 0xc8c8c0], dirt: [3.5, 0xb08a55],
      runway: [11, 0xd8dcd4], apron: [8, 0xaab2aa], quay: [3, 0xa89a78],
    };
    for (const [kind, [width, color]] of Object.entries(styles)) {
      g.lineStyle(width, color, 0.9);
      for (const seg of ROAD_SEGMENTS) {
        if (seg.kind === kind) line(seg.x1, seg.y1, seg.x2, seg.y2);
      }
    }
    for (const rb of ROUNDABOUTS) {
      g.lineStyle(2, 0x8b826b, 0.9);
      g.strokeCircle(this.px(rb.cx), this.py(rb.cy), rb.r * s);
    }

    // A barn rumor is a search circle, not a pin: the barn itself stays
    // unmarked until the player walks the circle and finds its door.
    if (this.search) {
      const sx = this.px(this.search.x), sy = this.py(this.search.y), sr = this.search.radius * s;
      g.fillStyle(0xffb020, 0.07);
      g.fillCircle(sx, sy, sr);
      g.lineStyle(1.5, 0xffb020, 0.65);
      g.strokeCircle(sx, sy, sr);
      g.lineStyle(1, 0xffb020, 0.25);
      g.strokeCircle(sx, sy, sr * 0.5);
      this.label(sx, sy, 'BARN SEARCH · ' + Math.round(this.search.radius) + ' M', {
        size: SIZE.tiny, color: '#ffb020', ox: 0.5, oy: 0.5, stroke: '#0b0f13',
      });
    }

    // Test ring and its start/finish stripe.
    const track = buildTrack();
    g.lineStyle(3, 0xd8b26a, 0.95);
    for (let i = 0; i < track.pts.length; i++) {
      const a = track.pts[i], b = track.pts[(i + 1) % track.pts.length];
      line(a[0], a[1], b[0], b[1]);
    }
    const st = track.start, half = track.width / 2;
    g.lineStyle(3, 0xf2f0e6, 1);
    line(st.x - Math.sin(st.heading) * half, st.y + Math.cos(st.heading) * half,
      st.x + Math.sin(st.heading) * half, st.y - Math.cos(st.heading) * half);

    // Named features and business pins.
    this.label(this.px(LAKE.cx), this.py(LAKE.cy), 'CHOMIAZ LAKE', {
      size: SIZE.xs, color: '#79a8bc', ox: 0.5, oy: 0.5,
    });
    this.label(this.px(VILLAGE.minX + 12), this.py(VILLAGE.minY + 6), 'STARA WIES', {
      size: SIZE.xs, color: '#d8b26a',
    });
    this.label(this.px(track.start.x + 8), this.py(track.start.y - 14), 'TEST RING', {
      size: SIZE.tiny, color: '#d8b26a',
    });
    this.label(this.px(RUNWAY.a[0]) - 6, this.py(RUNWAY.a[1]) - 16, '05L', {
      size: SIZE.tiny, color: '#cdd5db',
    });
    this.label(this.px(RUNWAY.b[0]) + 4, this.py(RUNWAY.b[1]) + 2, '23R', {
      size: SIZE.tiny, color: '#cdd5db',
    });
    this.label(this.px(APRON.pts[0][0]) - 74, this.py(APRON.pts[0][1]) - 6, 'MUCHOWIEC', {
      size: SIZE.tiny, color: '#9db3c0',
    });
    this.label(this.px(TAXIWAY.pts[0][0]) + 8, this.py(TAXIWAY.pts[0][1]) - 16, 'AIRFIELD', {
      size: SIZE.tiny, color: '#9db3c0',
    });
    g.lineStyle(4, 0xb36945, 0.95);
    g.lineBetween(this.px(SHIP.x), this.py(SHIP.y - SHIP.length / 2),
      this.px(SHIP.x), this.py(SHIP.y + SHIP.length / 2));
    g.fillStyle(0xd0b45e, 0.95);
    for (const crane of CRANES) g.fillCircle(this.px(crane.x), this.py(crane.y), 3.5);
    this.label(this.px(SHIP.x) - 4, this.py(SHIP.y) + 4, 'BULKER', {
      size: SIZE.tiny, color: '#e0b9a0',
    });

    for (const p of PLACES) {
      const x = this.px(p.door.x), y = this.py(p.door.y);
      g.fillStyle(0x0b0e13, 1);
      g.fillCircle(x, y, 9);
      g.lineStyle(2, 0xffffff, 1);
      g.strokeCircle(x, y, 6.5);
      g.fillStyle(p.marker, 1);
      g.fillCircle(x, y, 4.5);
      this.label(x + 12, y - 7, p.name, {
        size: SIZE.xs, color: '#f2f5f7', stroke: '#0b0f13',
      });
    }

    // Scale bar and north arrow.
    const bx = area.x + 14, by = area.y + area.h - 20, len = 500 * s;
    g.lineStyle(2, '#aab6c2', 1);
    g.lineBetween(bx, by, bx + len, by);
    g.lineBetween(bx, by - 4, bx, by + 4);
    g.lineBetween(bx + len, by - 4, bx + len, by + 4);
    this.label(bx, by - 16, '500 m', { size: SIZE.tiny, color: '#aab6c2' });
    const nx = area.x + area.w - 22, ny = area.y + 22;
    g.fillStyle('#aab6c2', 1);
    g.fillTriangle(nx, ny - 12, nx - 5, ny + 6, nx + 5, ny + 6);
    this.label(nx, ny + 9, 'N', { size: SIZE.xs, color: '#aab6c2', ox: 0.5 });
  }

  drawSide() {
    let y = SIDE.y + 20;
    const head = (str) => {
      this.label(SIDE.x + 20, y, str, {
        size: SIZE.xs, color: COLOR.muted.css, bold: true,
      });
      y += 20;
    };
    head('POINTS OF INTEREST');
    for (const p of PLACES) {
      const x = SIDE.x + 20;
      this.add.circle(x + 5, y + 7, 5, p.marker).setDepth(3);
      this.label(x + 18, y, p.name, { size: SIZE.sm, color: COLOR.text.css });
      const d = formatDistance(Math.hypot(p.door.x - this.player.x, p.door.y - this.player.y));
      this.label(SIDE.x + SIDE.w - 20, y, d, {
        size: SIZE.sm, color: css(p.marker), ox: 1,
      });
      this.label(x + 18, y + 16, p.note, { size: SIZE.tiny, color: COLOR.muted.css });
      y += 46;
    }
    y += 8;
    if (this.objective) {
      head('ACTIVE OBJECTIVE');
      const o = this.objective;
      this.add.circle(SIDE.x + 25, y + 6, 5, o.color).setDepth(3);
      this.label(SIDE.x + 38, y, o.label, { size: SIZE.sm, color: css(o.color) });
      this.label(SIDE.x + SIDE.w - 20, y,
        formatDistance(Math.hypot(o.x - this.player.x, o.y - this.player.y)), {
          size: SIZE.sm, color: css(o.color), ox: 1,
        });
      y += 34;
    }
    head('YOUR POSITION');
    this.label(SIDE.x + 20, y, `X ${Math.round(this.player.x)}   Y ${Math.round(this.player.y)}`, {
      size: SIZE.sm, color: COLOR.text.css,
    });
    y += 34;

    const g = this.add.graphics();
    g.lineStyle(1, COLOR.line.n, 1);
    g.lineBetween(SIDE.x + 20, y, SIDE.x + SIDE.w - 20, y);
    y += 16;
    head('MAP KEY');
    const key = [
      [6, 0xc8c8c0, 'HIGHWAY'],
      [3, 0xa89a78, 'GRID ROAD'],
      [3.5, 0xb08a55, 'DIRT TRACK'],
      [11, 0xd8dcd4, 'RUNWAY'],
      [3, 0xd8b26a, 'TEST RING'],
    ];
    for (const [width, color, name] of key) {
      g.lineStyle(width, color, 1);
      g.lineBetween(SIDE.x + 24, y + 7, SIDE.x + 62, y + 7);
      this.label(SIDE.x + 74, y, name, { size: SIZE.tiny, color: COLOR.muted.css });
      y += 20;
    }
    y += 8;
    head('CONTROLS');
    this.label(SIDE.x + 20, y, 'M / ESC / CLOSE  ·  return to the drive', {
      size: SIZE.tiny, color: COLOR.muted.css,
    });
  }

  drawLive() {
    const g = this.add.graphics().setDepth(2);
    if (this.objective) {
      const x = this.px(this.objective.x), y = this.py(this.objective.y);
      g.lineStyle(1.5, this.objective.color, 0.4);
      g.lineBetween(this.px(this.player.x), this.py(this.player.y), x, y);
      g.fillStyle(0x0b0e13, 0.9);
      g.fillCircle(x, y, 11);
      g.lineStyle(2, this.objective.color, 1);
      g.strokeCircle(x, y, 9);
      g.fillStyle(this.objective.color, 1);
      g.fillCircle(x, y, 4);
      const pulse = this.add.graphics().setDepth(2);
      pulse.lineStyle(2, this.objective.color, 0.8);
      pulse.strokeCircle(x, y, 14);
      this.tweens.add({ targets: pulse, alpha: 0, duration: 900, yoyo: true, repeat: -1 });
    }
    g.fillStyle(0xd8d0bb, 0.85);
    for (const c of this.traffic) g.fillCircle(this.px(c.x), this.py(c.y), 2.5);

    const x = this.px(this.player.x), y = this.py(this.player.y);
    const a = this.player.heading, cos = Math.cos(a), sin = Math.sin(a);
    const color = this.player.onFoot ? 0xf1c40f : 0xc0392b;
    g.fillStyle(0x0b0e13, 0.9);
    g.fillCircle(x, y, 10);
    g.fillStyle(color, 1);
    g.fillTriangle(
      x + cos * 9, y + sin * 9,
      x - cos * 6 - sin * 6, y - sin * 6 + cos * 6,
      x - cos * 6 + sin * 6, y - sin * 6 - cos * 6,
    );
  }

  bindInput() {
    const close = (e) => { if (!e?.repeat) this.close(); };
    this.input.keyboard.on('keydown-M', close);
    this.input.keyboard.on('keydown-ESC', close);
  }

  close() {
    const host = this.host();
    host?.onPauseResume?.();
    this.scene.resume(this.source);
    this.scene.stop();
  }
}
