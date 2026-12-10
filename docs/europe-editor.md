# Europe map editor

Standalone visual editor for **Europe** in Overdrive. Unlike `map-editor.html`
(custom closed tracks), this editor patches the Europe base map.

```
python -m http.server 8123
```

Open `http://localhost:8123/europe-editor.html`. No build step.

## What can be edited

### Shorelines + country data

- **Country shoreline polygons** (`COUNTRIES[].pts`), implicitly closed.
- Add/remove shoreline points; insert point; move points; move whole country.
- Add/remove countries.
- Country `name`, `id`, `color`.
- Bounds are recalculated from shoreline points.
- Country shoreline affects `inCountry`, `countryAt`, `zoneAt`, rendered land,
  and land-vs-water surface queries. **Europe has no separate coastline
  heightfield; shoreline + terrain means shoreline polygons, not terrain.**

### Cities

- Add/remove cities.
- Move `x`, `y`.
- Edit `name`, `tier` (`0`, `1`, `2`).
- Cities are marks only in current Europe; no synthetic per-city rings/streets
  are generated. `CITY_STREETS`, if present in source snapshots, is not rendered.

### Roads

Current Europe has one rendered road source:

- **Real roads** (`REAL_ROADS`): `id`, `name`, `label` fields are preserved;
  edit `id`, `name`, `kind`, `surface`, `width`, and polyline `pts`.
- `FEATURE_ROADS` is exactly `REAL_ROADS` in current Europe.
- Add/remove roads; add/remove/move points; insert point.
- `FEATURE_ROADS`, `ROAD_SEGMENTS`, `segGrid`, `E_ROAD_LABELS` are derived and
  rebuilt. `JUNCTIONS` / `ROUNDABOUTS` are empty in current Europe runtime.
- Real-road `kind` includes `motorway`, `trunk`, `city`, `road`; `surface`
  chooses Overdrive surface where supported. Validate against `SURFACES` when
  applying custom values; unknown surfaces fall back to road in `surfaceAt`.

### Scenery

Rebuildable generated scenery layers:

- **Buildings**: `x`, `y`, `w`, `h`, `color`, `roof`, plus extra fields
  preserved; add/remove/move/resize. Walk-in `PLACES` are preserved and not
  edited/deleted as ordinary scenery; incoming `placeId` buildings are filtered.
- **Trees**: `x`, `y`, `r`, `kind` (`broad` / `conifer` where supported);
  add/remove/move.
- **Fields**: `x`, `y`, `w`, `h`, `tone`, `crop`, `rows`, `gap`;
  add/remove/move/resize.
- `hedges`, `poles`, `wires`, `reeds`, `haybales`, `landmarks`, `water` are
  accepted by `applyEuropeSource()` patches when arrays are supplied; the visual
  editor exposes the main generated scenery (`buildings`, `trees`, `fields`).
- Scenery collision (`collGrid`) is rebuilt; rendering restart rebuilds chunks.

## Controls

| Input | Action |
|---|---|
| Mode | Shorelines / Cities / Roads / Scenery. |
| Drag | Move selected object / point. Shoreline country drag on empty inside area moves whole country; road inside drag moves road. |
| Shift-drag / middle / right drag | Pan. Dragging empty space pans. |
| Wheel | Zoom. |
| Add | Add country/city/road/scenery. |
| Remove | Remove selected. Minimum shoreline points = 3; road minimum points = 2. |
| Add point | Shoreline/road point insertion. |
| Remove point | Shoreline/road point removal. |
| `A`, `Delete`, `F`, `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`, `Ctrl/Cmd+Y` | Add, remove, fit, undo/redo. |
| Layer checkboxes | Show/hide shorelines/cities/roads/scenery. |
| Inspector | Edit selected properties. |
| JSON | View generated source JSON. |
| Import / Export | JSON patch/snapshot; **Import expects complete-enough source; missing fields are filled only at `applyEuropeSource`, not all inspector rendering fields.** |
| Apply + restart | Run `applyEuropeSource(source)`, rebuild derived data + render in this app. |

## Source format

```json
{
  "format": "overdrive-europe-map",
  "version": 1,
  "map": "europe",
  "countries": [],
  "cities": [],
  "realRoads": [],
  "scenery": {
    "buildings": [],
    "trees": [],
    "fields": []
  }
}
```

`applyEuropeSource()` also accepts format `overdrive-map-source` from
`npm run map:source:export`, provided it contains `map: "europe"`. `roads` is an
alias for `realRoads`. `featureRoads` is derived and should not be patched
directly. Partial patches are supported: absent fields remain unchanged. Scenery
fields replace only scenery arrays supplied. If `scenery.buildings` is supplied,
current generated buildings are replaced; `PLACES` walk-in businesses are
re-added. Full snapshots include current scenery + `PLACES`, `featureRoads`,
`roads`, etc.

## Runtime API

```js
import { snapshotEuropeSource, applyEuropeSource } from './src/data/europeSource.js';

const edits = snapshotEuropeSource();
edits.countries[0].pts[0][0] += 100;
edits.cities[0].x += 500;
edits.realRoads.push({ id:'custom-road', kind:'road', surface:'road', width:8, pts:[[0,0],[100,0]] });
edits.scenery.trees.push({ x:1000, y:1000, r:1, kind:'broad' });

const result = applyEuropeSource(edits); // or a partial patch
```

Rebuild output includes counts for countries/cities/roads/features/scenery.
`window.applyEuropeSource` is exposed by `src/main.js`. Inside the in-game
developer console (Backtick), `js` has `applyEuropeSource` in scope.

### Apply in a separate game tab

Save an exported JSON file as `/my-europe-map.json` on the server, or paste a
JS object. Then in Overdrive, choose **EUROPE**, open Backtick console, run:

```
js (async () => { const d = await (await fetch('/my-europe-map.json')).json(); applyEuropeSource(d); })()
```

Restart Drive so rendered chunks/land/city labels/static scenery are recreated:

```
js game.scene.stop('Drive'); game.scene.start('Drive', { trackId: 'ring' })
```

Preserve current event/free-roam launch data if restarting inside an event;
`trackId` is only used for custom/free-roam track selection. Career event
`track` fields take precedence.

## Runtime rebuild details

`applyEuropeSource()` normalizes + validates numeric fields, shoreline arrays,
roads, scenery. It rebuilds `rebuildFeatureRoads`, `rebuildSegments`, `segGrid`,
road `FEATURE_ROADS`, `ROAD_SEGMENTS`, `E_ROAD_LABELS`;
recalculates `COUNTRIES[].bounds`; rebuilds cached `buildings`, `trees`,
`fields`, `landmarks`, `water`, `hedges`, `poles`, `wires`, `reeds`, `haybales`
when supplied; calls `rebuildEuropeCollision`; updates cached grid aliases.
Drive rendering needs scene restart; there is no hot re-render API in this
increment.

## Persistence / generated source

- App localStorage key `od.europeEditor.source.v1`.
- JSON export/import.
- `npm run map:source:export` read-only snapshot.
- **Not yet writing** `src/data/europeGeo.js`, `src/data/europeRoads.js`,
  `src/data/europeCityStreets.js`, or regenerating Natural Earth / OSM.
- No Countryside editing, no terrain heightfield, no shoreline imagery editing,
  no road unregistration issue; full terrain isn't implemented.
- No visual scenery types beyond generated buildings/trees/fields in this
  editor; extra arrays require API patch or future UI.
- Runtime edits are current-page only unless exported + applied again / source
  files updated.

Tests: `npm run europe-editor`; `node test/europe-editor.mjs`; `node test/europe.mjs`.
