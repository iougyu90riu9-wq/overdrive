// Pause overlay. Launched on top of a paused Drive scene so its controls live
// in the fixed 1280x720 design space instead of the driving camera's zoom, and
// so the driving scene's update loop, tweens and timers stop with it.

import { text, panel, button, divider, slider, COLOR, SIZE } from '../ui/primitives.js';
import { pauseActions } from '../ui/pauseActions.js';

const W = 1280, H = 720;

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }

  init(data) {
    const d = data ?? {};
    this.source = d.source ?? 'Drive';
    this.state = {
      traffic: !!d.traffic,
      weather: d.weather ?? 'clear',
      fps: !!d.fps,
      career: !!d.career,
      inEvent: !!d.inEvent,
      volume: Number.isFinite(d.volume) ? Phaser.Math.Clamp(d.volume, 0, 1) : 1,
      car: d.car ?? '',
      mode: (d.mode ?? 'sandbox').toUpperCase(),
    };
  }

  create() {
    this.add.rectangle(0, 0, W, H, COLOR.bg.n, 0.86).setOrigin(0);
    panel(this, 380, 72, 520, 578, '');
    text(this, 640, 110, 'PAUSED', {
      size: SIZE.xl, color: COLOR.text.css, fontStyle: 'bold',
    }).setOrigin(0.5);
    text(this, 640, 145, `${this.state.car}  ·  ${this.state.mode}`, {
      size: SIZE.xs, color: COLOR.muted.css,
    }).setOrigin(0.5);
    divider(this, 404, 169, 472);

    this.rows = new Map();
    let y = 187;
    for (const action of pauseActions(this.state)) {
      const b = button(this, 404, y, 472, 36, action.label, () => this.act(action.id), {
        primary: !!action.primary, size: SIZE.sm,
      });
      b.setEnabled(action.enabled !== false);
      this.rows.set(action.id, { button: b, action });
      y += 43;
    }
    // Eight rows end at ~524; the settings block sits below a divider.
    divider(this, 404, 538, 472);
    text(this, 404, 552, 'MASTER VOLUME', { size: SIZE.xs, color: COLOR.muted.css });
    this.pct = text(this, 680, 568, Math.round(this.state.volume * 100) + '%', {
      size: SIZE.xs, color: COLOR.accent.css,
    }).setOrigin(0, -0.15);
    slider(this, 404, 574, 260, this.state.volume, (v) => {
      this.state.volume = v;
      this.pct.setText(Math.round(v * 100) + '%');
      this.host()?.setMasterVolume?.(v);
    });
    text(this, 640, 618, 'ESC RESUME  ·  click an action', {
      size: SIZE.xs, color: COLOR.muted.css,
    }).setOrigin(0.5);

    this.input.keyboard.on('keydown-ESC', (e) => {
      if (e?.repeat) return;
      this.resume();
    });
  }

  // The paused Drive scene is still around; all actions go through it so its
  // own state (traffic, HUD, timers, audio) stays the single source of truth.
  host() { return this.scene.get(this.source); }

  act(id) {
    const host = this.host();
    if (id === 'resume') return this.resume();
    if (id === 'restart') {
      return this.resume(() => {
        if (this.state.inEvent) host?.restartEvent?.();
        else host?.restartRun?.();
      });
    }
    if (id === 'garage') return this.toGarage();
    if (id === 'place') return this.toPlace();
    if (id === 'menu') return this.toMenu();
    if (id === 'traffic') {
      host?.setTraffic?.(!host.traffic?.enabled);
      this.refresh();
    } else if (id === 'weather') {
      host?.cycleWeather?.();
      this.refresh();
    } else if (id === 'fps') {
      if (host?.fpsText) host.fpsText.setVisible(!host.fpsText.visible);
      this.refresh();
    }
    // 'mode' and 'reset' stay disabled until career mode exists.
  }

  refresh() {
    const host = this.host();
    this.state.traffic = !!host?.traffic?.enabled;
    this.state.weather = host?.weather?.mode ?? 'clear';
    this.state.fps = !!host?.fpsText?.visible;
    for (const a of pauseActions(this.state)) {
      this.rows.get(a.id)?.button.setLabel(a.label);
    }
  }

  // Adjust the host's wall-clock lap timer and unmute before handing control
  // back, so a long pause doesn't poison the next lap time.
  resume(after) {
    const host = this.host();
    after?.();
    host?.onPauseResume?.();
    this.scene.resume(this.source);
    this.scene.stop();
  }

  // Save selection belongs to the starting menu, so quitting to it is the
  // only way to change profiles mid-session.
  toMenu() {
    this.host()?.onPauseResume?.();
    this.scene.stop(this.source);
    this.scene.start('Menu');
  }

  toPlace() {
    this.host()?.onPauseResume?.();
    this.scene.stop(this.source);
    this.scene.start('Shop', { shop: 'garage' });
  }

  toGarage() {
    this.host()?.onPauseResume?.();
    this.scene.stop(this.source);
    this.scene.start('Configurator');
  }
}
