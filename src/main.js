import { PreloadScene } from './scenes/PreloadScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { ConfiguratorScene } from './scenes/ConfiguratorScene.js';
import { DriveScene } from './scenes/DriveScene.js';
import { PauseScene } from './scenes/PauseScene.js';
import { MapScene } from './scenes/MapScene.js';
import { ResultsScene } from './scenes/ResultsScene.js';
import { ShopScene } from './scenes/ShopScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#0b0e13',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [PreloadScene, MenuScene, ConfiguratorScene, ShopScene, DriveScene, PauseScene, MapScene, ResultsScene],
};

window.game = new Phaser.Game(config);
