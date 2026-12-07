// Headless validation of the pause overlay's action model (no browser needed).
// Run: node test/pause.mjs
import { pauseActions } from '../src/ui/pauseActions.js';

const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };

const base = pauseActions();
check(base.length === 8, 'expected eight pause rows');
check(new Set(base.map((a) => a.id)).size === base.length, 'action ids are unique');
check(base[0].id === 'resume' && base[0].primary === true, 'RESUME is the primary first row');
check(base.at(-1).id === 'menu', 'returning to the save menu is the last row');
check(base.find((a) => a.id === 'traffic').label === 'TRAFFIC · ON', 'traffic reflects on state');
check(base.find((a) => a.id === 'weather').label === 'WEATHER · CLEAR', 'weather reflects the dry baseline');
check(base.find((a) => a.id === 'fps').label === 'FPS COUNTER · OFF', 'fps reflects off state');
check(pauseActions({ traffic: false, fps: true }).find((a) => a.id === 'traffic').label === 'TRAFFIC · OFF', 'traffic reflects off state');
check(pauseActions({ weather: 'hail' }).find((a) => a.id === 'weather').label === 'WEATHER · HAIL', 'weather reflects a storm');
check(pauseActions({ traffic: false, fps: true }).find((a) => a.id === 'fps').label === 'FPS COUNTER · ON', 'fps reflects on state');

// Sandbox has the build studio shortcut; career gets the physical garage.
check(base.find((a) => a.id === 'restart').label === 'RESTART RUN', 'free roam restarts the run');
check(pauseActions({ inEvent: true }).find((a) => a.id === 'restart').label === 'RESTART EVENT', 'an event restarts the event');
check(pauseActions().find((a) => a.id === 'garage').enabled === true, 'sandbox can return to the studio');
check(pauseActions().find((a) => a.id === 'place').enabled === false, 'sandbox has no career garage');
const careerRows = pauseActions({ career: true });
check(careerRows.find((a) => a.id === 'garage').enabled === false, 'career cannot return to the studio');
check(careerRows.find((a) => a.id === 'place').enabled === true, 'career returns to the physical garage');
check(!careerRows.some((a) => a.id === 'mode' || a.id === 'reset'), 'no mode switch or reset in the pause menu');
check(careerRows.filter((a) => a.enabled === false).map((a) => a.id).join(',') === 'garage',
  'exactly one locked row in career');

if (errors.length) {
  console.error('pause menu FAILED');
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
console.log(JSON.stringify({ ok: true, actions: base.length, checks: 15 }));
