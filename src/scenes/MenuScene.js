// Starting menu. Each save is a mode with its own profile and build slots;
// picking one loads it into the shared registry before the build studio opens.
// No mode switching from inside the game — returning to this screen is the
// only way to change saves.

import { text, panel, button, divider, COLOR, SIZE } from '../ui/primitives.js';
import {
  loadMode, saveMode, loadProfile, resetProfile, CAR_PRICES,
} from '../data/career.js';
import { BARNS } from '../data/barns.js';
import { CAR_SETUPS_KEY, clearCarSetups } from '../data/carSetups.js';
import { loadActiveMap, setActiveMapId, activeMapId } from '../data/activeMap.js';

const WORLDS = [
  { id: 'countryside', label: 'POLISH COUNTRYSIDE' },
  { id: 'europe', label: 'EUROPE' },
];

const W = 1280;

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const last = loadMode();
    this.add.rectangle(0, 0, W, 720, COLOR.bg.n, 1).setOrigin(0);
    text(this, W / 2, 108, 'OVERDRIVE', {
      size: 56, color: COLOR.accent.css, fontStyle: 'bold',
    }).setOrigin(0.5);
    text(this, W / 2, 170, 'CHOOSE A SAVE', {
      size: SIZE.sm, color: COLOR.muted.css,
    }).setOrigin(0.5);

    this.cards = {};
    this.makeCard({
      id: 'sandbox', x: 252, title: 'SANDBOX', last,
      subtitle: 'Free roam · every machine unlocked',
      stats: [
        'ROSTER  ' + Object.keys(CAR_PRICES).length + ' machines',
        'UPGRADES  all fitted free',
        'BUILDS  3 slots, shared with no one',
      ],
      primary: last === 'sandbox',
    });
    this.makeCard({
      id: 'career', x: 678, title: 'CAREER', last,
      subtitle: 'Earn cash · buy cars · clear events',
      stats: () => {
        const p = loadProfile();
        return [
          'WALLET  €' + p.credits.toLocaleString(),
          'CARS  ' + p.owned.length + ' / ' + Object.keys(CAR_PRICES).length,
          'EVENTS  ' + Object.keys(p.results).length + ' cleared',
          'BARNS  ' + Object.keys(p.barns?.finds ?? {}).length + ' / ' + BARNS.length + ' found',
        ];
      },
      primary: last === 'career', reset: true,
    });

    // World choice sits below the save cards: both saves can drive either map.
    text(this, W / 2, 582, 'WORLD', {
      size: SIZE.xs, color: COLOR.muted.css,
    }).setOrigin(0.5);
    this.worldButtons = WORLDS.map((w, i) => button(
      this, W / 2 - 190 + i * 200, 604, 180, 34, w.label,
      () => this.selectWorld(i), { size: SIZE.tiny },
    ));
    this.worldIndex = Math.max(0, WORLDS.findIndex((w) => w.id === loadActiveMap()));

    text(this, W / 2, 662, '← → SAVE  ·  1/2 WORLD  ·  ENTER LOAD  ·  R RESET CAREER', {
      size: SIZE.xs, color: COLOR.muted.css,
    }).setOrigin(0.5);

    this.selected = last === 'career' ? 1 : 0;
    this.confirmReset = false;
    this.refreshSelection();

    this.input.keyboard.on('keydown-LEFT', () => this.select(0));
    this.input.keyboard.on('keydown-RIGHT', () => this.select(1));
    this.input.keyboard.on('keydown-ENTER', () => this.loadSave(this.selected === 1 ? 'career' : 'sandbox'));
    this.input.keyboard.on('keydown-R', () => this.resetCareer());
    this.input.keyboard.on('keydown-ONE', () => this.selectWorld(0));
    this.input.keyboard.on('keydown-TWO', () => this.selectWorld(1));
    this.refreshWorld();
  }

  selectWorld(index) {
    this.worldIndex = index;
    setActiveMapId(WORLDS[index].id);
    this.refreshWorld();
  }

  refreshWorld() {
    this.worldButtons.forEach((b, i) => b.setSelected(i === this.worldIndex));
  }

  makeCard({ id, x, title, subtitle, stats, primary, reset }) {
    const y = 224, w = 350, h = 344;
    panel(this, x, y, w, h, '', { fill: COLOR.panel.n });
    const card = this.add.container(0, 0);
    const name = text(this, x + 22, y + 24, title, {
      size: SIZE.xl, color: COLOR.text.css, fontStyle: 'bold',
    });
    const desc = text(this, x + 22, y + 60, subtitle, {
      size: SIZE.xs, color: COLOR.muted.css,
    });
    card.add([name, desc]);
    divider(this, x + 22, y + 92, w - 44);
    const lines = typeof stats === 'function' ? stats() : stats;
    lines.forEach((line, i) => {
      card.add(text(this, x + 22, y + 110 + i * 28, line, {
        size: SIZE.sm, color: i === 0 ? COLOR.good.css : COLOR.text.css,
      }));
    });
    const load = button(this, x + 22, y + 218, w - 44, 40,
      'LOAD ' + title, () => this.loadSave(id), { primary, size: SIZE.sm });
    card.add(load.container);
    let resetBtn = null;
    if (reset) {
      resetBtn = button(this, x + 22, y + 274, w - 44, 32, 'RESET CAREER',
        () => this.resetCareer(), { size: SIZE.tiny });
      card.add(resetBtn.container);
    }
    this.cards[id] = { card, name, load, resetBtn, primary };
  }

  select(index) {
    if (this.selected === index) return;
    this.selected = index;
    this.refreshSelection();
  }

  refreshSelection() {
    Object.entries(this.cards).forEach(([id, c], i) => {
      c.name.setColor(i === this.selected ? COLOR.accent.css : COLOR.text.css);
      c.load.setSelected(i === this.selected);
    });
  }

  loadSave(id) {
    const mode = saveMode(id);
    const world = WORLDS[this.worldIndex]?.id ?? activeMapId();
    setActiveMapId(world);
    this.registry.set('od.map', world);
    this.registry.set('od.mode', mode);
    this.registry.set('od.profile', loadProfile());
    // Per-car setups are scoped to one car AND one save; start this session
    // fresh and re-read this mode's stored per-car data.
    this.registry.set('od.carSetups', null);
    // Career boots into the physical garage menu, not the sandbox studio.
    this.scene.start(mode === 'career' ? 'Shop' : 'Configurator',
      mode === 'career' ? { shop: 'garage' } : { fromMenu: true });
  }

  resetCareer() {
    if (!this.confirmReset) {
      this.confirmReset = true;
      this.cards.career.resetBtn.setLabel('CONFIRM RESET?');
      return;
    }
    this.registry.set('od.profile', resetProfile());
    // Resetting a career also wipes its per-car fitted setups.
    this.registry.set('od.carSetups', null);
    clearCarSetups(undefined, CAR_SETUPS_KEY + '.career');
    this.confirmReset = false;
    this.cards.career.resetBtn.setLabel('RESET CAREER');
    this.cards.career.card.list
      .filter((o) => ['WALLET', 'CARS', 'EVENTS', 'BARNS'].some((k) => o.text?.startsWith(k)))
      .forEach((o, i) => o.setText([
        'WALLET  €' + this.registry.get('od.profile').credits.toLocaleString(),
        'CARS  ' + this.registry.get('od.profile').owned.length + ' / ' + Object.keys(CAR_PRICES).length,
        'EVENTS  ' + Object.keys(this.registry.get('od.profile').results).length + ' cleared',
        'BARNS  ' + Object.keys(this.registry.get('od.profile').barns?.finds ?? {}).length
          + ' / ' + BARNS.length + ' found',
      ][i]));
  }
}
