// Game-specific commands for the in-game developer console.
//
// Registered by main.js against the shared DevConsole singleton. Every command
// throws a readable Error when it can't do its job; DevConsole catches it and
// prints `error: message`-style output. (DevConsole prints just the message.)

import { formatValue } from './DevConsole.js';
import { WEATHER_MODES } from './data/weather.js';
import { saveProfile as saveCareerProfile } from './data/career.js';
import { registerTrack } from './data/track.js';
import { applyEuropeSource, snapshotEuropeSource } from './data/europeSource.js';

const DEG = Math.PI / 180;

function requireDrive(game) {
  const drive = game?.scene?.getScene?.('Drive');
  if (!drive?.car) throw new Error('Drive scene is not running');
  return drive;
}

function num(value, name) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number, got '${value}'`);
  return n;
}

function int(value, name, { min = -Infinity, max = Infinity } = {}) {
  const n = num(value, name);
  if (!Number.isInteger(n)) throw new Error(`${name} must be a whole number, got '${value}'`);
  if (n < min || n > max) throw new Error(`${name} must be between ${min} and ${max}`);
  return n;
}

function bool(value, name) {
  const s = String(value).trim().toLowerCase();
  if (['on', 'true', '1', 'yes', 'y'].includes(s)) return true;
  if (['off', 'false', '0', 'no', 'n'].includes(s)) return false;
  throw new Error(`${name} must be on or off, got '${value}'`);
}

function onOff(args, current, name, apply, currentFn) {
  if (!args.length) return `${name} ${currentFn ? currentFn() : (current ? 'on' : 'off')}`;
  let on;
  if (String(args[0]).toLowerCase() === 'toggle') on = !current;
  else on = bool(args[0], name);
  apply(on);
  return `${name} ${on ? 'on' : 'off'}`;
}

function kmh(mps) { return (mps * 3.6); }
function fmt(n, digits = 2) { return Number.isFinite(n) ? n.toFixed(digits) : String(n); }

function sceneKey(scene) {
  return scene.sys?.settings?.key ?? scene.key ?? scene.constructor?.name ?? '(scene)';
}

export function registerDevConsoleCommands(devConsole, game) {
  const register = (name, spec) => devConsole.register(name, spec);
  if (!devConsole.game) devConsole.game = game;

  // ---------- inspection ----------

  register('pos', {
    usage: 'pos',
    description: 'Print car position, heading and speed.',
    aliases: ['where', 'position'],
    run: () => {
      const drive = requireDrive(game);
      const c = drive.car;
      const headingDeg = ((c.heading * 180 / Math.PI) % 360 + 360) % 360;
      return `x=${fmt(c.x)} y=${fmt(c.y)} heading=${fmt(headingDeg, 1)}° speed=${fmt(kmh(c.speed ?? 0), 1)} km/h`;
    },
  });

  register('scenes', {
    usage: 'scenes',
    description: 'List scenes and whether they are active/paused.',
    run: (_args, ctx) => {
      const scenes = game?.scene?.scenes ?? [];
      const lines = scenes.map((s) => {
        let active = false, paused = false, sleeping = false;
        try { active = !!s.scene?.isActive(); } catch { /* ignore */ }
        try { paused = !!s.scene?.isPaused(); } catch { /* ignore */ }
        try { sleeping = !!s.scene?.isSleeping(); } catch { /* ignore */ }
        const state = active ? 'active' : paused ? 'paused' : sleeping ? 'sleeping' : 'idle';
        return `  ${sceneKey(s)}  ${state}`;
      });
      ctx.print(lines.length ? lines.join('\n') : '(no scenes)');
    },
  });

  register('fps', {
    usage: 'fps [on|off|toggle]',
    description: 'Print current FPS, or show/hide the on-screen FPS counter.',
    run: (args) => {
      if (!args.length) {
        const actual = Number(game?.loop?.actualFps ?? 0);
        return `fps ${fmt(actual, 1)}`;
      }
      const drive = requireDrive(game);
      const current = !!drive.fpsText?.visible;
      const s = String(args[0]).toLowerCase();
      const on = s === 'toggle' ? !current : bool(args[0], 'fps');
      drive.fpsText?.setVisible(on);
      return `fps overlay ${on ? 'on' : 'off'}`;
    },
  });

  // ---------- vehicle ----------

  register('teleport', {
    usage: 'teleport <x> <y> [heading-deg]',
    description: 'Place the car at world x/y; optional heading in degrees.',
    aliases: ['tp'],
    run: (args) => {
      const drive = requireDrive(game);
      if (args.length < 2) throw new Error('usage: teleport <x> <y> [heading-deg]');
      const x = num(args[0], 'x');
      const y = num(args[1], 'y');
      const currentHeadingDeg = (drive.car.heading ?? 0) * 180 / Math.PI;
      const headingDeg = args[2] === undefined ? currentHeadingDeg : num(args[2], 'heading-deg');
      const heading = headingDeg * DEG;
      drive.teleport(x, y, heading);
      return `teleported to x=${fmt(drive.car.x)} y=${fmt(drive.car.y)} heading=${fmt(headingDeg, 1)}°`;
    },
  });

  register('speed', {
    usage: 'speed [kmh]',
    description: 'Print or set speed in km/h along current heading.',
    run: (args) => {
      const drive = requireDrive(game);
      const c = drive.car;
      if (!args.length) return `speed ${fmt(kmh(c.speed ?? 0), 1)} km/h`;
      const kmhValue = num(args[0], 'kmh');
      const mps = kmhValue / 3.6;
      const h = c.heading ?? 0;
      c.vx = Math.cos(h) * mps;
      c.vy = Math.sin(h) * mps;
      c.speed = Math.abs(mps);
      return `speed ${fmt(kmhValue, 1)} km/h`;
    },
  });

  register('reset', {
    usage: 'reset',
    description: 'Reset the car to the last checkpoint.',
    aliases: ['respawn', 'r'],
    run: () => {
      const drive = requireDrive(game);
      drive.reset();
      return 'reset to last checkpoint';
    },
  });

  register('autopilot', {
    usage: 'autopilot [on|off|toggle]',
    description: 'Show or set the autopilot.',
    aliases: ['ap', 'setAutopilot'],
    run: (args) => {
      const drive = requireDrive(game);
      const current = !!drive.autopilot?.enabled;
      return onOff(args, current, 'autopilot',
        (on) => drive.setAutopilot(on));
    },
  });

  // ---------- world ----------

  register('hour', {
    usage: 'hour [0-24]',
    description: 'Print or set the world clock hour.',
    aliases: ['setHour', 'time'],
    run: (args) => {
      const drive = requireDrive(game);
      if (!args.length) return `hour ${fmt(Number(drive.hour ?? 0), 2)}`;
      const hour = num(args[0], 'hour');
      const result = drive.setHour(hour);
      return `hour ${fmt(Number(result ?? hour), 2)}`;
    },
  });

  register('daynight', {
    usage: 'daynight [on|off|toggle]',
    description: 'Show or set the day/night cycle.',
    aliases: ['setDayCycle', 'dayCycle'],
    run: (args) => {
      const drive = requireDrive(game);
      const current = !!drive.dayCycle;
      return onOff(args, current, 'daynight',
        (on) => drive.setDayCycle(on));
    },
  });

  register('weather', {
    usage: `weather [${[...WEATHER_MODES, 'cycle'].join('|')}]`,
    description: 'Print or set weather; `weather cycle` advances.',
    aliases: ['setWeather'],
    complete: () => [...WEATHER_MODES, 'cycle'],
    run: (args) => {
      const drive = requireDrive(game);
      const current = drive.weather?.mode ?? 'clear';
      if (!args.length) return `weather ${current}`;
      const mode = String(args[0]).toLowerCase();
      if (mode === 'cycle') {
        const result = drive.cycleWeather();
        return `weather ${result ?? drive.weather?.mode ?? 'clear'}`;
      }
      if (!WEATHER_MODES.includes(mode)) {
        throw new Error(`weather must be one of ${WEATHER_MODES.join(', ')} (or cycle); got '${args[0]}'`);
      }
      const result = drive.setWeather(mode);
      return `weather ${result ?? mode}`;
    },
  });

  register('traffic', {
    usage: 'traffic [on|off|toggle] [count]',
    description: 'Show or set AI traffic; optional vehicle count.',
    aliases: ['setTraffic'],
    run: (args) => {
      const drive = requireDrive(game);
      const traffic = drive.traffic;
      const current = !!traffic?.enabled;
      if (!args.length) {
        return `traffic ${current ? 'on' : 'off'} count ${traffic?.count ?? 0}`;
      }
      let on;
      if (String(args[0]).toLowerCase() === 'toggle') on = !current;
      else on = bool(args[0], 'traffic');
      let count;
      if (args[1] !== undefined) count = int(args[1], 'count', { min: 0, max: 500 });
      drive.setTraffic(on, count);
      const shownCount = traffic?.count ?? count ?? 0;
      return `traffic ${on ? 'on' : 'off'} count ${shownCount}`;
    },
  });

  // ---------- career ----------

  register('money', {
    usage: 'money [amount]',
    description: 'Print or set career credits (CAREER saves).',
    aliases: ['credits'],
    run: (args) => {
      const profile = game?.registry?.get?.('od.profile');
      if (!profile) throw new Error('No profile loaded');
      if (!args.length) return `money ${profile.credits ?? 0}`;
      const career = game.registry.get('od.mode') === 'career';
      if (!career) throw new Error('money [amount] requires a CAREER save');
      const amount = int(args[0], 'amount', { min: 0 });
      profile.credits = amount;
      game.registry.set('od.profile', profile);
      saveCareerProfile(profile);
      return `money ${amount}`;
    },
  });

  // ---------- raw JavaScript ----------

  register('js', {
    usage: 'js <expression-or-statements...>',
    description: 'Evaluate JavaScript. `game`, `drive`, `scene`, `Phaser`, `registerTrack`, `applyEuropeSource`, `snapshotEuropeSource` are in scope.',
    aliases: ['eval', 'javascript'],
    rawArgs: true,
    run: async (_args, ctx) => {
      const code = ctx.rest ?? _args[0] ?? '';
      if (!code.trim()) throw new Error('usage: js <expression-or-statements...>');
      const drive = ctx.drive;
      const scene = drive;
      const fn = new Function(
        'game', 'drive', 'scene', 'console', 'Phaser', 'ctx', 'registerTrack', 'applyEuropeSource', 'snapshotEuropeSource',
        'return eval(ctx.rest);',
      );
      const result = await fn(
        ctx.game, drive, scene, console, globalThis.Phaser, { ...ctx, rest: code },
        registerTrack, applyEuropeSource, snapshotEuropeSource,
      );
      ctx.print(formatValue(result), 'result');
    },
  });

  return devConsole;
}
