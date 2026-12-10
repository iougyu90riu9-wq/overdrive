# Developer console

Overdrive has an in-game developer console rendered as a DOM overlay on top of
the Phaser canvas.

## Opening and closing

- Press **Backtick** (`` ` ``) to open the console.
- Press **Backtick** again or press **Escape** to close it.

While the console is open, the game's keyboard is disabled (`game.input.keyboard`
is suspended and held keys are released), so keystrokes go to the console input
only. Driving input is forced to neutral; a cranking starter is cancelled. The
simulation itself keeps running.

Console input supports:

- **Enter** — run the command.
- **Escape** / **Backtick** — close.
- **Up / Down** — recall history (persisted in `localStorage` as
  `od.devConsole.history.v1`; `history clear` erases it).
- **Tab** — complete command names (and aliases); repeated Tab cycles.
- **Ctrl+L** — clear output.
- **PageUp / PageDown** — scroll the log.

History also records commands from this session. Repeated consecutive duplicates
are not stored twice.

## Built-in commands

| Command | Usage | Notes |
|---|---|---|
| `help` | `help [command]` | List commands or show one command's usage. Aliases: `?`, `commands`. |
| `clear` | `clear` | Clear console output. |
| `echo` | `echo [text...]` | Print arguments. Quoted arguments are supported. |
| `history` | `history [clear]` | Show or clear command history. |

Arguments are split on whitespace. Single or double quotes group; `\` escapes
(`\"`, `\'`, `\\`, `\n`, `\t`, `\r`, `\ `...). Unterminated quotes are an error.

## Game commands

Commands operating on the `Drive` scene report `Drive scene is not running` when
no drive scene exists.

| Command | Usage | Notes |
|---|---|---|
| `pos` | `pos` | Print `x`, `y`, heading (degrees), speed (km/h). Aliases: `where`, `position`. |
| `teleport` | `teleport <x> <y> [heading-deg]` | Place the car at exact world `x`/`y`; optional heading in degrees; current heading is kept. Checkpoint/lap swept-hit state is cleared. Alias: `tp`. |
| `speed` | `speed [kmh]` | Print or set speed in km/h along current heading. |
| `reset` | `reset` | Reset to last checkpoint. Aliases: `respawn`, `r`. |
| `autopilot` | `autopilot [on\|off\|toggle]` | Show or set autopilot. Aliases: `ap`, `setAutopilot`. |
| `hour` | `hour [0-24]` | Print or set world clock hour; values wrap. Aliases: `setHour`, `time`. |
| `daynight` | `daynight [on\|off\|toggle]` | Show or set the day/night cycle. Aliases: `setDayCycle`, `dayCycle`. |
| `weather` | `weather [clear\|rain\|hail\|cycle]` | Print or set weather; `cycle` advances. Alias: `setWeather`. |
| `traffic` | `traffic [on\|off\|toggle] [count]` | Show or set AI traffic; optional `count` (0-500). Alias: `setTraffic`. |
| `money` | `money [amount]` | Print or set **CAREER** credits; `amount` is a whole number ≥ 0. Reading works in any loaded save; setting requires `od.mode === 'career'`. Alias: `credits`. |
| `fps` | `fps [on\|off\|toggle]` | Print current FPS, or show/hide the on-screen FPS counter. |
| `scenes` | `scenes` | List scenes with active/paused/sleeping/idle state. |
| `js` | `js <expression-or-statements...>` | Evaluate JavaScript and print the result. `game`, `drive`, `scene`, `Phaser`, `console`, `ctx` are in scope. Aliases: `eval`, `javascript`. |

Examples:

```
hour 21
weather rain
traffic on 8
teleport 0 0 90
speed 100
autopilot on
money 10000
js drive.car.speed * 3.6
js drive.setHour(12); drive.setWeather('clear')
js game.scene.getScene('Drive').setTraffic(false)
```

The `js` command receives the raw remainder of the line (it is not pre-tokenized);
only the command name itself is separated. `js` runs in page context with the
same access as a browser devtools console.

## Extending

The shared instance is exposed as `window.devConsole`. The Phaser game is
`window.game`. Register commands at runtime:

```js
window.devConsole.register('hello', {
  usage: 'hello [name]',
  description: 'Say hello.',
  aliases: ['hi'],
  run(args, ctx) {
    const name = args[0] ?? 'world';
    ctx.print(`hello ${name}`);   // or `return 'hello'`
  },
});
```

`run(args, ctx)` may be async. `args` are tokenized strings (or `[rest]` for
commands registered with `rawArgs: true`); `ctx.rest` holds the raw remainder,
`ctx.raw` the raw line. `ctx` also exposes `game`, `drive`, `scene`, `print`,
`printWarn`, `printError`, `clear`, `exec`, `register`, `unregister`,
`formatValue`. `ctx.print(text, kind)` kinds: `info`, `input`, `result`, `warn`,
`error`. Returned values other than `undefined` are printed as `result`;
thrown errors are caught and printed. `unregister(name)` removes a command.

Output keeps the last 500 lines; `clear` empties it. Output lines use
`textContent`, not HTML injection.

## Implementation

- `src/DevConsole.js` — console shell, command registry, tokenizer, output,
  history, keyboard handling; `tokenize`, `formatValue`, `DevConsole` exports.
- `src/devConsoleCommands.js` — game commands; `registerDevConsoleCommands`.
- `src/main.js` — mounts the console on `document.body`, sets `devConsole.game`,
  registers game commands.
- `src/scenes/DriveScene.js` — `teleport(x, y, heading)`; `readInput` /
  `walkInput` return neutral input while `devConsole.isOpen`.
- `test/dev-console.mjs` — headless tests (`npm run dev-console`).
