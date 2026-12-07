// Career's three physical shops. They reuse the build studio's panels and
// rules, but each is a separate front end with its own name, tab set and
// wallet header — walking into the dealership is not the same screen as
// walking into the garage. Sandbox still uses the single build studio.

import { ConfiguratorScene } from './ConfiguratorScene.js';
import { MODELS, findModelPath } from '../data/cars.js';
import { spawnPoseFor } from '../data/places.js';
import { text, COLOR, SIZE } from '../ui/primitives.js';
import { LAYOUT } from '../ui/tokens.js';

const SHOP_TABS = {
  garage: ['overview', 'paint', 'build', 'events', 'projects'],
  customs: ['engine', 'tuning', 'tires', 'performance'],
  dealer: ['dealer'],
  jobs: ['overview', 'jobs'],
  'port-office': ['overview', 'jobs'],
  'airfield-desk': ['overview', 'jobs'],
};

const SHOP_META = {
  garage: { title: 'HOME GARAGE', hint: 'YOUR CAR · BUILDS, PAINT AND THE EVENT BOOK' },
  customs: { title: 'CUSTOMS SHOP', hint: 'ENGINE SWAPS, BOLT-ONS AND PERFORMANCE PARTS' },
  dealer: { title: 'DEALERSHIP', hint: 'EARN CASH, THEN BUY THE MACHINE YOU WANT' },
  jobs: { title: 'JOB BOARD', hint: 'HIRE HAULS · PAID BY THE JOB, NOT BY A MEDAL' },
  'port-office': { title: 'PORT OFFICE', hint: 'YARD DISPATCH · OUTBOUND HAULS ONLY' },
  'airfield-desk': { title: 'AIRFIELD DESK', hint: 'GROUND DESK · RUNS OUT TO THE COUNTRYSIDE' },
};

export class ShopScene extends ConfiguratorScene {
  constructor() { super('Shop'); }

  init(data) {
    super.init(data);
    this.shop = SHOP_TABS[data?.shop] ? data.shop : 'garage';
    this.entryPlace = this.shop;
    this.returnPose = data?.returnPose ?? null;
    // The dealership exists to sell unowned cars; the other two career shops
    // only work on machinery the player already has.
    this.lockUnowned = this.career && this.shop !== 'dealer';
    // A fresh career save owns only the starter; don't open the shop parked on
    // an unaffordable car the player cannot actually drive out.
    const profile = this.registry.get('od.profile');
    if (profile?.owned?.length && !profile.owned.includes(MODELS[this.variantIndex]?.id)) {
      const owned = MODELS.findIndex((v) => v.id === profile.owned[0]);
      if (owned >= 0) this.variantIndex = owned;
      const path = findModelPath(this.variantIndex, this.tree);
      this.path = path
        ? { country: path.country, brand: path.brand, model: path.model }
        : { country: null, brand: null, model: null };
      this.level = path ? 'variant' : 'country';
      this.selectEntryFor(this.variantIndex);
      this.cursor = Math.max(0, this.visibleEntries.indexOf(MODELS[this.variantIndex]));
    }
  }

  get tabs() {
    return super.tabs.filter((t) => SHOP_TABS[this.shop].includes(t.id));
  }

  drawChrome() {
    const g = this.add.graphics();
    g.fillStyle(COLOR.raised.n, 1);
    g.fillRect(0, 0, LAYOUT.W, LAYOUT.headerH);
    g.lineStyle(1, COLOR.accent.n, 0.55);
    g.lineBetween(0, LAYOUT.headerH - 1, LAYOUT.W, LAYOUT.headerH - 1);
    text(this, 32, 16, 'OVERDRIVE', {
      size: SIZE.display, color: COLOR.accent.css, fontStyle: 'bold',
    });
    text(this, 204, 44, '/  ' + SHOP_META[this.shop].title, {
      size: SIZE.sm, color: COLOR.muted.css,
    });
    text(this, LAYOUT.W - 32, 22,
      'CAREER · €' + (this.careerProfile?.credits ?? 0).toLocaleString(), {
      size: SIZE.xs, color: COLOR.good.css,
    }).setOrigin(1, 0);
    this.statusText = text(this, LAYOUT.W - 32, 42, '', {
      size: SIZE.xs, color: COLOR.text.css, font: 'Consolas, monospace',
    }).setOrigin(1, 0);
  }

  refreshFooterHints() {
    this.hintText?.setText(SHOP_META[this.shop].hint);
  }

  // Driving out of a career shop starts outside that shop. LEAVE SHOP already
  // carries a returnPose, and events start on the ring/at the pickup, so those
  // keep their own pose.
  launch(onFoot, extra = {}) {
    const pose = !extra.returnPose && !extra.event && !extra.job ? spawnPoseFor(this.shop) : null;
    return super.launch(onFoot, pose ? { ...extra, spawnPose: pose } : extra);
  }
}
