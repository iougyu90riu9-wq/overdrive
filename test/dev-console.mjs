import { DevConsole, tokenize, formatValue } from '../src/DevConsole.js';
import { registerDevConsoleCommands } from '../src/devConsoleCommands.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('FAIL: ' + msg); } };
const eq = (a, b, msg) => ok(Object.is(a, b), `${msg}: got ${formatValue(a)}, want ${formatValue(b)}`);
const last = (c, kind = null) => {
  for (let i = c.lines.length - 1; i >= 0; i--) {
    if (!kind || c.lines[i].kind === kind) return c.lines[i].text;
  }
  return null;
};

// ---------- tokenizer ----------
{
  eq(JSON.stringify(tokenize('teleport 1 2')), JSON.stringify(['teleport', '1', '2']), 'simple tokens');
  eq(JSON.stringify(tokenize('echo "hello world"')), JSON.stringify(['echo', 'hello world']), 'double quotes');
  eq(JSON.stringify(tokenize("echo 'hello world'")), JSON.stringify(['echo', 'hello world']), 'single quotes');
  eq(JSON.stringify(tokenize('echo "a\\"b"')), JSON.stringify(['echo', 'a"b']), 'escaped quote inside quotes');
  eq(JSON.stringify(tokenize('echo a\\ b')), JSON.stringify(['echo', 'a b']), 'escaped space');
  eq(JSON.stringify(tokenize('echo ""')), JSON.stringify(['echo', '']), 'empty quoted token');
  eq(JSON.stringify(tokenize('   echo   a    b  ')), JSON.stringify(['echo', 'a', 'b']), 'whitespace');
  eq(JSON.stringify(tokenize('echo a\\n b')), JSON.stringify(['echo', 'a\n', 'b']), 'n escape converted; real newline then splits');
  let threw = false;
  try { tokenize('echo "unterminated'); } catch { threw = true; }
  ok(threw, 'unterminated quote throws');
}

// ---------- formatValue ----------
{
  eq(formatValue(undefined), 'undefined', 'undefined');
  eq(formatValue(null), 'null', 'null');
  eq(formatValue('hi'), 'hi', 'string passthrough');
  eq(formatValue(12), '12', 'number');
  eq(formatValue(true), 'true', 'bool');
  eq(formatValue({ a: 1 }), '{"a":1}', 'object json');
  const cyc = { a: 1 }; cyc.self = cyc;
  ok(formatValue(cyc).includes('[Circular]'), 'circular safe');
  eq(formatValue(1n), '1n', 'bigint');
}

// ---------- core registry ----------
{
  const c = new DevConsole();
  c.clear();
  ok(c.findCommand('help'), 'help built in');
  ok(c.findCommand('?'), 'help alias');
  ok(c.findCommand('CLEAR'), 'case insensitive');
  c.register('sample', { aliases: ['s'], usage: 'sample x', description: 'test', run: (args) => args.join('|') });
  ok(c.findCommand('s') === c.findCommand('sample'), 'alias resolves');
  let dup = false;
  try { c.register('sample', { run() {} }); } catch { dup = true; }
  ok(dup, 'duplicate name rejected');
  let badName = false;
  try { c.register('no spaces', { run() {} }); } catch { badName = true; }
  ok(badName, 'invalid name rejected');

  await c.exec('s hello world');
  eq(last(c, 'result'), 'hello|world', 'alias + tokenized args');
  await c.exec('sample "a b" c');
  eq(last(c, 'result'), 'a b|c', 'quoted args');

  await c.exec('nope');
  ok(last(c, 'error').includes('Unknown command'), 'unknown command error');
  await c.exec('nope'.replace('nope', 'sampel'));
  ok(last(c, 'error').includes('Did you mean sample'), 'suggestion');

  await c.exec('sample "unterminated');
  ok(last(c, 'error').includes('Unterminated'), 'tokenize error reported');

  await c.exec('echo hello "big world"');
  ok(c.lines.some((l) => l.text === 'hello big world'), 'echo prints args');
  await c.exec('echo hello big world');
  ok(c.lines.some((l) => l.text === 'hello big world'), 'echo words');
}

// errors + async
{
  const c = new DevConsole(); c.clear();
  c.register('boom', { run() { throw new Error('kaput'); } });
  const r = await c.exec('boom');
  eq(r.ok, false, 'error result');
  eq(last(c, 'error'), 'kaput', 'error printed');
  c.register('slow', { run: async (args) => `slept ${args[0]}` });
  await c.exec('slow 5');
  eq(last(c, 'result'), 'slept 5', 'async result');
}

// clear + history
{
  const c = new DevConsole(); c.clear();
  await c.exec('echo one');
  await c.exec('echo two');
  await c.exec('history');
  const hist = last(c, 'info') ?? last(c);
  ok(c.history.includes('echo one'), 'history recorded');
  ok(c.history.includes('echo two'), 'history recorded 2');
  await c.exec('clear');
  eq(c.lines.filter((l) => l.kind !== 'input').length >= 0, true, 'clear ok');
  // clear() itself prints '> clear' input line after wiping output; output lines are cleared.
  ok(!c.lines.some((l) => l.text.includes('echo one')), 'cleared output');
}

// ---------- game commands ----------
function fakeGame() {
  const calls = [];
  const drive = {
    car: { x: 1, y: 2, heading: Math.PI / 2, speed: 5, vx: 0, vy: 0 },
    hour: 12, dayCycle: true, weather: { mode: 'clear' },
    traffic: { enabled: true, count: 3 },
    autopilot: { enabled: false },
    fpsText: { visible: false, setVisible(v) { this.visible = v; } },
    setHour(v) { calls.push(['setHour', v]); this.hour = ((v % 24) + 24) % 24; return this.hour; },
    setDayCycle(v) { calls.push(['setDayCycle', v]); this.dayCycle = !!v; return this.dayCycle; },
    setWeather(m) { calls.push(['setWeather', m]); this.weather.mode = m; return m; },
    cycleWeather() { calls.push(['cycleWeather']); this.weather.mode = 'rain'; return 'rain'; },
    setTraffic(on, count) { calls.push(['setTraffic', on, count]); this.traffic.enabled = on; if (count !== undefined) this.traffic.count = count; },
    setAutopilot(on) { calls.push(['setAutopilot', on]); this.autopilot.enabled = on; return on; },
    teleport(x, y, h) { calls.push(['teleport', x, y, h]); Object.assign(this.car, { x, y, heading: h }); return { x, y, heading: h }; },
    reset() { calls.push(['reset']); },
  };
  const registry = new Map([['od.mode', 'career'], ['od.profile', { credits: 50 }]]);
  const game = {
    scene: { getScene(name) { return name === 'Drive' ? drive : null; }, scenes: [] },
    registry: { get(k) { return registry.get(k); }, set(k, v) { registry.set(k, v); } },
    loop: { actualFps: 59.94 },
  };
  return { game, drive, calls, registry };
}

{
  const { game, drive, calls } = fakeGame();
  const c = new DevConsole(); c.clear();
  registerDevConsoleCommands(c, game);

  await c.exec('hour 21');
  ok(calls.some((x) => x[0] === 'setHour' && x[1] === 21), 'hour set');
  await c.exec('hour');
  ok(last(c, 'result').startsWith('hour'), 'hour read');
  await c.exec('hour nope');
  ok(last(c, 'error').includes('must be a number'), 'hour validates number');
  await c.exec('hour 21');
  await c.exec('setHour 9');
  ok(calls.some((x) => x[0] === 'setHour' && x[1] === 9), 'setHour alias');

  await c.exec('daynight off');
  ok(calls.some((x) => x[0] === 'setDayCycle' && x[1] === false), 'daynight off');
  await c.exec('daynight toggle');
  ok(calls.at(-1)[0] === 'setDayCycle' && calls.at(-1)[1] === true, 'daynight toggle');

  await c.exec('weather rain');
  ok(calls.some((x) => x[0] === 'setWeather' && x[1] === 'rain'), 'weather rain');
  await c.exec('weather bogus');
  ok(last(c, 'error').includes('weather must be one of'), 'weather validation');
  await c.exec('weather cycle');
  ok(calls.some((x) => x[0] === 'cycleWeather'), 'weather cycle');
  await c.exec('weather');
  ok(last(c, 'result').startsWith('weather'), 'weather read');

  await c.exec('traffic off');
  ok(calls.some((x) => x[0] === 'setTraffic' && x[1] === false), 'traffic off');
  await c.exec('traffic on 6');
  const t = calls.findLast((x) => x[0] === 'setTraffic' && x[1] === true && x[2] === 6);
  ok(t, 'traffic on count');
  await c.exec('traffic on nope');
  ok(last(c, 'error').includes('count must be'), 'traffic count validation');
  await c.exec('traffic');
  ok(last(c, 'result').startsWith('traffic'), 'traffic read');

  await c.exec('autopilot on');
  ok(calls.some((x) => x[0] === 'setAutopilot' && x[1] === true), 'autopilot on');
  await c.exec('autopilot');
  ok(last(c, 'result') === 'autopilot on', 'autopilot read');
  await c.exec('autopilot wrong');
  ok(last(c, 'error').includes('must be on or off'), 'autopilot validation');

  await c.exec('teleport 100 200 90');
  const tp = calls.findLast((x) => x[0] === 'teleport');
  ok(tp, 'teleport called');
  eq(tp[1], 100, 'teleport x');
  eq(tp[2], 200, 'teleport y');
  ok(Math.abs(tp[3] - Math.PI / 2) < 1e-9, 'teleport heading degrees -> radians');
  await c.exec('tp 1 2');
  ok(Math.abs(calls.at(-1)[3] - Math.PI / 2) < 1e-9, 'tp keeps current heading; drive heading already pi/2');
  await c.exec('teleport 1');
  ok(last(c, 'error').includes('usage'), 'teleport arg count');
  await c.exec('teleport a b');
  ok(last(c, 'error').includes('must be a number'), 'teleport number validation');

  await c.exec('speed');
  ok(last(c, 'result').includes('18.0 km/h'), 'speed read kmh'); // 5 m/s
  await c.exec('speed 36');
  const cc = drive.car;
  ok(Math.abs(cc.vx) < 1e-9 && Math.abs(cc.vy - 10) < 1e-9, 'speed sets vx/vy along heading');
  await c.exec('speed nope');
  ok(last(c, 'error').includes('must be a number'), 'speed validation');

  await c.exec('reset');
  ok(calls.some((x) => x[0] === 'reset'), 'reset called');
  await c.exec('respawn');
  ok(calls.filter((x) => x[0] === 'reset').length === 2, 'respawn alias');

  await c.exec('pos');
  ok(last(c, 'result').includes('x='), 'pos output');
  await c.exec('scenes');
  ok(c.lines.some((l) => l.text.includes('(no scenes)') || l.text.includes('Drive')), 'scenes output');
  await c.exec('fps');
  ok(last(c, 'result').includes('59.9'), 'fps read');
  await c.exec('fps on');
  eq(drive.fpsText.visible, true, 'fps overlay on');
  await c.exec('fps toggle');
  eq(drive.fpsText.visible, false, 'fps toggle');

  await c.exec('money');
  eq(last(c, 'result'), 'money 50', 'money read');
  await c.exec('money 1234');
  eq(game.registry.get('od.profile').credits, 1234, 'money set');
  await c.exec('money -5');
  ok(last(c, 'error').includes('amount'), 'money non-negative');
  await c.exec('money nope');
  ok(last(c, 'error').includes('must be a number'), 'money number');
}

// money requires career + profile
{
  const { game } = fakeGame();
  game.registry.set('od.mode', 'sandbox');
  const c = new DevConsole(); c.clear();
  registerDevConsoleCommands(c, game);
  await c.exec('money');
  eq(last(c, 'result'), 'money 50', 'money reads in sandbox');
  await c.exec('money 999');
  ok(last(c, 'error').includes('CAREER'), 'money set needs career');
  eq(game.registry.get('od.profile').credits, 50, 'money unchanged in sandbox');
}

// drive not running
{
  const c = new DevConsole(); c.clear();
  registerDevConsoleCommands(c, { scene: { getScene: () => null }, registry: { get() {}, set() {} } });
  await c.exec('teleport 1 2');
  ok(last(c, 'error').includes('Drive scene is not running'), 'drive required');
}

// ---------- js ----------
{
  const { game, drive } = fakeGame();
  const c = new DevConsole(); c.clear();
  c.game = game;
  registerDevConsoleCommands(c, game);
  await c.exec('js 1 + 2');
  eq(last(c, 'result'), '3', 'js expression');
  await c.exec('js drive.car.x');
  eq(last(c, 'result'), '1', 'js drive in scope');
  await c.exec('js drive.car.x = 42; drive.car.x');
  eq(last(c, 'result'), '42', 'js statements');
  eq(drive.car.x, 42, 'js mutation applied');
  await c.exec('js game.scene.getScene("Drive").hour');
  eq(last(c, 'result'), '12', 'js game in scope');
  await c.exec('js (() => { throw new Error("nope"); })()');
  ok(last(c, 'error').includes('nope'), 'js error captured');
  await c.exec('js "a b"');
  eq(last(c, 'result'), 'a b', 'js string with space (raw args)');
  await c.exec('js');
  ok(last(c, 'error').includes('usage'), 'js needs code');
  await c.exec('eval 2 * 3');
  eq(last(c, 'result'), '6', 'eval alias');
}

console.log(fails === 0 ? 'dev console OK' : `${fails} failures`);
process.exit(fails ? 1 : 0);
