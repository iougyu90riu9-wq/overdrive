# Weather

Rain and hail are a small, self-contained system: a pure state model in
`src/data/weather.js`, one screen-space rendering layer and HUD readout in
`DriveScene`, a procedural bed in `src/audio/WeatherSound.js`, and an optional
speed factor on AI traffic. Nothing is baked into `SURFACES`, so all the
existing headless physics tests still see a dry world.

## Modes and ramping

`K` (or the pause row) cycles `clear -> rain -> hail -> clear`. The mode is
stored in the game registry as `od.weather` when a drive ends, like `od.hour`,
so the next drive starts under the same sky. The console hooks are:

```js
game.scene.getScene('Drive').setWeather('rain')  // or 'hail' / 'clear'
game.scene.getScene('Drive').cycleWeather()
```

Intensity moves at a fixed rate (`WEATHER_RAMP`, 2.4 s to cross its full
range) towards a target of 0 / 0.85 / 1. A mode change therefore fades the
sky, particle count, grip loss and audio in together instead of stepping.

## Physics

`weatherSurface(surface, state, out)` writes an effective surface into a
scratch object that the eight substeps of a frame reuse, so no per-frame
allocation is added:

- paved surfaces lose `0.30 * intensity` of `mu` in rain and
  `0.36 * intensity` in hail, and gain a little standing-water drag;
- grass, dirt, mud and water lose 40% as much, since they were loose already;
- `mu` has a floor of 0.08, `kind` and `grass` are preserved, and a `wet`
  flag drives the HUD suffix.

Because the wrapper sits immediately before `car.step`, it covers wheeled,
tracked and half-tracked vehicles and feeds the same surface to the tire
audio. The wet-weather tire compound in `src/data/tireCompounds.js` still gets
its `wetBonus` from the reduced `mu`.

Traffic does not use `surfaceAt`; instead `TrafficSystem.speedScale` scales
the baked path speed targets by `trafficCaution(state)` (down to about 0.85 in
hail), so the fleet leaves room for longer stops without re-planning curves.

## Rendering and audio

A screen-fixed rectangle adds an overcast veil independent of the day/night
grade, and a single `Graphics` pass draws from a fixed pool of 170 drops:
slanted streaks for rain, slower round stones for hail. Both live in screen
pixels and counter the camera zoom the same way the HUD does, so density is
unchanged between the stationary close-up and racing zoom. Hail impacts come
from the model's seeded cadence and add a small camera shake.

`overcastGrade(grade, state)` is applied to the day/night veil before it is
drawn. Clouds cancel the warm dawn/dusk grade in proportion to their warmth
and intensity, pulling it towards a flat cloud grey and thinning the veil, so
rain at 19:30 is overcast rather than orange. Blue nights and neutral noon are
left alone, and the clock label and headlight demand still come from the dry
grade — a dark, rainy dusk still switches the lights on. Clear weather returns
the original grade object untouched.

`WeatherSound` builds one looped noise buffer and three filtered beds (rain
hiss, hail band, low rumble) plus a short filtered noise click per impact.
It opens lazily on the first wet frame, follows master volume (but not
distance, being sky noise) and is released on scene shutdown.

## Tests

- `npm run weather` — ramps, mode cycle, grip/drag, traffic factor, veil and
  particle budgets, hail cadence and scene wiring.
- `npm run weather:audio` — graph size, lazy creation, valid automation and
  impact-click throttling against a mock `AudioContext`.
