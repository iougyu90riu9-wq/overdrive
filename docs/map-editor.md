# Visual map editor

Standalone browser app for **Overdrive closed Catmull-Rom track maps**.

## Run

```
python -m http.server 8123
```

Then open `http://localhost:8123/map-editor.html`. Any static server works; ES
modules need http, not `file://`. The app has no build step and uses no external
assets.

## What it edits

- Closed loops of `[x, y]` control points in world metres.
- **Catmull-Rom smoothing**: 24 samples per control point, matching
  `src/data/track.js`.
- **Closed circuit preview**: smoothed road ribbon, dashed control polygon,
  start/finish, eight checkpoint previews, start arrow.
- Track `id`, `name`, `width`, `drawRing`.
- First point is start/finish; direction is control-point order; the last point
  connects back to the first. Checkpoints are recomputed by arc length in
  Overdrive; the markers shown here are a preview.
- The map is not terrain/scenery/road-network editing; Overdrive's generated
  countryside/Europe maps are separate systems.

## Editing

| Input | Action |
|---|---|
| Drag control point | Move it. |
| Drag empty space | Pan. Space + drag or middle/right drag also pans. |
| Wheel | Zoom at cursor. |
| **Add point** / `A` | Insert halfway between selected point and next point. |
| Shift-click / Alt-click empty space | Insert at clicked location. |
| Double-click empty space | Insert at clicked location. |
| **Remove** / `Delete` | Remove selected point (minimum three). |
| Arrows | Nudge selected point; **Shift**... keyboard nudges are one grid/unit in this implementation. |
| **Snap points to grid** | Snap dragged/inserted points to `grid size`. |
| `F` | Fit view. `+` / `-` zoom. |
| `Ctrl`/`Cmd`+`Z`, `Ctrl`/`Cmd`+`Shift`+`Z`, `Ctrl`/`Cmd`+`Y` | Undo / redo. |
| `Ctrl`/`Cmd`+`S` | Export JSON (if validation passes). |

Undo history holds 100 snapshots. The current document is auto-saved to
`localStorage` key `od.mapEditor.document.v1`. **New** starts a blank custom
map; **Test Ring** loads the Overdrive Test Ring control points.

## Validation

Required: valid id slug, name, positive finite width, at least three finite
control points, no duplicated adjacent points, positive length. Malformed points
are reported. Self-intersecting loops are a **warning**, not a hard error; a
simple closed loop is recommended. `id` may contain lowercase letters, digits
and hyphens. `name` does not have to match `id`.

## Import / export

**Export JSON** downloads `<id>.json`; **Copy JSON** copies. **Import…** accepts
this app's JSON. Format emitted:

```json
{
  "id": "my-map",
  "name": "My Map",
  "width": 9,
  "drawRing": true,
  "control": [
    [150, 150],
    [210, 150],
    [210, 210],
    [150, 210]
  ]
}
```

This is the `control` form used by `TRACK_DEFS` in `src/data/track.js`. The
`id`/`name`/`width`/`drawRing` fields match the built-in track shape. No
checkpoints are saved; Overdrive derives eight checkpoints from the smoothed
centreline. No runtime `fetch` is added; registration is explicit.

## Use in Overdrive

`registerTrack(def, { replace = false } = {})` in `src/data/track.js` registers
an exported definition for the current page. It validates id, width, control
points and duplicates, preserves Catmull-Rom `control`, adds the id to
`TRACK_IDS`, clears any cached built track, and returns `id`. It does **not**
remove/unregister maps. Unknown ids still fall back to `ring` if you call
`buildTrack` without registering.

After starting or restarting `Drive`, select `trackId` (or `track` alias):

```js
game.scene.stop('Drive');
game.scene.start('Drive', { trackId: 'my-map' });
```

Inside the in-game developer console (Backtick), `js` has `registerTrack` in
scope and `game`, `drive`, `scene`. For an exported file served at
`/my-map.json`, first register:

```
js (async () => { const d = await (await fetch('/my-map.json')).json(); registerTrack(d); })()
```

Then restart separately:

```
js game.scene.stop('Drive'); game.scene.start('Drive', { trackId: 'my-map' })
```

Career event `track` fields take precedence over `trackId`. If `drawRing` is
true, `drawCircuit` paints/overlays the loop; custom tracks don't add physical
scenery or surface constraints beyond what `drawCircuit` renders/paints.

Rendering in Overdrive uses `world.track` if already painted, otherwise
`drawCircuit(track, { asphalt: !!track.drawRing })`; detailed track rendering
is included for custom `drawRing` tracks. The physical car surface must already
support where the custom loop is placed; this editor does not alter `world.js`
road/grass/surface generation. Choose locations/pavement carefully.

## Code

- `src/mapEditorModel.js` — document normalization, validation, Catmull-Rom
  sampling, checkpoint preview, length/bounds, output conversion.
- `src/mapEditorApp.js` — canvas UI, pan/zoom, snapping, editing, undo/redo,
  local persistence, import/export, keyboard/pointer.
- `map-editor.html` — standalone page + styles.
- `test/map-editor.mjs` — headless tests (`npm run map-editor`; note the repo
  script name runs tests, serving the app uses `npm run serve`).
