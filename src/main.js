import { PreloadScene } from './scenes/PreloadScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { ConfiguratorScene } from './scenes/ConfiguratorScene.js';
import { DriveScene } from './scenes/DriveScene.js';
import { PauseScene } from './scenes/PauseScene.js';
import { MapScene } from './scenes/MapScene.js';
import { ResultsScene } from './scenes/ResultsScene.js';
import { ShopScene } from './scenes/ShopScene.js';
import { devConsole } from './DevConsole.js';
import { registerDevConsoleCommands } from './devConsoleCommands.js';
import { registerTrack } from './data/track.js';
import { applyEuropeSource, snapshotEuropeSource } from './data/europeSource.js';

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

const game = new Phaser.Game(config);
window.game = game;

// In-game developer console (` toggles it; type `help`).
devConsole.game = game;
devConsole.mount();
registerDevConsoleCommands(devConsole, game);
window.devConsole = devConsole;
window.registerTrack = registerTrack; // custom tracks, e.g. from map-editor.html
window.applyEuropeSource = applyEuropeSource; // Europe shorelines/cities/roads/scenery, europe-editor.html
window.snapshotEuropeSource = snapshotEuropeSource; // current Europe source + generated scenery snapshot
