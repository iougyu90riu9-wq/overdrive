// One hub for browsing, painting and building the roster.
//
// The rail is the country -> brand -> model -> variant drill-down from the old
// garage; the stage and tab strip come from the configurator redesign. All
// tabs are live: RGB paint, engine swaps, bolt-on parts and saved builds.
// The registry/scene-data contract with DriveScene is unchanged.

import {
  MODELS, ROSTER, COUNTRIES, PAINT_COLORS, PAINT_TRIMS, TRIM_IDS, DIMENSIONS,
  variantsFor, selectionTree, findModelPath, paletteFor,
} from '../data/cars.js';
import { swapFamilyForModel } from '../data/swaps.js';
import {
  MODS, modCode, parseMods, sanitizeMods, modsSlotsFor, buildVariant,
} from '../data/mods.js';
import {
  TUNING_SLOTS, TUNING_PARTS, defaultTuning, tuningCode, parseTuning, activeParts,
  tuningSlotsFor, sanitizeTuning,
} from '../data/tuning.js';
import {
  SLOT_COUNT, loadSlots, saveBuildSlot, deleteBuildSlot, buildFromState,
} from '../data/buildSlots.js';
import {
  CAR_SETUPS_KEY, carKeyFor, loadCarSetups, persistCarSetups, setupForCar,
} from '../data/carSetups.js';
import { placeById } from '../data/places.js';
import {
  CAR_PRICES, EVENTS, CLASSES, isUnlocked, eligibleForEvent, eligibleForJob,
  shopAllows, buyCar, buyUpgrade, hasUpgrade, owns,
  saveProfile as saveCareerProfile,
  barnProject, restoreBarnCar, isBarnFind, isUnrestoredBarnFind, activeBarn,
  pendingRecovery,
} from '../data/career.js';
import { PATINA_COLOR_ID, PATINA_HEX, PATINA_NAME } from '../data/barns.js';
import { JOB_LOCATIONS, jobById, jobLocationById, shiftPayout } from '../data/jobs.js';
import { crateById } from '../data/cargo.js';
import { routeById } from '../data/routes.js';
import { EngineSound } from '../audio/EngineSound.js';
import { livePaintKey, paintPartKey, humieKey } from '../paint.js';
import { HUMIE_PARTS, HUMIE_PRESETS, resolveHumieColor } from '../data/humie.js';
import { COLOR, FONT, SIZE, LAYOUT } from '../ui/tokens.js';
import {
  text, panel, divider, button, chip, bar, slider, toast,
} from '../ui/primitives.js';

const HEX = (n) => n.toString(16).toUpperCase().padStart(6, '0');
const channel = (hex, i) => (hex >> (16 - i * 8)) & 0xff;
const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

const RAIL_X = 32, RAIL_Y = 112, RAIL_W = 252, RAIL_H = 524;
const STAGE_X = 300, STAGE_W = 620;
const STAGE_CX = 610, STAGE_CY = 330;
const HERO_MULT = 1.1;
const DETAILS_X = 936, DETAILS_Y = 112, DETAILS_W = 312, DETAILS_H = 524;
// The strip spans the whole shell above the rail and details panel, so tabs
// stay generous instead of being squeezed into the stage column.
const TABS_X = RAIL_X, TABS_W = LAYOUT.W - RAIL_X * 2;
const TABS_Y = 68, TAB_W = 140, TAB_H = 28, TAB_PITCH = 148;
const DOCK_X = 350, DOCK_Y = 588, DOCK_W = 520, DOCK_H = 48;
const FOOTER_Y = 656;
const ROW_H = 32, ROW_PITCH = 36;
const SLIDER_X = DETAILS_X + 28, SLIDER_W = DETAILS_W - 56;
const SLIDER_Y = [DETAILS_Y + 148, DETAILS_Y + 196, DETAILS_Y + 244];
const CHANNEL_LABELS = ['R', 'G', 'B'];
const CHANNEL_COLORS = [COLOR.bad, COLOR.good, COLOR.accent];
const NUMBER_KEYS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'];

const ALL_TABS = [
  { id: 'overview', label: 'OVERVIEW' },
  { id: 'paint', label: 'PAINT' },
  { id: 'engine', label: 'ENGINE' },
  { id: 'tuning', label: 'TUNING' },
  { id: 'tires', label: 'TIRE' },
  { id: 'performance', label: 'PERF' },
  { id: 'build', label: 'BUILD' },
  { id: 'walker', label: 'WALKER' },
  { id: 'dealer', label: 'DEALER' },
  { id: 'events', label: 'EVENTS' },
  { id: 'projects', label: 'PROJECTS' },
  { id: 'jobs', label: 'WORK' },
];

const SPEC_ROWS = (v, d) => [
  ['engine', v.engine ?? '—'],
  ['power', v.hp + ' hp (' + v.kw + ' kW) @ ' + v.hpRpm],
  ['torque', '~' + v.torque + ' Nm' + (v.torqueRpm ? ' @ ' + v.torqueRpm : ' (flat)')],
  ['mass', '~' + v.mass + ' kg'],
  ['v-max', '~' + v.topSpeed + ' km/h'],
  ['gears', d.gearbox],
  ['layout', d.layout],
  ['size', d.size],
];

const SPEC_BARS = [
  { label: 'POWER', max: (v) => v.specBarMax?.power ?? 30, value: (v) => v.hp, color: COLOR.power.n },
  { label: 'TORQUE', max: (v) => v.specBarMax?.torque ?? 55, value: (v) => v.torque, color: COLOR.power.n },
  { label: 'LIGHTNESS', max: (v) => v.specBarMax?.lightness ?? 140, value: (v) => 700 - v.mass, color: COLOR.accent.n },
  { label: 'TOP SPEED', max: (v) => v.specBarMax?.vmax ?? 125, value: (v) => v.topSpeed, color: COLOR.good.n },
];

export class ConfiguratorScene extends Phaser.Scene {
  constructor(key = 'Configurator') { super(key); }

  init(data) {
    // Entered from a shop door in the world: open the matching panel and keep
    // the spot outside so LEAVE SHOP can put the player back exactly where they
    // were. A normal menu launch has neither field.
    this.entryPlace = data?.place ?? null;
    this.returnPose = data?.returnPose ?? null;
    const saved = Number(this.registry.get('od.variant'));
    this.variantIndex = Number.isInteger(saved) && MODELS[saved] && !MODELS[saved].locked
      ? saved : 1;
    const model = MODELS[this.variantIndex];
    // Per-car setups: everything fitted lives on this specific car. A session
    // copy in the registry wins; localStorage (per save mode) persists it.
    const sessionSetups = this.registry.get('od.carSetups');
    const storedSetups = loadCarSetups(this.safeStorage(), this.setupsKey());
    this.carSetups = { ...storedSetups, ...(sessionSetups ?? {}) };
    this.restoreCarSetup(model);
    this.slots = loadSlots();

    this.tree = selectionTree();
    const path = findModelPath(this.variantIndex, this.tree);
    this.path = path
      ? { country: path.country, brand: path.brand, model: path.model }
      : { country: null, brand: null, model: null };
    this.level = path ? 'variant' : 'country';
    this.cursor = Math.max(0, this.visibleEntries.indexOf(MODELS[this.variantIndex]));

    this.filter = 'all'; // retained for the flat [ ] car cycle
    this.entries = this.buildEntries();
    this.selectEntryFor(this.variantIndex);
    this.tab = 'overview';
    this.channel = 0;
    this.spinning = true;
    this.manualCranking = false;
    this.crankStart = 0;
    this.sliders = [];
    this.partSprites = [];
    this.humieColors = {
      torso: resolveHumieColor(this.registry.get('od.walkerTorso'), 'torso'),
      legs: resolveHumieColor(this.registry.get('od.walkerLegs'), 'legs'),
    };
    this.walkerPart = 'torso';
    this.walkerChannel = 0;
  }

  get model() { return MODELS[this.variantIndex]; }
  get swapFamily() { return swapFamilyForModel(this.model); }
  get swapChoices() {
    const f = this.swapFamily;
    return f ? [f.stock, ...f.engines] : [];
  }
  get swapEnabled() { return !!this.swapFamily; }
  // TUNING appears only when this model has at least one fitted-part slot:
  // the 126 bolt-ons, the Star flatbed and the Żuk A-13 tent.
  get tuningEnabled() {
    return !this.model?.locked && tuningSlotsFor(this.model).length > 0;
  }
  get career() { return this.registry.get('od.mode') === 'career'; }
  get careerProfile() { return this.registry.get('od.profile'); }
  get tabs() {
    return ALL_TABS.filter((t) =>
      (t.id !== 'engine' || this.swapEnabled)
      && (t.id !== 'tuning' || this.tuningEnabled)
      && (t.id !== 'dealer' || this.entryPlace === 'dealer')
      && (t.id !== 'events' || this.entryPlace === 'garage' || this.entryPlace === null)
      && (t.id !== 'projects' || this.entryPlace === 'garage' || this.entryPlace === null)
      && (t.id !== 'jobs' || JOB_LOCATIONS.some((l) => l.id === this.entryPlace)));
  }
  persistProfile(profile) {
    this.registry.set('od.profile', profile);
    saveCareerProfile(profile);
  }
  get visibleEntries() {
    switch (this.level) {
      case 'country': return this.tree;
      case 'brand': return this.path.country?.children ?? [];
      case 'model': return this.path.brand?.children ?? [];
      case 'variant': return (variantsFor(this.path.model) ?? []).filter((v) => !v.locked);
      default: return [];
    }
  }

  // ---------- data ----------

  buildEntries() {
    return ROSTER.filter((r) => r.unlocked || r.spec).map((roster) => {
      const specs = (roster.variants ?? (roster.spec ? [roster.spec] : [])).filter((v) => !v.locked);
      const indices = specs.map((v) => MODELS.indexOf(v)).filter((i) => i >= 0);
      return {
        roster, indices, label: roster.label, country: roster.country,
        sprite: specs[0]?.sprite ?? 'maluch', locked: !roster.unlocked,
      };
    });
  }

  selectEntryFor(index) {
    this.entry = this.entries.find((e) => e.indices.includes(index)) ?? this.entries[0];
  }

  currentModCode() { return modCode(this.mods); }

  // ---------- per-car setups ----------
  // Paint, engine swap, tuning and performance parts are scoped to one car
  // and never migrate onto another; each roster model keeps its own entry.

  // localStorage bucket per save mode so career and sandbox stay separate.
  setupsKey() {
    return CAR_SETUPS_KEY + (this.career ? '.career' : '.sandbox');
  }

  safeStorage() {
    try { return globalThis.localStorage ?? null; } catch { return null; }
  }

  // Load this exact car's saved setup (or stock if it has none) and sanitize
  // it against the car + engine. Nothing is carried over from another car.
  restoreCarSetup(model = this.model) {
    const key = carKeyFor(model);
    const setup = setupForCar(this.carSetups ?? {}, model);
    this.hex = setup.hex;
    this.colorId = setup.colorId;
    this.trimId = setup.trimId;
    this.swapId = setup.swapId;
    this.tuning = sanitizeTuning(parseTuning(setup.tuningCode), model);
    this.mods = sanitizeMods(parseMods(setup.modsCode), model, this.swapId);
    // An unrestored barn find wears its as-found patina. The preset stays in
    // the palette after restoration, but the paint is no longer forced.
    if (this.career && this.careerProfile && isUnrestoredBarnFind(this.careerProfile, model.id)) {
      this.hex = PATINA_HEX;
      this.colorId = PATINA_COLOR_ID;
    }
    this.syncChoiceIndex();
    // Remember the sanitized state back onto this car only.
    if (key) this.carSetups[key] = setup;
    return setup;
  }

  // Keep the engine picker pointing at the fitted swap (or stock).
  syncChoiceIndex() {
    const family = this.swapFamily;
    this.choiceIndex = this.swapId && family
      ? Math.max(0, family.engines.findIndex((e) => e.id === this.swapId) + 1) : 0;
  }

  // Write the current paint/swap/tuning/mods onto THIS car only.
  persistCarSetup() {
    const key = carKeyFor(this.model);
    if (!key) return;
    this.carSetups ??= {};
    this.carSetups[key] = {
      hex: this.hex,
      colorId: this.colorId,
      trimId: this.trimId,
      swapId: this.swapId,
      tuningCode: tuningCode(this.tuning),
      modsCode: this.currentModCode(),
    };
    this.registry.set('od.carSetups', this.carSetups);
    persistCarSetups(this.carSetups, this.safeStorage(), this.setupsKey());
  }

  // Every consumer (sound, spec sheet, class check, DriveScene) sees the same
  // built variant: base → swap → performance parts → fitted aero overlays.
  builtVariant() {
    return buildVariant(this.model, this.swapId, this.currentModCode(), tuningCode(this.tuning));
  }

  variantForSound() { return this.builtVariant(); }

  // ---------- shell ----------

  create() {
    this.drawChrome();
    this.buildRail();
    this.buildStage();
    this.buildTabs();
    this.buildDetails();
    this.buildFooter();

    this.engine = new EngineSound();
    this.engine.configure(this.variantForSound());
    this.notice = toast(this, { y: 676 });

    this.bindKeys();
    this.refreshCar();
    this.refreshBreadcrumb();
    this.refreshRail();
    this.refreshTabs();
    this.renderTab();
    if (this.entryPlace) {
      const place = placeById(this.entryPlace);
      const wanted = place?.tab ?? 'overview';
      this.setTab(this.tabs.some((t) => t.id === wanted) ? wanted : this.tabs[0]?.id ?? 'overview');
      if (place) this.notice.show(place.name + ' · ' + place.note);
    }

    this.events.on('shutdown', () => this.engine.stop());
  }

  drawChrome() {
    const g = this.add.graphics();
    g.fillStyle(COLOR.raised.n, 1);
    g.fillRect(0, 0, LAYOUT.W, LAYOUT.headerH);
    g.lineStyle(1, COLOR.accent.n, 0.55);
    g.lineBetween(0, LAYOUT.headerH - 1, LAYOUT.W, LAYOUT.headerH - 1);
    g.lineStyle(1, COLOR.line.n, 1);
    g.lineBetween(0, FOOTER_Y, LAYOUT.W, FOOTER_Y);

    text(this, 32, 16, 'OVERDRIVE', {
      size: SIZE.display, color: COLOR.accent.css, fontStyle: 'bold',
    });
    text(this, 196, 44, '/  BUILD STUDIO', { size: SIZE.sm, color: COLOR.muted.css });
    const unlocked = ROSTER.filter((c) => c.unlocked).length;
    text(this, LAYOUT.W - 32, 22, 'ROSTER  ' + unlocked + ' / ' + ROSTER.length + ' UNLOCKED', {
      size: SIZE.xs, color: COLOR.muted.css,
    }).setOrigin(1, 0);
    if (this.career) {
      text(this, 660, 22, 'CAREER · €' + this.careerProfile.credits.toLocaleString(), {
        size: SIZE.xs, color: COLOR.good.css,
      }).setOrigin(0.5, 0);
    }
    this.statusText = text(this, LAYOUT.W - 32, 42, '', {
      size: SIZE.xs, color: COLOR.text.css, font: FONT.mono,
    }).setOrigin(1, 0);
  }

  // ---------- left rail: country -> brand -> model -> variant ----------

  buildRail() {
    panel(this, RAIL_X, RAIL_Y, RAIL_W, RAIL_H, 'ROSTER');
    this.crumbContainer = this.add.container(0, 0);
    this.backBtn = button(this, RAIL_X + 8, RAIL_Y + 48, 62, 20, '◀ BACK',
      () => this.goBack(), { size: SIZE.tiny });
    divider(this, RAIL_X + 8, RAIL_Y + 80, RAIL_W - 16);
    this.railList = this.add.container(0, 0);
  }

  refreshBreadcrumb() {
    this.crumbContainer.removeAll(true);
    const segs = [{ label: 'ALL', level: 'country', root: true }];
    if (this.path.country) segs.push({ label: this.path.country.label.toUpperCase(), level: 'country' });
    if (this.path.brand) segs.push({ label: this.path.brand.label, level: 'brand' });
    if (this.path.model) {
      segs.push({
        label: this.level === 'variant' ? MODELS[this.variantIndex].name : this.path.model.label,
        level: this.level === 'variant' ? 'variant' : 'model',
      });
    }
    let x = RAIL_X + 8;
    segs.forEach((seg, i) => {
      const label = short(seg.label, 11);
      const current = i === segs.length - 1;
      const t = text(this, x, RAIL_Y + 34, label, {
        size: SIZE.tiny, color: current ? COLOR.accent.css : COLOR.muted.css,
      });
      t.setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => this.jumpTo(seg.level, seg.root));
      this.crumbContainer.add(t);
      x += label.length * 5.4 + 6;
      if (i < segs.length - 1) {
        const sep = text(this, x, RAIL_Y + 34, '/', { size: SIZE.tiny, color: COLOR.lineBright.css });
        this.crumbContainer.add(sep);
        x += 10;
      }
    });
    this.backBtn.setEnabled(this.level !== 'country');
  }

  // In career shops `lockUnowned` marks roster rows the player has not bought;
  // they stay visible as a teaser but cannot be selected or driven.
  lockedEntry(entry) {
    if (entry?.unlocked === false) return true;
    return !!(this.lockUnowned && this.level === 'variant'
      && entry && !shopAllows(this.careerProfile, this.shop ?? 'garage', entry.id));
  }

  isSelected(entry) {
    switch (this.level) {
      case 'country': return entry === this.path.country;
      case 'brand': return entry === this.path.brand;
      case 'model': return entry === this.path.model;
      case 'variant': return entry === MODELS[this.variantIndex];
      default: return false;
    }
  }

  rowLabel(entry) { return entry.name ?? entry.label; }

  rowMeta(entry) {
    if (this.level === 'country' || this.level === 'brand') {
      const open = entry.children.filter((c) => c.unlocked).length;
      return open + '/' + entry.children.length + (this.level === 'country' ? ' brands' : ' models');
    }
    if (this.level === 'model') {
      if (entry.unlocked === false) return 'locked';
      const n = variantsFor(entry).filter((v) => !v.locked).length;
      return n > 1 ? n + ' variants' : 'ready to drive';
    }
    return entry.years ?? '';
  }

  refreshRail() {
    this.railList.removeAll(true);
    this.visibleEntries.forEach((entry, i) => {
      const y = RAIL_Y + 90 + i * ROW_PITCH;
      const locked = this.lockedEntry(entry);
      const selected = this.isSelected(entry) && !locked;
      const bg = this.add.rectangle(RAIL_X + 8 + (RAIL_W - 16) / 2, y + ROW_H / 2,
        RAIL_W - 16, ROW_H, selected ? COLOR.raised.n : COLOR.panel.n)
        .setStrokeStyle(selected ? 2 : 1, selected ? COLOR.accent.n : COLOR.line.n)
        .setInteractive({ useHandCursor: true });
      const label = text(this, RAIL_X + 20, y + 5, short(this.rowLabel(entry), 27), {
        size: SIZE.xs,
        color: locked ? COLOR.muted.css : selected ? COLOR.accent.css : COLOR.text.css,
        fontStyle: selected ? 'bold' : 'normal',
      });
      const meta = text(this, RAIL_X + RAIL_W - 14, y + 5,
        locked ? (this.lockUnowned && this.level === 'variant' ? 'BUY TO UNLOCK' : 'LOCKED')
          : this.rowMeta(entry), {
        size: SIZE.tiny, color: COLOR.muted.css,
      }).setOrigin(1, 0);
      bg.on('pointerdown', () => this.selectAt(i));
      this.railList.add([bg, label, meta]);
      if (selected) this.railList.add(this.add.rectangle(RAIL_X + 8, y + ROW_H / 2, 3, ROW_H, COLOR.accent.n));
    });
    this.refreshBreadcrumb();
  }

  selectAt(i) {
    const entry = this.visibleEntries[i];
    if (!entry) return;
    this.cursor = i;
    if (this.lockedEntry(entry)) {
      if (this.lockUnowned && this.level === 'variant') {
        return this.notice.show('BUY THIS CAR AT THE DEALERSHIP FIRST.');
      }
      return this.notice.show(entry.label + ' joins the roster in a future update.');
    }
    switch (this.level) {
      case 'country':
        if (!entry.unlocked) return this.notice.show(entry.label + ' joins the roster in a future update.');
        this.path = { country: entry, brand: null, model: null };
        this.level = 'brand';
        break;
      case 'brand':
        if (!entry.unlocked) return this.notice.show(entry.label + ' joins the roster in a future update.');
        this.path.brand = entry;
        this.path.model = null;
        this.level = 'model';
        break;
      case 'model': this.chooseModel(entry); break;
      case 'variant': this.chooseVariant(entry); break;
      default: return;
    }
    const current = this.visibleEntries.findIndex((e) => this.isSelected(e));
    this.cursor = current < 0 ? 0 : current;
    this.refreshRail();
  }

  chooseModel(entry) {
    if (entry.unlocked === false) {
      return this.notice.show(entry.label + ' joins the roster in a future update.');
    }
    this.path.model = entry;
    this.selectEntryFor(MODELS.indexOf(variantsFor(entry)[0]));
    const variants = variantsFor(entry).filter((v) => !v.locked);
    if (variants.length === 1) this.selectVariant(MODELS.indexOf(variants[0]));
    this.level = 'variant';
    this.refreshRail();
  }

  chooseVariant(entry) {
    const i = MODELS.indexOf(entry);
    if (i >= 0) this.selectVariant(i);
  }

  goBack() {
    if (this.level === 'variant') this.level = this.path.model ? 'model' : 'country';
    else if (this.level === 'model') { this.path.model = null; this.level = 'brand'; }
    else if (this.level === 'brand') { this.path.brand = null; this.level = 'country'; }
    else return this.setTab('overview');
    this.cursor = 0;
    this.refreshRail();
  }

  jumpTo(level, root = false) {
    if (root) { this.path.brand = null; this.path.model = null; }
    else if (level === 'country') { this.path.brand = null; this.path.model = null; }
    else if (level === 'brand') { if (!this.path.country) return; this.path.model = null; }
    else if (level === 'model') { if (!this.path.brand) return; }
    else if (level === 'variant') { if (!this.path.model) return; }
    this.level = level;
    this.cursor = 0;
    this.refreshRail();
  }

  step(delta) {
    const list = this.visibleEntries;
    if (!list.length) return;
    this.cursor = (this.cursor + delta + list.length) % list.length;
    this.selectAt(this.cursor);
  }

  // ---------- center stage ----------

  buildStage() {
    const g = this.add.graphics();
    g.fillStyle(COLOR.bg.n, 0.9);
    g.fillRect(STAGE_X, RAIL_Y, STAGE_W, RAIL_H);
    g.lineStyle(1, COLOR.line.n, 0.35);
    for (let i = 0; i < 9; i++) {
      const y = 380 + i * 30;
      g.lineBetween(STAGE_X + 20, y, STAGE_X + STAGE_W - 20, y);
    }
    g.fillStyle(COLOR.accent.n, 0.05);
    g.fillEllipse(STAGE_CX, STAGE_CY + 130, 440, 120);
    g.fillStyle(COLOR.raised.n, 1);
    g.fillCircle(STAGE_CX, STAGE_CY + 6, 215);
    g.lineStyle(1, COLOR.line.n, 1);
    g.strokeCircle(STAGE_CX, STAGE_CY + 6, 215);
    g.lineStyle(1, COLOR.lineBright.n, 0.5);
    g.strokeCircle(STAGE_CX, STAGE_CY + 6, 188);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      g.lineBetween(
        STAGE_CX + Math.cos(a) * 204, STAGE_CY + 6 + Math.sin(a) * 204,
        STAGE_CX + Math.cos(a) * 215, STAGE_CY + 6 + Math.sin(a) * 215
      );
    }

    this.reflection = this.add.image(STAGE_CX, STAGE_CY + 176, 'maluch').setAlpha(0.1).setDepth(1);
    this.car = this.add.image(STAGE_CX, STAGE_CY, 'maluch').setDepth(3)
      .setInteractive({ useHandCursor: true });
    this.car.on('pointerdown', () => {
      this.spinning = !this.spinning;
      this.notice.show(this.spinning ? 'Turntable rolling.' : 'Turntable stopped.');
    });

    this.carName = text(this, STAGE_X + 16, RAIL_Y + 12, '', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    });
    this.carMeta = text(this, STAGE_X + 16, RAIL_Y + 36, '', {
      size: SIZE.xs, color: COLOR.muted.css,
    });
    this.buildChips = text(this, STAGE_X + 16, 552, '', {
      size: SIZE.xs, color: COLOR.muted.css, font: FONT.mono,
    });

    panel(this, DOCK_X, DOCK_Y, DOCK_W, DOCK_H, null, { fill: COLOR.raised.n });
    this.startBtn = button(this, DOCK_X + 12, DOCK_Y + 10, 104, 28, 'START ENGINE',
      () => this.toggleEngine(), { size: SIZE.tiny });
    this.revBtn = button(this, DOCK_X + 124, DOCK_Y + 10, 84, 28, 'REV (hold)',
      () => {}, { size: SIZE.tiny });
    this.revBtn.bg.on('pointerdown', () => {
      if (this.manualCranking) this.engine.setCrankThrottle(true);
      else if (this.engine.running) this.engine.setRev(true);
      else this.notice.show('Start the engine first.');
    });
    const revOff = () => { this.engine.setRev(false); this.engine.setCrankThrottle(false); };
    this.revBtn.bg.on('pointerup', revOff);
    this.revBtn.bg.on('pointerout', revOff);
    this.chokeBtn = button(this, DOCK_X + 216, DOCK_Y + 10, 78, 28, 'CHOKE IN',
      () => this.pushChoke(), { size: SIZE.tiny });
    this.rpmText = text(this, DOCK_X + 308, DOCK_Y + 8, '----', {
      size: SIZE.md, color: COLOR.power.css, font: FONT.mono,
    });
    this.engineStateText = text(this, DOCK_X + 308, DOCK_Y + 28, 'COLD', {
      size: SIZE.tiny, color: COLOR.muted.css,
    });
    this.tachoG = this.add.graphics();
  }

  selectVariant(index) {
    if (!Number.isInteger(index) || !MODELS[index] || MODELS[index].locked) return;
    if (index === this.variantIndex) return;
    // Current car's changes are already persisted on each edit; switching
    // cars carries nothing over. The target restores its own saved setup.
    this.variantIndex = index;
    this.restoreCarSetup(this.model);
    this.persistCarSetup();
    this.selectEntryFor(index);
    this.path = findModelPath(index, this.tree) ?? this.path;
    this.engine?.configure(this.variantForSound());
    this.refreshCar();
    this.refreshTabs();
    this.renderTab();
    this.refreshRail();
  }

  refreshCar() {
    const m = this.model;
    const key = livePaintKey(this, m.sprite ?? 'maluch', this.hex, this.trimId, this.barnRust());
    const scale = (m.spriteScale ?? 0.55) * HERO_MULT;
    this.car.setTexture(key).setScale(scale);
    this.reflection.setTexture(key).setScale(scale, -scale * 0.22);
    this.carName.setText(m.name);
    this.carMeta.setText(m.years + '  ·  ' + (m.cc ? m.cc + ' cc' : 'electric')
      + '  ·  ' + this.entry.roster.country.toUpperCase());
    this.statusText.setText('BUILD · ' + m.name + ' · #' + HEX(this.hex));
    this.startBtn.setLabel(this.engine?.electricOnly ? 'POWER ON' : 'START ENGINE');
    this.rebuildPartSprites();
    this.refreshBuildChips();
  }

  refreshBuildChips() {
    this.buildChips.setText(
      this.model.name + '  ·  #' + HEX(this.hex)
      + '  ·  ' + (this.swapId ?? 'STOCK')
      + '  ·  ' + this.partCount() + ' PARTS'
      + (this.trimId === 'none' ? '' : '  ·  +' + PAINT_TRIMS[this.trimId].short)
    );
  }

  partCount() { return activeParts(this.tuning).length; }

  // Live overlays, one Phaser image per fitted part, transformed with the car.
  rebuildPartSprites() {
    for (const img of this.partSprites) img.destroy();
    this.partSprites = [];
    if (!this.tuningEnabled) return;
    activeParts(this.tuning).forEach((part, i) => {
      const key = part.paint ? paintPartKey(this, part.key, this.hex, part.id) : part.key;
      const img = this.add.image(STAGE_CX, STAGE_CY, key)
        .setScale((this.model.spriteScale ?? 0.55) * HERO_MULT)
        .setRotation(this.car.rotation)
        .setDepth(4 + i * 0.01);
      img.sourceKey = part.key;
      img.partId = part.id;
      img.paintable = !!part.paint;
      this.partSprites.push(img);
    });
  }

  refreshPartPaint() {
    for (const img of this.partSprites) {
      if (img.paintable) img.setTexture(paintPartKey(this, img.sourceKey, this.hex, img.partId));
    }
  }

  // ---------- tab strip ----------

  buildTabs() {
    const g = this.add.graphics();
    g.fillStyle(COLOR.panel.n, 1);
    g.fillRect(TABS_X, TABS_Y, TABS_W, 40);
    g.lineStyle(1, COLOR.line.n, 1);
    g.lineBetween(TABS_X, TABS_Y + 39, TABS_X + TABS_W, TABS_Y + 39);
    this.tabButtons = ALL_TABS.map((t, i) => {
      const b = button(this, TABS_X + 8 + i * TAB_PITCH, TABS_Y + 6, TAB_W, TAB_H,
        t.label, () => this.setTab(t.id), { size: SIZE.tiny });
      b.tabId = t.id;
      return b;
    });
  }

  refreshTabs() {
    // The strip spans the shell; centre the visible tabs in it and only shrink
    // the pitch when a mode has so many tabs they would otherwise overflow.
    const visible = ALL_TABS.filter((t) => this.tabs.some((v) => v.id === t.id));
    const n = Math.max(1, visible.length);
    const pitch = Math.min(TAB_PITCH, Math.floor((TABS_W - 16) / n));
    const width = Math.min(TAB_W, pitch - 10);
    const used = (n - 1) * pitch + width;
    const start = TABS_X + 8 + Math.max(0, (TABS_W - 16 - used) / 2);
    let slot = 0;
    ALL_TABS.forEach((t) => {
      const b = this.tabButtons.find((btn) => btn.tabId === t.id);
      const show = visible.includes(t);
      b.container.setVisible(show);
      b.setEnabled(show);
      b.setSelected(t.id === this.tab);
      if (show) {
        b.container.x = start + slot * pitch;
        // setSize() keeps the rectangle's geometry, stroke and hit area in sync
        // with the new width; assigning `width` alone left the cyan outline at
        // its original size and let neighbours steal the edge clicks.
        b.bg.setSize(width, TAB_H);
        b.bg.x = width / 2;
        b.caption.x = width / 2;
        slot++;
      }
    });
  }

  setTab(id) {
    if (!this.tabs.some((t) => t.id === id) || id === this.tab) return;
    this.tab = id;
    this.refreshTabs();
    this.renderTab();
    this.refreshFooterHints();
  }

  cycleTab(dir) {
    const tabs = this.tabs;
    const at = Math.max(0, tabs.findIndex((t) => t.id === this.tab));
    this.setTab(tabs[(at + dir + tabs.length) % tabs.length].id);
  }

  // ---------- right panel ----------

  buildDetails() {
    this.detailsPanel = panel(this, DETAILS_X, DETAILS_Y, DETAILS_W, DETAILS_H, 'OVERVIEW');
    this.tabBody = this.add.container(0, 0);
  }

  renderTab() {
    (this.bodies ?? []).forEach((b) => this.tweens.killTweensOf(b.fill));
    this.bodies = [];
    this.sliders.forEach((s) => s.destroy());
    this.sliders = [];
    this.tabBody.removeAll(true);
    this.detailsPanel.label.setText(this.tab.toUpperCase());
    switch (this.tab) {
      case 'paint': this.renderPaint(); break;
      case 'engine': this.renderEngine(); break;
      case 'tuning': this.renderTuning(); break;
      case 'tires': this.renderTires(); break;
      case 'performance': this.renderPerformance(); break;
      case 'build': this.renderBuild(); break;
      case 'dealer': this.renderDealer(); break;
      case 'events': this.renderEvents(); break;
      case 'projects': this.renderProjects(); break;
      case 'jobs': this.renderJobs(); break;
      case 'walker': this.renderWalker(); break;
      default: this.renderOverview();
    }
    this.refreshBuildChips();
    this.refreshFooterHints();
  }

  renderOverview() {
    const v = this.builtVariant();
    const d = v.gearbox ? v : DIMENSIONS;
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, v.name, {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 64,
      v.years + (v.cc ? '  ·  ' + v.cc + ' cc' : '  ·  electric'), {
      size: SIZE.xs, color: COLOR.muted.css,
    }));
    if (this.career && isBarnFind(this.careerProfile, v.id)) {
      const unrestored = isUnrestoredBarnFind(this.careerProfile, v.id);
      this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, DETAILS_Y + 64,
        unrestored ? 'BARN FIND' : 'RESTORED FIND', {
          size: SIZE.tiny, color: COLOR.accent.css, fontStyle: 'bold',
        }).setOrigin(1, 0));
    }
    this.tabBody.add(divider(this, DETAILS_X + 16, DETAILS_Y + 88, DETAILS_W - 32));
    SPEC_ROWS(v, d).forEach(([label, value], i) => {
      const y = DETAILS_Y + 102 + i * 23;
      this.tabBody.add(text(this, DETAILS_X + 16, y, label.toUpperCase(), {
        size: SIZE.tiny, color: COLOR.muted.css,
      }));
      this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, y, value, {
        size: SIZE.tiny, color: COLOR.text.css, font: FONT.mono,
      }).setOrigin(1, 0));
    });
    SPEC_BARS.forEach((spec, i) => {
      const y = DETAILS_Y + 300 + i * 32;
      this.tabBody.add(text(this, DETAILS_X + 16, y - 2, spec.label, {
        size: SIZE.tiny, color: COLOR.muted.css,
      }));
      const meter = bar(this, DETAILS_X + 16, y + 12, DETAILS_W - 32,
        spec.value(v) / spec.max(v), { color: spec.color });
      this.tabBody.add(meter.track);
      this.tabBody.add(meter.fill);
      this.bodies.push(meter);
    });
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 440, v.note ?? '', {
      size: SIZE.tiny, color: COLOR.muted.css, fontStyle: 'italic',
      wordWrap: { width: DETAILS_W - 32 },
    }));
  }

  renderPaint() {
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'FULL RGB PAINT', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.paintSwatch = this.add.rectangle(DETAILS_X + 56, DETAILS_Y + 100, 80, 48, this.hex)
      .setStrokeStyle(1, COLOR.lineBright.n);
    this.colorNameText = text(this, DETAILS_X + 108, DETAILS_Y + 68, '', {
      size: SIZE.sm, color: COLOR.accent.css, fontStyle: 'bold',
    });
    this.hexText = text(this, DETAILS_X + 108, DETAILS_Y + 86, '', {
      size: SIZE.md, color: COLOR.text.css, font: FONT.mono,
    });
    this.tabBody.add(text(this, DETAILS_X + 108, DETAILS_Y + 110, '24-bit · 16.7M colors', {
      size: SIZE.tiny, color: COLOR.muted.css,
    }));
    this.tabBody.add([this.paintSwatch, this.colorNameText, this.hexText]);

    this.sliderValues = [];
    CHANNEL_LABELS.forEach((label, i) => {
      this.tabBody.add(text(this, DETAILS_X + 16, SLIDER_Y[i] - 8, label, {
        size: SIZE.tiny, color: CHANNEL_COLORS[i].css, fontStyle: 'bold',
      }));
      const s = slider(this, SLIDER_X, SLIDER_Y[i], SLIDER_W, channel(this.hex, i) / 255,
        (v) => this.setChannel(i, v * 255), { color: CHANNEL_COLORS[i].n });
      this.sliders.push(s);
      const value = text(this, DETAILS_X + DETAILS_W - 16, SLIDER_Y[i] - 8, '', {
        size: SIZE.tiny, color: COLOR.text.css, font: FONT.mono,
      }).setOrigin(1, 0);
      this.tabBody.add([s.track, s.fill, s.thumb, value]);
      this.sliderValues.push(value);
    });

    this.presetHeading = text(this, DETAILS_X + 16, DETAILS_Y + 286, 'FACTORY PRESETS', {
      size: SIZE.tiny, color: COLOR.muted.css,
    });
    this.tabBody.add(this.presetHeading);
    const colors = this.paintPresets();
    this.presetSwatches = colors.map((c, i) => {
      const x = DETAILS_X + 16 + (i % 5) * 56;
      const y = DETAILS_Y + 306 + Math.floor(i / 5) * 40;
      const sw = this.add.rectangle(x + 22, y + 12, 44, 24, c.hex)
        .setStrokeStyle(1, COLOR.lineBright.n)
        .setInteractive({ useHandCursor: true });
      sw.on('pointerdown', () => this.setColor(c.id));
      // Hovering a swatch shows its full factory name in the section heading.
      sw.on('pointerover', () => this.presetHeading.setText(short(c.name, 26).toUpperCase()));
      sw.on('pointerout', () => this.presetHeading.setText('FACTORY PRESETS'));
      const label = text(this, x + 22, y + 27, short(c.name, 9), {
        size: SIZE.tiny, color: COLOR.muted.css,
      }).setOrigin(0.5, 0);
      this.tabBody.add([sw, label]);
      return { sw, id: c.id };
    });

    // Trim sits below however many preset rows this car actually has: the
    // as-found patina can push a big factory palette onto a third row.
    const trimY = DETAILS_Y + 306 + Math.ceil(colors.length / 5) * 40 + 6;
    this.tabBody.add(text(this, DETAILS_X + 16, trimY, 'TRIM', {
      size: SIZE.tiny, color: COLOR.muted.css,
    }));
    this.trimButton = button(this, DETAILS_X + 16, trimY + 16, DETAILS_W - 32, 26,
      PAINT_TRIMS[this.trimId].name, () => this.cycleTrim(), { size: SIZE.tiny });
    this.tabBody.add(this.trimButton.container);
    this.tabBody.add(text(this, DETAILS_X + 16, trimY + 66,
      'R/G/B select a channel · ← → fine tune', {
        size: SIZE.tiny, color: COLOR.lineBright.css,
      }));
    this.updatePaintUI();
  }

  currentColorName() {
    if (this.colorId === PATINA_COLOR_ID) return PATINA_NAME;
    return this.colorId === 'custom'
      ? 'Custom mix'
      : (PAINT_COLORS[this.colorId]?.name ?? 'Custom mix');
  }

  updatePaintUI() {
    if (this.tab !== 'paint') return;
    this.sliders.forEach((s, i) => s.setValue(channel(this.hex, i) / 255, true));
    this.sliderValues?.forEach((v, i) => v.setText(String(channel(this.hex, i)).padStart(3, '0')));
    this.colorNameText?.setText(this.currentColorName());
    this.hexText?.setText('#' + HEX(this.hex));
    this.paintSwatch?.setFillStyle(this.hex);
    this.presetSwatches?.forEach(({ sw, id }) => sw.setStrokeStyle(
      id === this.colorId ? 2 : 1, id === this.colorId ? COLOR.accent.n : COLOR.lineBright.n
    ));
    this.trimButton?.setLabel(PAINT_TRIMS[this.trimId].name);
  }

  // ---------- walker paint ----------

  renderWalker() {
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'WALKER COLORS', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.walkerUI = {};
    HUMIE_PARTS.forEach((part, row) => {
      const y = DETAILS_Y + 66 + row * 214;
      const source = part === 'torso' ? 'humie-still' : 'humie-left';
      const hex = this.humieColors[part];
      this.tabBody.add(text(this, DETAILS_X + 16, y, part.toUpperCase(), {
        size: SIZE.sm, color: this.walkerPart === part ? COLOR.accent.css : COLOR.text.css,
        fontStyle: 'bold',
      }));
      const hexText = text(this, DETAILS_X + DETAILS_W - 16, y, '#' + HEX(hex), {
        size: SIZE.tiny, color: COLOR.text.css, font: FONT.mono,
      }).setOrigin(1, 0);
      const swatch = this.add.rectangle(DETAILS_X + 48, y + 34, 56, 36, hex)
        .setStrokeStyle(1, COLOR.lineBright.n);
      const preview = this.add.image(DETAILS_X + 48, y + 34, humieKey(this, source, hex, part))
        .setScale(0.05);
      const presets = HUMIE_PRESETS.map((p, i) => {
        const sw = this.add.rectangle(DETAILS_X + 88 + i * 36, y + 34, 28, 18, p.hex)
          .setStrokeStyle(1, COLOR.line.n)
          .setInteractive({ useHandCursor: true });
        sw.on('pointerdown', () => this.setWalkerColor(part, p.hex));
        this.tabBody.add(sw);
        return { sw, hex: p.hex };
      });
      const sliders = [], values = [];
      CHANNEL_LABELS.forEach((label, i) => {
        const sy = y + 62 + i * 24;
        this.tabBody.add(text(this, SLIDER_X - 12, sy - 6, label, {
          size: SIZE.tiny, color: CHANNEL_COLORS[i].css, fontStyle: 'bold',
        }));
        const s = slider(this, SLIDER_X, sy, SLIDER_W, channel(hex, i) / 255,
          (v) => this.setWalkerChannel(part, i, v * 255), { color: CHANNEL_COLORS[i].n });
        const value = text(this, DETAILS_X + DETAILS_W - 16, sy - 6, '', {
          size: SIZE.tiny, color: COLOR.text.css, font: FONT.mono,
        }).setOrigin(1, 0);
        this.sliders.push(s);
        this.tabBody.add([s.track, s.fill, s.thumb, value]);
        sliders.push(s); values.push(value);
      });
      this.tabBody.add([hexText, swatch, preview]);
      this.walkerUI[part] = { source, hexText, swatch, preview, presets, sliders, values };
    });
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 470,
      'W switch part · 1-6 presets · R/G/B channel · ← → adjust · SHIFT sprints on foot', {
        size: SIZE.tiny, color: COLOR.lineBright.css,
      }));
    this.updateWalkerUI();
  }

  setWalkerColor(part, hex) {
    const next = Number(hex) & 0xffffff;
    if (this.humieColors[part] === next) return;
    this.humieColors[part] = next;
    this.statusText.setText('WALKER · ' + part.toUpperCase() + ' · #' + HEX(next));
    this.updateWalkerUI();
  }

  setWalkerChannel(part, i, value) {
    const cur = this.humieColors[part];
    const rgb = [channel(cur, 0), channel(cur, 1), channel(cur, 2)];
    rgb[i] = clamp255(value);
    this.setWalkerColor(part, (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]);
  }

  updateWalkerUI() {
    if (this.tab !== 'walker') return;
    for (const part of HUMIE_PARTS) {
      const ui = this.walkerUI?.[part];
      if (!ui) continue;
      const hex = this.humieColors[part];
      ui.hexText.setText('#' + HEX(hex));
      ui.swatch.setFillStyle(hex);
      ui.preview.setTexture(humieKey(this, ui.source, hex, part));
      ui.presets.forEach(({ sw, hex: p }) => sw.setStrokeStyle(
        p === hex ? 2 : 1, p === hex ? COLOR.accent.n : COLOR.line.n
      ));
      ui.sliders.forEach((s, i) => s.setValue(channel(hex, i) / 255, true));
      ui.values.forEach((v, i) => v.setText(String(channel(hex, i)).padStart(3, '0')));
    }
  }

  setHex(hex) {
    const next = Number(hex) & 0xffffff;
    if (next === this.hex) return;
    this.hex = next;
    this.colorId = 'custom';
    // RGB dragging repaints the existing canvases in place: no sprite rebuild,
    // no new textures and no part-sprite churn on every pointer move.
    const key = livePaintKey(this, this.model.sprite ?? 'maluch', this.hex, this.trimId, this.barnRust());
    this.car.setTexture(key);
    this.reflection.setTexture(key);
    this.statusText.setText('BUILD · ' + this.model.name + ' · #' + HEX(this.hex));
    this.refreshPartPaint();
    this.updatePaintUI();
    this.refreshBuildChips();
    this.persistCarSetup();
  }

  setChannel(i, value) {
    const channels = [channel(this.hex, 0), channel(this.hex, 1), channel(this.hex, 2)];
    channels[i] = clamp255(value);
    this.setHex((channels[0] << 16) | (channels[1] << 8) | channels[2]);
  }

  setColor(id) {
    const color = this.paintPresets().find((c) => c.id === id);
    if (!color) return;
    this.hex = color.hex;
    this.colorId = color.id;
    this.refreshCar();
    this.refreshPartPaint();
    if (this.tab === 'paint') this.updatePaintUI();
    else this.renderTab();
    this.persistCarSetup();
  }

  // The as-found patina is a real preset, but only for a car that came out of
  // a barn: it is never offered on an untouched car.
  barnPatina() {
    if (!this.career || !this.careerProfile) return null;
    return isBarnFind(this.careerProfile, this.model.id)
      ? { id: PATINA_COLOR_ID, name: PATINA_NAME, hex: PATINA_HEX } : null;
  }

  // As-found cars keep the rust texture over whatever paint they wear until
  // the restoration is done.
  barnRust() {
    return !!(this.career && this.careerProfile
      && isUnrestoredBarnFind(this.careerProfile, this.model.id));
  }

  paintPresets() {
    const colors = paletteFor(this.model).colors;
    const patina = this.barnPatina();
    return patina ? [patina, ...colors] : colors;
  }

  cycleColor() {
    const colors = this.paintPresets();
    if (!colors.length) return;
    const at = colors.findIndex((c) => c.id === this.colorId);
    this.setColor(colors[(at < 0 ? 0 : at + 1) % colors.length].id);
  }

  cycleTrim() {
    const at = TRIM_IDS.indexOf(this.trimId);
    this.trimId = TRIM_IDS[(at + 1) % TRIM_IDS.length];
    this.refreshCar();
    this.trimButton?.setLabel(PAINT_TRIMS[this.trimId].name);
    this.notice.show('Trim · ' + PAINT_TRIMS[this.trimId].name + '.');
    this.persistCarSetup();
  }

  renderEngine() {
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'ENGINE SWAPS', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    const choices = this.swapChoices;
    this.engineCards = choices.map((choice, i) => {
      const y = DETAILS_Y + 66 + i * 46;
      const bg = this.add.rectangle(DETAILS_X + 16 + (DETAILS_W - 32) / 2, y + 18,
        DETAILS_W - 32, 40, COLOR.raised.n)
        .setStrokeStyle(1, COLOR.line.n)
        .setInteractive({ useHandCursor: true });
      const name = text(this, DETAILS_X + 26, y + 5, (i + 1) + '  ' + choice.name, {
        size: SIZE.tiny, color: COLOR.text.css, fontStyle: 'bold',
      });
      const sub = text(this, DETAILS_X + 26, y + 19,
        choice.cc + ' cc · ' + choice.hp + ' hp · ' + Math.round(choice.torque) + ' Nm', {
        size: SIZE.tiny, color: COLOR.muted.css,
      });
      bg.on('pointerdown', () => this.selectEngine(i));
      this.tabBody.add([bg, name, sub]);
      return { bg, name, sub };
    });
    this.perfText = text(this, DETAILS_X + 16, DETAILS_Y + 404, '', {
      size: SIZE.tiny, color: COLOR.power.css, font: FONT.mono,
    });
    this.sourceText = text(this, DETAILS_X + 16, DETAILS_Y + 428, '', {
      size: SIZE.tiny, color: COLOR.muted.css, wordWrap: { width: DETAILS_W - 32 },
    });
    this.tabBody.add([this.perfText, this.sourceText]);
    this.hearBtn = button(this, DETAILS_X + 16, DETAILS_Y + 478, DETAILS_W - 32, 28,
      'HEAR SELECTED ENGINE', () => this.hearEngine(), { size: SIZE.tiny });
    this.tabBody.add(this.hearBtn.container);
    this.updateEngineUI();
  }

  updateEngineUI() {
    this.engineCards?.forEach((card, i) => {
      const sel = i === this.choiceIndex;
      card.bg.setFillStyle(sel ? COLOR.accentSoft.n : COLOR.raised.n)
        .setStrokeStyle(sel ? 2 : 1, sel ? COLOR.accent.n : COLOR.line.n);
      card.name.setColor(sel ? COLOR.accent.css : COLOR.text.css);
    });
    const choice = this.swapChoices[this.choiceIndex] ?? this.swapChoices[0];
    this.perfText?.setText('~' + choice.topSpeed + ' km/h  ·  ~' + choice.zeroTo100 + ' s');
    this.sourceText?.setText(choice.source ?? choice.note);
  }

  selectEngine(i) {
    if (!this.swapEnabled) return this.notice.show('This model has no swap programme.');
    if (this.career && isUnrestoredBarnFind(this.careerProfile, this.model.id)) {
      return this.notice.show('RESTORE THIS BARN FIND BEFORE SWAPPING ENGINES.');
    }
    const choices = this.swapChoices;
    if (i < 0 || i >= choices.length || i === this.choiceIndex) return;
    const id = choices[i].id;
    if (this.career && id !== 'stock' && !hasUpgrade(this.careerProfile, id)) {
      const r = buyUpgrade(this.careerProfile, id);
      if (!r.ok) return this.notice.show(r.error === 'funds' ? 'NOT ENOUGH CASH FOR THIS SWAP.' : 'CANNOT FIT THIS SWAP.');
      this.persistProfile(r.profile);
      this.notice.show('Purchased · ' + choices[i].name + ' · -€' + r.price.toLocaleString());
    }
    this.choiceIndex = i;
    this.swapId = choices[i].id === 'stock' ? null : choices[i].id;
    const before = this.currentModCode();
    this.mods = sanitizeMods(this.mods, this.model, this.swapId);
    if (this.tab === 'performance' || this.tab === 'tires'
        || before !== this.currentModCode()) this.renderTab();
    this.engine.configure(this.variantForSound());
    this.updateEngineUI();
    this.refreshBuildChips();
    this.notice.show('Engine · ' + choices[i].name + '.');
    this.persistCarSetup();
  }

  hearEngine() {
    if (!this.swapEnabled) return this.notice.show('This model has no swap programme.');
    this.engine.configure(this.variantForSound());
    this.engine.start();
    this.startBtn.setLabel('STOP ENGINE');
    const choice = this.swapChoices[this.choiceIndex];
    this.notice.show('Running · ' + (choice?.name ?? 'stock engine') + '.');
  }

  renderTuning() {
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'BOLT-ON PARTS', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.tuneButtons = tuningSlotsFor(this.model).map((slot, i) => {
      const y = DETAILS_Y + 68 + i * 106;
      this.tabBody.add(text(this, DETAILS_X + 16, y, slot.label, {
        size: SIZE.tiny, color: COLOR.accent.css, fontStyle: 'bold',
      }));
      return slot.options.map((id, j) => {
        const b = chip(this, DETAILS_X + 16 + j * 96, y + 18,
          id === 'none' ? 'STOCK' : (TUNING_PARTS[id]?.label ?? id),
          () => this.setTuningPart(slot.id, id), { width: 88 });
        this.tabBody.add(b.container);
        return { slot: slot.id, id, btn: b };
      });
    }).flat();
    this.updateTuningUI();
  }

  updateTuningUI() {
    const enabled = this.tuningEnabled;
    this.tuneButtons?.forEach((b) => {
      const sel = enabled && this.tuning[b.slot] === b.id;
      b.btn.setSelected(sel);
      b.btn.setEnabled(enabled);
    });
  }

  setTuningPart(slotId, partId) {
    if (!this.tuningEnabled) return this.notice.show('Bolt-ons fit the Fiat 126 family; the flatbed fits the FSC Star; the tent fits the Żuk A-13, A-13M and A-03.');
    if (this.career && isUnrestoredBarnFind(this.careerProfile, this.model.id)) {
      return this.notice.show('RESTORE THIS BARN FIND BEFORE FITTING BOLT-ONS.');
    }
    if (!TUNING_SLOTS.some((s) => s.id === slotId && s.options.includes(partId))) return;
    if (this.tuning[slotId] === partId) return;
    if (this.career && partId !== 'none' && !hasUpgrade(this.careerProfile, partId)) {
      const r = buyUpgrade(this.careerProfile, partId);
      if (!r.ok) return this.notice.show(r.error === 'funds' ? 'NOT ENOUGH CASH FOR THIS PART.' : 'CANNOT FIT THIS PART.');
      this.persistProfile(r.profile);
      this.notice.show('Purchased · ' + TUNING_PARTS[partId].name + ' · -€' + r.price.toLocaleString());
    }
    this.tuning[slotId] = partId;
    this.updateTuningUI();
    this.rebuildPartSprites();
    this.refreshBuildChips();
    this.notice.show(partId === 'none' ? 'Removed part.' : 'Fitted · ' + TUNING_PARTS[partId].name + '.');
    this.persistCarSetup();
  }

  // Functional performance parts. Slots are alternatives; different slots
  // stack. The numbers below come from builtVariant(), the same object the
  // physics and class checker use.
  renderModPanel(title, slots, pitch, startY) {
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, title, {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.modSummary = text(this, DETAILS_X + 16, DETAILS_Y + 62, '', {
      size: SIZE.tiny, color: COLOR.accent.css, font: FONT.mono,
    });
    this.tabBody.add(this.modSummary);
    this.modButtons = [];
    this.modChoices = [];
    slots.forEach((slot, i) => {
      const y = DETAILS_Y + startY + i * pitch;
      this.tabBody.add(text(this, DETAILS_X + 16, y, slot.label, {
        size: SIZE.tiny, color: COLOR.accent.css, fontStyle: 'bold',
      }));
      slot.options.forEach((id, j) => {
        const b = chip(this, DETAILS_X + 16 + j * 68, y + 15,
          id === 'none' ? 'STOCK' : MODS[id].label,
          () => this.setModPart(slot.id, id), { width: 64 });
        this.tabBody.add(b.container);
        this.modButtons.push({ slot: slot.id, id, btn: b });
        this.modChoices.push({ slot: slot.id, id });
      });
    });
    // Park the note below the last row, but keep a minimum reading area inside
    // the panel so a long list of fitted parts cannot push it off the bottom.
    const noteY = Math.min(DETAILS_Y + startY + slots.length * pitch + 12,
      DETAILS_Y + DETAILS_H - 88);
    this.modNote = text(this, DETAILS_X + 16, noteY, '', {
      size: SIZE.tiny, color: COLOR.muted.css, wordWrap: { width: DETAILS_W - 32 },
    });
    this.tabBody.add(this.modNote);
    this.updateModsUI();
  }

  renderPerformance() {
    const slots = modsSlotsFor(this.model, this.swapId)
      .filter((s) => s.id !== 'tires' && !s.id.startsWith('tire-'));
    this.renderModPanel('PERFORMANCE PARTS', slots, 40, 72);
  }

  // A mixed set is the whole point: ALL sets four corners quickly, then FL /
  // FR / RL / RR override individual wheels with a different compound.
  renderTires() {
    const slots = modsSlotsFor(this.model, this.swapId)
      .filter((s) => s.id === 'tires' || s.id.startsWith('tire-'));
    this.renderModPanel('TIRES · PER CORNER', slots, 70, 88);
  }

  updateModsUI() {
    this.modButtons?.forEach((b) => b.btn.setSelected(this.mods[b.slot] === b.id));
    if (!this.modSummary) return;
    const v = this.builtVariant();
    this.modSummary.setText('~' + v.hp + ' hp  ·  ~' + v.mass + ' kg  ·  ~' + v.topSpeed + ' km/h');
    const fitted = Object.values(this.mods).map((id) => MODS[id]).filter(Boolean);
    const full = fitted.length
      ? fitted.map((m) => m.name + ' — ' + m.note).join('\n')
      : 'Stock throughout. Tires and brakes warm up, wear and fade in Drive — watch the HUD.';
    this.modNote.setText(full);
    // Descriptions stack one per fitted part; trim from the end until the note
    // fits the space left in the panel instead of spilling past its border.
    const maxH = DETAILS_Y + DETAILS_H - this.modNote.y - 8;
    const words = full.split(/\s+/);
    while (words.length > 1 && this.modNote.height > maxH) {
      words.pop();
      this.modNote.setText(words.join(' ') + ' …');
    }
  }

  setModPart(slotId, partId) {
    if (!modsSlotsFor(this.model, this.swapId).some((s) => s.id === slotId && s.options.includes(partId))) return;
    if (this.career && isUnrestoredBarnFind(this.careerProfile, this.model.id)) {
      return this.notice.show('RESTORE THIS BARN FIND BEFORE FITTING PARTS.');
    }
    if (this.mods[slotId] === partId) return;
    if (this.career && partId !== 'none' && !hasUpgrade(this.careerProfile, partId)) {
      const r = buyUpgrade(this.careerProfile, partId);
      if (!r.ok) return this.notice.show(r.error === 'funds' ? 'NOT ENOUGH CASH FOR THIS PART.' : 'CANNOT FIT THIS PART.');
      this.persistProfile(r.profile);
      this.notice.show('Purchased · ' + MODS[partId].name + ' · -€' + r.price.toLocaleString());
    }
    this.mods[slotId] = partId;
    this.updateModsUI();
    this.refreshBuildChips();
    this.notice.show(partId === 'none' ? 'Removed part.' : 'Fitted · ' + MODS[partId].name + '.');
    this.persistCarSetup();
  }

  // Event book: trials and cups share the ring runner; delivery rows launch
  // the point-to-point cargo runner.
  renderEvents() {
    this.eventsPage ??= 0;
    this.eventFilter ??= 'ALL';
    const profile = this.careerProfile ?? { results: {}, owned: [] };
    // New events are easy to miss in a paginated list: let the player narrow
    // by area so the two airfield events are reachable without page-hunting.
    const filters = ['ALL', 'RING', 'ROAD', 'AIRFIELD'];
    filters.forEach((f, i) => {
      const b = button(this, DETAILS_X + 16 + i * 72, DETAILS_Y + 86, 66, 20, f, () => {
        this.eventFilter = f;
        this.eventsPage = 0;
        this.renderTab();
      }, { size: SIZE.tiny, primary: this.eventFilter === f });
      this.tabBody.add(b.container);
    });
    const all = EVENTS.filter((e) => {
      if (this.eventFilter === 'AIRFIELD') return ['delivery-airfield', 'sprint-runway', 'trial-airfield-apron'].includes(e.id);
      if (this.eventFilter === 'RING') return e.type === 'trial' || e.type === 'cup';
      if (this.eventFilter === 'ROAD') return e.type === 'delivery' || e.type === 'sprint';
      return true;
    });
    const perPage = 5;
    const pages = Math.max(1, Math.ceil(all.length / perPage));
    this.eventsPage = Math.min(this.eventsPage, pages - 1);
    const rows = all.slice(this.eventsPage * perPage, (this.eventsPage + 1) * perPage);

    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'EVENT BOOK', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 64, this.career
      ? 'CLEAR EVENTS FOR CASH · €' + profile.credits.toLocaleString()
      : 'SANDBOX · PRACTICE, NO PAYOUT', {
      size: SIZE.xs, color: this.career ? COLOR.good.css : COLOR.muted.css,
    }));
    rows.forEach((e, i) => {
      const y = DETAILS_Y + 118 + i * 68;
      const result = profile.results[e.id];
      const unlocked = isUnlocked(profile, e);
      const cls = CLASSES[e.classId]?.name ?? e.classId;
      this.tabBody.add(text(this, DETAILS_X + 16, y,
        short(e.name.toUpperCase(), 26), {
        size: SIZE.sm, color: unlocked ? COLOR.text.css : COLOR.muted.css, fontStyle: 'bold',
      }));
      this.tabBody.add(text(this, DETAILS_X + 16, y + 16,
        e.type + ' · ' + cls + (result ? ' · ' + result.medal.toUpperCase() : ''), {
        size: SIZE.tiny, color: result ? COLOR.good.css : COLOR.muted.css,
      }));
      this.tabBody.add(text(this, DETAILS_X + 16, y + 32, short(e.brief, 38), {
        size: SIZE.tiny, color: COLOR.muted.css,
      }));
      const b = button(this, DETAILS_X + DETAILS_W - 92, y + 8, 76, 24,
        unlocked ? 'START' : 'LOCKED', () => this.startEvent(e), { size: SIZE.tiny });
      b.setEnabled(unlocked);
      this.tabBody.add(b.container);
      if (i < rows.length - 1) this.tabBody.add(divider(this, DETAILS_X + 16, y + 58, DETAILS_W - 32));
    });
    const prev = button(this, DETAILS_X + 16, DETAILS_Y + 484, 60, 24, '◀', () => {
      this.eventsPage = Math.max(0, this.eventsPage - 1); this.renderTab();
    }, { size: SIZE.tiny });
    const next = button(this, DETAILS_X + 84, DETAILS_Y + 484, 60, 24, '▶', () => {
      this.eventsPage = Math.min(pages - 1, this.eventsPage + 1); this.renderTab();
    }, { size: SIZE.tiny });
    this.tabBody.add([prev.container, next.container]);
    this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, DETAILS_Y + 490,
      (this.eventsPage + 1) + ' / ' + pages, {
      size: SIZE.tiny, color: COLOR.muted.css,
    }).setOrigin(1, 0));
  }

  startEvent(event) {
    const profile = this.careerProfile ?? { results: {}, owned: [] };
    if (!isUnlocked(profile, event)) return this.notice.show('Clear the prerequisite event first.');
    if (this.career && !eligibleForEvent(profile, this.model, event, this.swapId,
      this.currentModCode(), tuningCode(this.tuning))) {
      return this.notice.show('This car is not eligible · ' + (CLASSES[event.classId]?.name ?? event.classId));
    }
    this.launch(false, { event: event.id });
  }

  // Barn projects: every find starts unrestored with its patina and no access
  // to swaps or performance parts. Parts arrive as roof-cargo runs from the
  // trade desks; once the manifest is in, the garage takes a labor fee.
  renderProjects() {
    const profile = this.careerProfile;
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'BARN PROJECTS', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    if (!this.career || !profile) {
      this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 64,
        'BARN FINDS ARE CAREER CONTENT.', {
          size: SIZE.xs, color: COLOR.muted.css,
        }));
      return;
    }
    const ids = Object.keys(profile.barns?.projects ?? {});
    const projects = ids.map((id) => barnProject(profile, id)).filter(Boolean);
    const restored = profile.barns?.restored?.length ?? 0;
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 64,
      projects.length + ' IN PROGRESS · ' + restored + ' RESTORED · €'
      + profile.credits.toLocaleString(), {
        size: SIZE.xs, color: COLOR.good.css,
      }));
    // A wreck still at its barn blocks the next rumor: recover it first.
    const pending = pendingRecovery(profile);
    let rowY = DETAILS_Y + 104;
    if (pending) {
      const pv = MODELS.find((m) => m.id === pending.car);
      this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 90,
        'RECOVERY · ' + short(pv?.name ?? pending.car, 22).toUpperCase(), {
          size: SIZE.sm, color: COLOR.accent.css, fontStyle: 'bold',
        }));
      this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 106,
        pending.barn.name + ' · ' + pending.barn.zone + ' · '
        + (pending.condition === 'seized' ? 'SEIZED' : 'RUNS ROUGH'), {
          size: SIZE.tiny, color: COLOR.muted.css,
        }));
      this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 122,
        'TOW IT OR LIMP IT HOME TO OPEN THE PROJECT', {
          size: SIZE.tiny, color: COLOR.muted.css,
        }));
      rowY = DETAILS_Y + 150;
    }
    if (!projects.length) {
      if (!pending) {
        const rumor = activeBarn(profile);
        this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 104,
          'NO PROJECTS. A rumor points at one barn at a time: search', {
            size: SIZE.xs, color: COLOR.muted.css,
          }));
        this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 124,
          'the amber circle on the atlas, then walk in and open the door.', {
            size: SIZE.xs, color: COLOR.muted.css,
          }));
        this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 160,
          rumor ? 'RUMOR · ' + rumor.name + ' · ' + rumor.zone
            : 'NO ACTIVE RUMOR · CLEAR MORE EVENTS TO HEAR OF THE NEXT BARN', {
            size: SIZE.tiny, color: rumor ? COLOR.accent.css : COLOR.muted.css,
            wordWrap: { width: DETAILS_W - 32 },
          }));
      }
      return;
    }
    const perPage = 4;
    const pages = Math.max(1, Math.ceil(projects.length / perPage));
    this.projectsPage = Math.min(this.projectsPage ?? 0, pages - 1);
    const rows = projects.slice(this.projectsPage * perPage, (this.projectsPage + 1) * perPage);
    rows.forEach((p, i) => {
      const y = rowY + i * 82;
      const v = MODELS.find((m) => m.id === p.car);
      const done = p.delivered >= p.total;
      this.tabBody.add(text(this, DETAILS_X + 16, y, short(v?.name ?? p.car, 26).toUpperCase(), {
        size: SIZE.sm, color: COLOR.text.css, fontStyle: 'bold',
      }));
      this.tabBody.add(text(this, DETAILS_X + 16, y + 16,
        p.barn?.name + ' · PARTS ' + p.delivered + '/' + p.total, {
          size: SIZE.tiny, color: done ? COLOR.good.css : COLOR.accent.css,
        }));
      this.tabBody.add(text(this, DETAILS_X + 16, y + 32,
        done ? 'READY TO RESTORE · €' + p.fee.toLocaleString()
          : crateById(p.crate)?.label + ' FROM ' + routeById(p.route)?.from.label, {
          size: SIZE.tiny, color: COLOR.muted.css,
        }));
      const b = button(this, DETAILS_X + DETAILS_W - 92, y + 6, 76, 24,
        done ? 'RESTORE' : 'FETCH', () => (done ? this.restoreProject(p) : this.startProjectRun(p)),
        { size: SIZE.tiny, primary: done });
      this.tabBody.add(b.container);
      if (i < rows.length - 1) {
        this.tabBody.add(divider(this, DETAILS_X + 16, y + 72, DETAILS_W - 32));
      }
    });
    if (pages > 1) {
      const prev = button(this, DETAILS_X + 16, DETAILS_Y + 484, 60, 24, '◀', () => {
        this.projectsPage = Math.max(0, this.projectsPage - 1); this.renderTab();
      }, { size: SIZE.tiny });
      const next = button(this, DETAILS_X + 84, DETAILS_Y + 484, 60, 24, '▶', () => {
        this.projectsPage = Math.min(pages - 1, this.projectsPage + 1); this.renderTab();
      }, { size: SIZE.tiny });
      this.tabBody.add([prev.container, next.container]);
      this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, DETAILS_Y + 490,
        (this.projectsPage + 1) + ' / ' + pages, {
          size: SIZE.tiny, color: COLOR.muted.css,
        }).setOrigin(1, 0));
    }
  }

  startProjectRun(project) {
    if (!project) return;
    this.launch(false, {
      project: {
        variantId: project.car, barnId: project.barnId, index: project.delivered,
        crate: project.crate, route: project.route,
      },
    });
  }

  restoreProject(project) {
    const r = restoreBarnCar(this.careerProfile, project.car);
    if (!r.ok) {
      return this.notice.show(r.error === 'funds'
        ? 'NOT ENOUGH CASH TO RESTORE.' : 'DELIVER EVERY PART FIRST.');
    }
    this.persistProfile(r.profile);
    const name = MODELS.find((m) => m.id === project.car)?.name ?? project.car;
    this.notice.show('RESTORED · ' + name + ' · -€' + r.fee.toLocaleString());
    this.renderTab();
  }

  // Work board: repeatable paid runs. Unlike the event book there is no medal,
  // no prerequisite and no first-clear bonus — only the fee and the driving.
  renderJobs() {
    this.jobsPage ??= 0;
    this.jobFilter ??= 'ALL';
    const profile = this.careerProfile ?? { owned: [], jobs: { earned: 0, counts: {}, boards: {} } };
    const location = this.shop ?? 'jobs';
    const offers = profile.jobs?.boards?.[location]
      ?? (location === 'jobs' ? (profile.jobs?.board ?? []) : []);
    const filters = ['ALL', 'HIRE', 'TAXI'];
    filters.forEach((f, i) => {
      const b = button(this, DETAILS_X + 16 + i * 82, DETAILS_Y + 86, 76, 20, f, () => {
        this.jobFilter = f;
        this.jobsPage = 0;
        this.renderTab();
      }, { size: SIZE.tiny, primary: this.jobFilter === f });
      this.tabBody.add(b.container);
    });
    // Only the current random offers are on the board; the roster itself is
    // the pool they are drawn from, not the list the player browses.
    const all = offers
      .map((entry) => ({
        job: jobById(entry.id), finish: entry.finish, crate: entry.crate, shift: entry.shift,
      }))
      .filter(({ job }) => job && (this.jobFilter === 'ALL'
        || job.type.toUpperCase() === this.jobFilter));
    const perPage = 5;
    const pages = Math.max(1, Math.ceil(all.length / perPage));
    this.jobsPage = Math.min(this.jobsPage, pages - 1);
    const rows = all.slice(this.jobsPage * perPage, (this.jobsPage + 1) * perPage);

    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'WORK BOARD', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 64,
      jobLocationById(location).name + ' · PAID BY THE JOB · €'
      + (profile.jobs?.earned ?? 0).toLocaleString() + ' EARNED', {
      size: SIZE.xs, color: COLOR.good.css,
    }));
    rows.forEach(({ job: j, finish, crate, shift }, i) => {
      const y = DETAILS_Y + 118 + i * 68;
      const cls = CLASSES[j.classId]?.name ?? j.classId;
      const done = profile.jobs?.counts?.[j.id] ?? 0;
      const eligible = !this.career || eligibleForJob(profile, this.model, j, this.swapId,
        this.currentModCode(), tuningCode(this.tuning));
      const taxi = j.type === 'taxi';
      const fares = (shift ?? []).filter((leg) => leg.kind === 'fare');
      this.tabBody.add(text(this, DETAILS_X + 16, y,
        short(j.name.toUpperCase(), 26), {
        size: SIZE.sm, color: eligible ? COLOR.text.css : COLOR.muted.css, fontStyle: 'bold',
      }));
      this.tabBody.add(text(this, DETAILS_X + 16, y + 16,
        taxi ? 'TAXI · ' + fares.length + ' FARES · ' + jobLocationById(location).zone.toUpperCase()
          : j.type.toUpperCase() + ' · ' + cls + ' → ' + (finish?.label ?? 'DROP'), {
        size: SIZE.tiny, color: COLOR.accent.css,
      }));
      this.tabBody.add(text(this, DETAILS_X + 16, y + 32, taxi
        ? 'SIGN AT HOME GARAGE · EST €' + shiftPayout(shift, fares.map((f) => ({
          distance: Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y), comfort: 1,
        })), j).total
        : (crateById(crate)?.label ?? 'CARGO') + ' · €' + (crateById(crate)?.pay ?? 0), {
        size: SIZE.tiny, color: COLOR.muted.css,
      }));
      const b = button(this, DETAILS_X + DETAILS_W - 92, y + 8, 76, 24,
        eligible ? 'START' : 'NO CAR',
        () => this.startJob(j, finish, crate, location, shift), { size: SIZE.tiny });
      b.setEnabled(eligible);
      this.tabBody.add(b.container);
      if (i < rows.length - 1) this.tabBody.add(divider(this, DETAILS_X + 16, y + 58, DETAILS_W - 32));
    });
    const prev = button(this, DETAILS_X + 16, DETAILS_Y + 484, 60, 24, '◀', () => {
      this.jobsPage = Math.max(0, this.jobsPage - 1); this.renderTab();
    }, { size: SIZE.tiny });
    const next = button(this, DETAILS_X + 84, DETAILS_Y + 484, 60, 24, '▶', () => {
      this.jobsPage = Math.min(pages - 1, this.jobsPage + 1); this.renderTab();
    }, { size: SIZE.tiny });
    this.tabBody.add([prev.container, next.container]);
    this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, DETAILS_Y + 490,
      (this.jobsPage + 1) + ' / ' + pages, {
      size: SIZE.tiny, color: COLOR.muted.css,
    }).setOrigin(1, 0));
  }

  startJob(job, finish, crate, location = 'jobs', shift = null) {
    if (!job) return;
    if (!jobById(job.id)) return this.notice.show('This job is no longer available.');
    if (this.career && !eligibleForJob(this.careerProfile, this.model, job, this.swapId,
      this.currentModCode(), tuningCode(this.tuning))) {
      return this.notice.show('This car cannot take the job · '
        + (CLASSES[job.classId]?.name ?? job.classId));
    }
    // The exact drop from this board entry travels with the job id, so a
    // variable field destination stays fixed for the whole run and retry.
    this.launch(false, {
      job: job.id, finish: finish ? { ...finish } : null,
      crate: crate ?? null, location,
      shift: shift ? shift.map((leg) => ({ ...leg })) : null,
    });
  }

  // The dealership lists the whole roster; in career mode unowned cars carry
  // a price and a BUY button, in sandbox everything reads OWNED.
  renderDealer() {
    this.dealerPage ??= 0;
    const profile = this.careerProfile;
    const all = MODELS.filter((v) => !v.locked);
    const perPage = 11;
    const pages = Math.max(1, Math.ceil(all.length / perPage));
    this.dealerPage = Math.min(this.dealerPage, pages - 1);
    const rows = all.slice(this.dealerPage * perPage, (this.dealerPage + 1) * perPage);

    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'DEALERSHIP', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 64, this.career
      ? 'WALLET  €' + profile.credits.toLocaleString()
      : 'SANDBOX · EVERY MACHINE IS FREE', {
      size: SIZE.xs, color: this.career ? COLOR.good.css : COLOR.muted.css,
    }));
    rows.forEach((v, i) => {
      const y = DETAILS_Y + 88 + i * 29;
      const owned = !this.career || owns(profile, v.id);
      const reserved = this.career && pendingRecovery(profile)?.car === v.id;
      this.tabBody.add(text(this, DETAILS_X + 16, y, short(v.name, 24), {
        size: SIZE.tiny, color: owned ? COLOR.good.css : COLOR.text.css,
      }));
      if (owned) {
        this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, y, 'OWNED', {
          size: SIZE.tiny, color: COLOR.muted.css,
        }).setOrigin(1, 0));
      } else if (reserved) {
        this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, y, 'AT BARN', {
          size: SIZE.tiny, color: COLOR.accent.css,
        }).setOrigin(1, 0));
      } else {
        this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 68, y,
          '€' + CAR_PRICES[v.id].toLocaleString(), {
          size: SIZE.tiny, color: COLOR.accent.css,
        }).setOrigin(1, 0));
        const b = button(this, DETAILS_X + DETAILS_W - 62, y - 3, 48, 20, 'BUY',
          () => this.buyCarAtDealer(v.id), { size: SIZE.tiny });
        this.tabBody.add(b.container);
      }
    });
    const prev = button(this, DETAILS_X + 16, DETAILS_Y + 476, 60, 24, '◀', () => {
      this.dealerPage = Math.max(0, this.dealerPage - 1); this.renderTab();
    }, { size: SIZE.tiny });
    const next = button(this, DETAILS_X + 84, DETAILS_Y + 476, 60, 24, '▶', () => {
      this.dealerPage = Math.min(pages - 1, this.dealerPage + 1); this.renderTab();
    }, { size: SIZE.tiny });
    this.tabBody.add([prev.container, next.container]);
    this.tabBody.add(text(this, DETAILS_X + DETAILS_W - 16, DETAILS_Y + 482,
      (this.dealerPage + 1) + ' / ' + pages, {
      size: SIZE.tiny, color: COLOR.muted.css,
    }).setOrigin(1, 0));
  }

  buyCarAtDealer(id) {
    if (!this.career) return this.notice.show('Everything is free in sandbox mode.');
    const r = buyCar(this.careerProfile, id);
    if (!r.ok) {
      return this.notice.show(r.error === 'funds' ? 'NOT ENOUGH CASH.'
        : r.error === 'reserved' ? 'THIS ONE IS WAITING AT ITS BARN.' : 'ALREADY OWNED.');
    }
    this.persistProfile(r.profile);
    this.notice.show('Bought · ' + (MODELS.find((v) => v.id === id)?.name ?? id)
      + ' · -€' + r.price.toLocaleString());
    this.renderTab();
  }

  renderBuild() {
    this.tabBody.add(text(this, DETAILS_X + 16, DETAILS_Y + 40, 'SAVED BUILDS', {
      size: SIZE.lg, color: COLOR.text.css, fontStyle: 'bold',
    }));
    this.slotCards = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      const y = DETAILS_Y + 66 + i * 138;
      this.tabBody.add(panel(this, DETAILS_X + 16, y, DETAILS_W - 32, 124, null,
        { fill: COLOR.raised.n }).g);
      const title = text(this, DETAILS_X + 30, y + 12, '', {
        size: SIZE.tiny, color: COLOR.accent.css, fontStyle: 'bold',
      });
      const detail = text(this, DETAILS_X + 30, y + 32, '', {
        size: SIZE.tiny, color: COLOR.muted.css, wordWrap: { width: DETAILS_W - 60 },
      });
      const save = button(this, DETAILS_X + 30, y + 82, 82, 26, 'SAVE',
        () => this.saveSlot(i), { size: SIZE.tiny });
      const load = button(this, DETAILS_X + 120, y + 82, 82, 26, 'LOAD',
        () => this.loadSlot(i), { size: SIZE.tiny });
      const del = button(this, DETAILS_X + 210, y + 82, 82, 26, 'DELETE',
        () => this.deleteSlot(i), { size: SIZE.tiny });
      this.tabBody.add([title, detail, save.container, load.container, del.container]);
      this.slotCards.push({ title, detail, save, load, del });
    }
    this.updateSlotsUI();
  }

  updateSlotsUI() {
    this.slotCards?.forEach((card, i) => {
      const b = this.slots[i];
      card.title.setText('SLOT ' + (i + 1) + (b ? '' : '  ·  EMPTY'));
      card.detail.setText(b
        ? MODELS[b.variantIndex]?.name + ' · #' + HEX(b.hex) + '\n'
          + (b.swapId ?? 'STOCK') + ' · ' + (b.tuningCode === 'stock' ? 'no parts' : b.tuningCode)
          + (b.modsCode ? '\n' + b.modsCode : '')
        : 'Save the current paint, engine and parts here.');
      card.load.setEnabled(!!b);
      card.del.setEnabled(!!b);
    });
  }

  currentBuild() {
    return buildFromState({
      variantIndex: this.variantIndex,
      hex: this.hex,
      colorId: this.colorId,
      trimId: this.trimId,
      swapId: this.swapId,
      tuningCode: tuningCode(this.tuning),
      modsCode: this.currentModCode(),
    });
  }

  saveSlot(i) {
    this.slots = saveBuildSlot(i, this.currentBuild());
    this.updateSlotsUI();
    this.notice.show('Saved to slot ' + (i + 1) + '.');
  }

  loadSlot(i) {
    const b = this.slots[i];
    if (!b) return this.notice.show('Slot ' + (i + 1) + ' is empty.');
    if (this.career && isUnrestoredBarnFind(this.careerProfile, MODELS[b.variantIndex]?.id)) {
      return this.notice.show('RESTORE THIS BARN FIND BEFORE LOADING A BUILD.');
    }
    this.variantIndex = b.variantIndex;
    this.hex = b.hex;
    this.colorId = b.colorId;
    this.trimId = b.trimId;
    // Resolve the saved swap against the loaded model's family, so a Fiat swap
    // never lands on a Golf (and an old save with a stale id becomes stock).
    const family = this.swapFamily;
    this.swapId = b.swapId && family?.engines.some((e) => e.id === b.swapId)
      ? b.swapId : null;
    this.tuning = sanitizeTuning(parseTuning(b.tuningCode), MODELS[b.variantIndex]);
    this.mods = sanitizeMods(parseMods(b.modsCode), MODELS[b.variantIndex], this.swapId);
    this.syncChoiceIndex();
    this.selectEntryFor(this.variantIndex);
    this.path = findModelPath(this.variantIndex, this.tree) ?? this.path;
    this.level = 'variant';
    this.engine.configure(this.variantForSound());
    this.refreshCar();
    this.refreshTabs();
    this.renderTab();
    this.refreshRail();
    this.notice.show('Loaded slot ' + (i + 1) + '.');
    // A loaded build stays on this specific car; it does not leak to others.
    this.persistCarSetup();
  }

  deleteSlot(i) {
    this.slots = deleteBuildSlot(i);
    this.updateSlotsUI();
    this.notice.show('Cleared slot ' + (i + 1) + '.');
  }

  // ---------- bottom bar ----------

  buildFooter() {
    const g = this.add.graphics();
    g.fillStyle(COLOR.raised.n, 1);
    g.fillRect(0, FOOTER_Y, LAYOUT.W, LAYOUT.H - FOOTER_Y);
    button(this, 32, FOOTER_Y + 13, 142, 38, 'MAIN MENU',
      () => this.scene.start('Menu'), { size: SIZE.sm });
    this.hintText = text(this, 190, FOOTER_Y + 22, '', {
      size: SIZE.xs, color: COLOR.muted.css,
    });
    if (this.returnPose) {
      button(this, LAYOUT.W - 732, FOOTER_Y + 13, 220, 38,
        'LEAVE SHOP', () => this.leaveShop(), { size: SIZE.sm });
    }
    button(this, LAYOUT.W - 496, FOOTER_Y + 13, 220, 38,
      'EXPLORE ON FOOT', () => this.exploreOnFoot(), { size: SIZE.sm });
    button(this, LAYOUT.W - 260, FOOTER_Y + 13, 228, 38,
      'BUILD & DRIVE', () => this.build(), { primary: true, size: SIZE.md });
    this.refreshFooterHints();
  }

  refreshFooterHints() {
    const hints = {
      overview: '↑↓ roster · 1-9 pick · BACKSPACE back · TAB tabs · [ ] cycle · C paint · T trim · ENTER drive · H on foot',
      paint: 'R/G/B channel · ← → adjust · ↑ ↓ channel · 1-9 presets · T trim · TAB tabs · H on foot',
      engine: '1-' + this.swapChoices.length + ' engine · HEAR to start it · TAB tabs · ENTER drive · H on foot',
      tuning: 'click a part to fit it · STOCK removes it · TAB tabs · ENTER drive · H on foot',
      tires: 'ALL sets four corners · FL/FR/RL/RR override one wheel · STOCK removes · ENTER drive',
      performance: 'click a part to fit it · STOCK removes it · 1-9 quick pick · ENTER drive · H on foot',
      build: '1-3 load a slot · SAVE / LOAD / DELETE · ENTER drive · H on foot',
      walker: 'W switch part · 1-6 presets · R/G/B channel · ← → adjust · ENTER drive · H on foot',
    };
    this.hintText.setText(hints[this.tab] ?? hints.overview);
  }

  // ---------- engine dock & state ----------

  toggleEngine() {
    if (this.engine.running) {
      this.engine.stop();
      this.startBtn.setLabel(this.engine.electricOnly ? 'POWER ON' : 'START ENGINE');
    } else {
      this.engine.configure(this.variantForSound());
      this.engine.start();
      this.startBtn.setLabel(this.engine.electricOnly ? 'POWER OFF' : 'STOP ENGINE');
    }
  }

  pushChoke() {
    if (this.engine.diesel) return this.notice.show('Diesels have no choke — glow plugs warm the cylinders.');
    if (!this.engine.running || this.engine.choke <= 0.01) return this.notice.show('No choke to push in.');
    this.engine.pushChoke(0.5);
    this.notice.show('Choke ' + Math.round(this.engine.choke * 100) + '%');
  }

  drawTacho() {
    const g = this.tachoG;
    g.clear();
    const cx = DOCK_X + 456, cy = DOCK_Y + 24, r = 16;
    const start = Math.PI * 0.75, sweep = Math.PI * 1.5;
    g.lineStyle(4, COLOR.line.n, 1);
    g.beginPath(); g.arc(cx, cy, r, start, start + sweep, false); g.strokePath();
    const rpm = this.engine?.running ? this.engine.rpm : 0;
    const a = start + sweep * Phaser.Math.Clamp(rpm / (this.model.redline ?? 6000), 0, 1);
    g.lineStyle(2, COLOR.accent.n, 1);
    g.lineBetween(cx, cy, cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    this.rpmText.setText(this.engine?.running ? String(Math.round(rpm)).padStart(4, '0') : '----');
    this.engineStateText.setText(this.engineState());
  }

  engineState() {
    const e = this.engine;
    if (!e) return 'COLD';
    if (e.flooded) return 'FLOODED';
    if (e.manualCrank) return 'CRANKING';
    if (e.electricOnly) return e.running ? 'MOTOR ON' : 'MOTOR OFF';
    if (e.choke > 0.05) return 'CHOKE ' + Math.round(e.choke * 100) + '%';
    if (e.glow > 0.05) return 'GLOW ' + Math.round(e.glow * 100) + '%';
    if (e.temp > 0.98) return 'WARM';
    if (e.running) return 'WARMING ' + Math.round(e.temp * 100) + '%';
    return 'COLD';
  }

  build() {
    this.launch(false);
  }

  // Same build, but drop straight into the on-foot mode beside the parked car.
  exploreOnFoot() {
    this.launch(true);
  }

  // Used by LEAVE SHOP: walk back out to exactly where the player came in.
  leaveShop() {
    if (!this.returnPose) return;
    this.launch(this.returnPose.onFoot, { returnPose: this.returnPose });
  }

  launch(onFoot, extra = {}) {
    // Career ownership is enforced at the one exit into the world: you can
    // browse anything, but you cannot drive or fit something you have not paid
    // for. Sandbox keeps the old "everything is unlocked" behaviour.
    if (this.career) {
      const id = MODELS[this.variantIndex]?.id;
      if (!owns(this.careerProfile, id)) {
        return this.notice.show('BUY THIS CAR AT THE DEALERSHIP FIRST.');
      }
      if (this.swapId && !hasUpgrade(this.careerProfile, this.swapId)) {
        return this.notice.show('FIT THIS SWAP AT THE CUSTOMS SHOP FIRST.');
      }
      for (const part of activeParts(this.tuning)) {
        if (!hasUpgrade(this.careerProfile, part.id)) {
          return this.notice.show('FIT ' + part.name.toUpperCase() + ' AT THE CUSTOMS SHOP FIRST.');
        }
      }
      for (const id of Object.values(this.mods)) {
        if (id !== 'none' && !hasUpgrade(this.careerProfile, id)) {
          return this.notice.show('FIT ' + MODS[id].name.toUpperCase() + ' AT THE CUSTOMS SHOP FIRST.');
        }
      }
    }
    const tuning = tuningCode(this.tuning);
    const modsCode = this.currentModCode();
    // Keep this car's setup on this car; nothing carries over to another.
    this.persistCarSetup();
    this.registry.set('od.variant', this.variantIndex);
    this.registry.set('od.color', this.colorId);
    this.registry.set('od.customHex', 'custom:' + HEX(this.hex).toLowerCase());
    this.registry.set('od.trim', this.trimId);
    this.registry.set('od.swapId', this.swapId);
    this.registry.set('od.tuning', tuning);
    this.registry.set('od.mods', modsCode);
    this.registry.set('od.walkerTorso', 'custom:' + HEX(this.humieColors.torso).toLowerCase());
    this.registry.set('od.walkerLegs', 'custom:' + HEX(this.humieColors.legs).toLowerCase());
    this.scene.start('Drive', {
      variantIndex: this.variantIndex,
      colorId: this.colorId,
      colorHex: this.hex,
      trim: this.trimId,
      swapId: this.swapId,
      tuning,
      modsCode,
      onFoot,
      walkerColors: { ...this.humieColors },
      ...extra,
    });
  }

  // ---------- input ----------

  bindKeys() {
    const kb = this.input.keyboard;
    kb.addCapture(['TAB', 'SPACE', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'BACKSPACE']);
    NUMBER_KEYS.forEach((key, i) => {
      kb.on('keydown-' + key, () => {
        if (this.tab === 'engine' && i < this.swapChoices.length) return this.selectEngine(i);
        if (this.tab === 'performance' && this.modChoices?.[i]) {
          return this.setModPart(this.modChoices[i].slot, this.modChoices[i].id);
        }
        if (this.tab === 'build' && i < SLOT_COUNT) return this.loadSlot(i);
        if (this.tab === 'walker' && i < HUMIE_PRESETS.length) {
          return this.setWalkerColor(this.walkerPart, HUMIE_PRESETS[i].hex);
        }
        if (this.tab === 'paint' && i < this.paintPresets().length) {
          return this.setColor(this.paintPresets()[i].id);
        }
        this.selectAt(i);
      });
    });
    kb.on('keydown-UP', () => {
      if (this.tab === 'walker') { this.walkerChannel = (this.walkerChannel + 2) % 3; return; }
      if (this.tab === 'paint') { this.channel = (this.channel + 2) % 3; return; }
      this.step(-1);
    });
    kb.on('keydown-DOWN', () => {
      if (this.tab === 'walker') { this.walkerChannel = (this.walkerChannel + 1) % 3; return; }
      if (this.tab === 'paint') { this.channel = (this.channel + 1) % 3; return; }
      this.step(1);
    });
    kb.on('keydown-LEFT', () => {
      if (this.tab === 'walker') {
        return this.setWalkerChannel(this.walkerPart, this.walkerChannel,
          channel(this.humieColors[this.walkerPart], this.walkerChannel) - 1);
      }
      if (this.tab === 'paint') this.setChannel(this.channel, channel(this.hex, this.channel) - 1);
    });
    kb.on('keydown-RIGHT', () => {
      if (this.tab === 'walker') {
        return this.setWalkerChannel(this.walkerPart, this.walkerChannel,
          channel(this.humieColors[this.walkerPart], this.walkerChannel) + 1);
      }
      if (this.tab === 'paint') this.setChannel(this.channel, channel(this.hex, this.channel) + 1);
    });
    kb.on('keydown-OPEN_BRACKET', () => this.step(-1));
    kb.on('keydown-CLOSE_BRACKET', () => this.step(1));
    kb.on('keydown-BACKSPACE', () => this.goBack());
    kb.on('keydown-TAB', () => this.cycleTab(1));
    kb.on('keydown-C', () => { if (this.tab !== 'walker') this.cycleColor(); });
    kb.on('keydown-T', () => this.cycleTrim());
    kb.on('keydown-R', () => {
      if (this.tab === 'paint') this.channel = 0;
      else if (this.tab === 'walker') this.walkerChannel = 0;
    });
    kb.on('keydown-G', () => {
      if (this.tab === 'paint') this.channel = 1;
      else if (this.tab === 'walker') this.walkerChannel = 1;
    });
    kb.on('keydown-B', () => {
      if (this.tab === 'paint') this.channel = 2;
      else if (this.tab === 'walker') this.walkerChannel = 2;
    });
    kb.on('keydown-W', () => {
      if (this.tab !== 'walker') return;
      this.walkerPart = this.walkerPart === 'torso' ? 'legs' : 'torso';
      this.renderTab();
    });
    kb.on('keydown-ENTER', () => this.build());
    kb.on('keydown-H', () => this.exploreOnFoot());
    kb.on('keydown-ESC', () => this.goBack());
    kb.on('keydown-X', () => this.pushChoke());
    kb.on('keydown-SPACE', () => {
      if (this.manualCranking) return this.engine.setCrankThrottle(true);
      if (this.engine.running) this.engine.setRev(true);
    });
    kb.on('keyup-SPACE', () => {
      this.engine.setRev(false);
      this.engine.setCrankThrottle(false);
    });
    kb.on('keydown-Y', () => {
      if (this.engine.running || this.manualCranking) return;
      this.engine.configure(this.variantForSound());
      if (!this.engine.beginCrank()) return;
      this.manualCranking = true;
      this.crankStart = this.time.now;
    });
    kb.on('keyup-Y', () => {
      if (!this.manualCranking) return;
      const held = (this.time.now - this.crankStart) / 1000;
      this.manualCranking = false;
      const result = this.engine.endCrank(this.engine.canCatch(held));
      if (result === 'caught') {
        this.startBtn.setLabel('STOP ENGINE');
        this.notice.show('Engine caught.');
      } else this.notice.show(result === 'flooded'
        ? 'Flooded — hold SPACE to clear, then crank again.'
        : 'Too short — hold Y to keep cranking.');
    });
  }

  update(time, delta) {
    const dt = delta / 1000;
    if (this.manualCranking
      && this.engine.canCatch((this.time.now - this.crankStart) / 1000)) {
      this.manualCranking = false;
      this.engine.endCrank(true);
      this.startBtn.setLabel('STOP ENGINE');
      this.notice.show('Engine caught.');
    }
    this.engine.update(dt);
    if (this.spinning) this.car.rotation += dt * 0.22;
    this.reflection.rotation = this.car.rotation;
    this.partSprites.forEach((img) => { img.rotation = this.car.rotation; });
    this.drawTacho();
  }
}

