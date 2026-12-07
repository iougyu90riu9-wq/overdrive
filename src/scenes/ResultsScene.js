// Event results overlay. Launched on top of a paused Drive scene, like the
// pause menu, so the finished run stays behind it until the player chooses
// what to do next.

import { text, panel, divider, button, COLOR, SIZE } from '../ui/primitives.js';

const MEDAL_COLOR = {
  gold: '#ffb020', silver: '#c9d4e2', bronze: '#c88b5a', finish: COLOR.muted.css,
};

export class ResultsScene extends Phaser.Scene {
  constructor() { super('Results'); }

  init(data) { this.result = data ?? {}; }

  create() {
    const r = this.result;
    this.add.rectangle(0, 0, 1280, 720, COLOR.bg.n, 0.88).setOrigin(0);
    panel(this, 380, 148, 520, 424, '');
    text(this, 640, 184, (r.eventName ?? 'EVENT').toUpperCase(), {
      size: SIZE.sm, color: COLOR.muted.css,
    }).setOrigin(0.5);
    const delivery = r.type === 'delivery';
    const sprint = r.type === 'sprint';
    const job = r.type === 'job';
    const parts = r.type === 'parts';
    const recovery = r.type === 'recovery';
    const taxi = job && r.jobType === 'taxi';
    const headline = taxi ? 'SHIFT COMPLETE'
      : parts ? (r.lost ? 'PARTS LOST'
        : (r.total > 0 && r.delivered >= r.total ? 'ALL PARTS IN' : 'PARTS DELIVERED'))
      : recovery ? 'RECOVERED'
      : job ? (r.lost ? 'CARGO LOST' : 'HAUL COMPLETE')
      : delivery && r.lost ? 'CARGO LOST' : (r.medal ?? 'finish').toUpperCase();
    text(this, 640, 236, headline, {
      size: (job || delivery) && r.lost ? 38 : 46,
      color: (job || delivery) && r.lost ? COLOR.bad.css
        : parts ? (r.lost ? COLOR.bad.css : COLOR.good.css)
        : recovery ? COLOR.good.css
        : job ? COLOR.good.css : MEDAL_COLOR[r.medal] ?? COLOR.text.css,
      fontStyle: 'bold',
    }).setOrigin(0.5);
    divider(this, 420, 282, 440);

    const line = (y, label, value, color) => {
      text(this, 420, y, label, { size: SIZE.xs, color: COLOR.muted.css });
      text(this, 860, y, value, {
        size: SIZE.sm, color: color ?? COLOR.text.css, font: 'Consolas, monospace',
      }).setOrigin(1, 0);
    };
    if (taxi) {
      const fares = r.fares ?? [];
      const service = fares.length
        ? Math.round(fares.reduce((sum, f) => sum + (f.comfort ?? 0), 0) / fares.length * 100) : 0;
      const metres = Math.round(fares.reduce((sum, f) => sum + (f.distance ?? 0), 0));
      line(306, 'FARES', fares.length + ' · SERVICE ' + service + '%',
        service >= 60 ? COLOR.good.css : COLOR.muted.css);
      line(334, 'DISTANCE', metres + ' m');
      line(362, 'FEES / TIPS', '€' + (r.fee ?? 0) + ' / €' + (r.tip ?? 0));
    } else if (parts) {
      line(306, 'PROJECT', r.carName ?? 'BARN FIND');
      line(334, 'PARTS', r.lost ? 'LOST · NO PROGRESS' : (r.delivered ?? 0) + ' / ' + (r.total ?? 0),
        r.lost ? COLOR.bad.css : COLOR.good.css);
      line(362, 'CRATE', r.crate ?? '—');
    } else if (recovery) {
      line(306, 'CAR', r.carName ?? 'BARN FIND');
      line(334, 'BARN', r.barnName ?? 'BARN');
      line(362, 'PROJECT', 'RESTORATION OPENED', COLOR.good.css);
    } else if (job) {
      line(306, 'CARGO', Math.round((r.condition ?? 0) * 100) + '%',
        r.lost ? COLOR.bad.css : COLOR.good.css);
      line(334, 'DISTANCE', Math.round(r.distance ?? 0) + ' m · ' + (r.time ?? 0).toFixed(1) + ' s');
      line(362, 'DROP', (r.destination ?? '—') + ' · ' + (r.crate ?? ''));
    } else if (delivery) {
      line(306, 'CARGO', Math.round((r.condition ?? 0) * 100) + '%',
        r.lost ? COLOR.bad.css : COLOR.good.css);
      line(334, 'TIME', (r.time ?? 0).toFixed(1) + ' s / PAR ' + (r.parTime ?? 0) + ' s');
      line(362, 'CRATES', r.crate ?? '—');
    } else if (sprint) {
      line(306, 'TIME', (r.time ?? 0).toFixed(2) + ' s');
      line(334, 'TARGET GOLD', r.target == null ? '--' : r.target.toFixed(2) + ' s');
      line(362, 'DISTANCE', '1070 m · 05L → 23R');
    } else {
      line(306, 'BEST LAP', r.bestLap == null ? '--' : r.bestLap.toFixed(2) + ' s');
      line(334, 'TARGET GOLD', r.gold == null ? '--' : r.gold.toFixed(2) + ' s');
    }
    line(390, 'PAYOUT', parts ? 'NO FEE · RESTORATION WORK'
      : recovery ? 'NO FEE · RECOVERY'
        : r.career ? '€' + (r.payout ?? 0).toLocaleString() : 'PRACTICE · NO PAYOUT',
    parts || recovery ? COLOR.muted.css : r.career ? COLOR.good.css : COLOR.muted.css);
    if (r.firstClear) line(418, 'FIRST CLEAR BONUS', 'INCLUDED', COLOR.accent.css);
    line(446, 'WALLET', r.career ? '€' + (r.credits ?? 0).toLocaleString() : 'SANDBOX', COLOR.accent.css);

    if (job || parts) {
      button(this, 420, 470, 440, 40, 'CONTINUE DRIVING', () => this.continueDriving(),
        { primary: true, size: SIZE.md });
      button(this, 420, 518, 212, 34, parts ? 'RETRY RUN' : 'RETRY JOB', () => this.retry(), { size: SIZE.sm });
      button(this, 648, 518, 212, 34, 'MAIN MENU', () => this.menu(), { size: SIZE.sm });
      text(this, 640, 566, 'ESC TO KEEP DRIVING', {
        size: SIZE.xs, color: COLOR.muted.css,
      }).setOrigin(0.5);
    } else if (recovery) {
      button(this, 420, 470, 440, 40, 'BACK TO GARAGE', () => this.garage(),
        { primary: true, size: SIZE.md });
      button(this, 420, 518, 440, 34, 'MAIN MENU', () => this.menu(), { size: SIZE.sm });
      text(this, 640, 566, 'ESC BACK TO GARAGE', {
        size: SIZE.xs, color: COLOR.muted.css,
      }).setOrigin(0.5);
    } else {
      button(this, 420, 470, 440, 40, 'RETRY', () => this.retry(), { primary: true, size: SIZE.md });
      button(this, 420, 518, 212, 34, 'BACK TO GARAGE', () => this.garage(), { size: SIZE.sm });
      button(this, 648, 518, 212, 34, 'MAIN MENU', () => this.menu(), { size: SIZE.sm });
      text(this, 640, 566, 'ESC BACK TO GARAGE', {
        size: SIZE.xs, color: COLOR.muted.css,
      }).setOrigin(0.5);
    }

    this.input.keyboard.on('keydown-ESC', (e) => {
      if (e?.repeat) return;
      if (job || parts) this.continueDriving(); else this.garage();
    });
  }

  host() { return this.scene.get('Drive'); }

  // Finish in place: the job has already been paid, so just strip its state
  // and hand the same car back to the player where the drop happened.
  continueDriving() {
    this.host()?.onPauseResume?.();
    this.host()?.continueFreeRoam?.();
    this.scene.resume('Drive');
    this.scene.stop();
  }

  retry() {
    this.host()?.onPauseResume?.();
    this.scene.resume('Drive');
    this.host()?.restartEvent?.();
    this.scene.stop();
  }

  garage() {
    this.host()?.onPauseResume?.();
    this.scene.stop('Drive');
    if (this.registry.get('od.mode') === 'career') {
      this.scene.start('Shop', { shop: this.result?.type === 'job' ? 'jobs' : 'garage' });
    } else this.scene.start('Configurator', { place: 'garage' });
  }

  menu() {
    this.host()?.onPauseResume?.();
    this.scene.stop('Drive');
    this.scene.start('Menu');
  }
}
