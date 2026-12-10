import {
  MAP_FORMAT, MAP_VERSION, MIN_CONTROL_POINTS,
  clone, createDocument, normalizeDocument, validateDocument,
  smoothControl, closedLength, documentBounds, checkpointsFor, slugify, toOverdriveTrack,
} from './mapEditorModel.js';

const STORAGE_KEY = 'od.mapEditor.document.v1';
const $ = (id) => document.getElementById(id);

const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const logEl = $('messages');
const statsEl = $('stats');
const nameInput = $('name');
const idInput = $('id');
const widthInput = $('width');
const gridInput = $('grid-size');
const snapInput = $('snap');
const jsonOutput = $('json-output');

let doc = loadLocal() ?? createDocument();
let selected = 0;
let hovered = -1;
let undoStack = [];
let redoStack = [];
let view = { zoom: 3, panX: 40, panY: 40 };
let drag = null; // {kind:'point'|'pan', index, lastX, lastY}
let spaceDown = false;

// ---------- document / undo ----------

function cloneDoc(value = doc) { return clone(value); }

function pushUndo() {
  undoStack.push(cloneDoc());
  if (undoStack.length > 100) undoStack.shift();
  redoStack = [];
}

function replaceDocument(next, { undo = true } = {}) {
  if (undo) pushUndo();
  doc = normalizeDocument(next);
  selected = Math.max(0, Math.min(selected, doc.control.length - 1));
  hovered = -1;
  changed();
}

function changed() {
  syncInputs();
  render();
  persistLocal();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(cloneDoc());
  doc = undoStack.pop();
  selected = Math.max(0, Math.min(selected, doc.control.length - 1));
  changed();
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(cloneDoc());
  doc = redoStack.pop();
  selected = Math.max(0, Math.min(selected, doc.control.length - 1));
  changed();
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const clean = normalizeDocument(parsed);
    const check = validateDocument(clean);
    return check.ok ? clean : null;
  } catch { return null; }
}

function persistLocal() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(doc)); } catch { /* blocked */ }
}

function syncInputs() {
  nameInput.value = doc.name;
  idInput.value = doc.id;
  widthInput.value = String(doc.width);
  $('format-pill').textContent = `${MAP_FORMAT} v${MAP_VERSION}`;
  $('undo').disabled = undoStack.length === 0;
  $('redo').disabled = redoStack.length === 0;
  $('delete-point').disabled = doc.control.length <= MIN_CONTROL_POINTS;
}

// ---------- view ----------

function cssSize() {
  const rect = canvas.getBoundingClientRect();
  return { w: rect.width || 800, h: rect.height || 600 };
}

function resize() {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const { w, h } = cssSize();
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}

function worldToScreen(p) {
  return { x: p[0] * view.zoom + view.panX, y: p[1] * view.zoom + view.panY };
}

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left, sy = clientY - rect.top;
  return [(sx - view.panX) / view.zoom, (sy - view.panY) / view.zoom];
}

function snapValue(v) {
  if (!snapInput.checked) return v;
  const grid = Math.max(0.1, Number(gridInput.value) || 5);
  return Math.round(v / grid) * grid;
}

function snapPoint(p) { return [snapValue(p[0]), snapValue(p[1])]; }

function fitView() {
  const { w, h } = cssSize();
  const b = documentBounds(doc);
  const worldW = Math.max(1, b.maxX - b.minX), worldH = Math.max(1, b.maxY - b.minY);
  view.zoom = Math.max(0.02, Math.min(30, Math.min(w / worldW, h / worldH) * 0.94));
  view.panX = (w - worldW * view.zoom) / 2 - b.minX * view.zoom;
  view.panY = (h - worldH * view.zoom) / 2 - b.minY * view.zoom;
  render();
}

function zoomAt(clientX, clientY, factor) {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left, sy = clientY - rect.top;
  const before = screenToWorld(clientX, clientY);
  view.zoom = Math.max(0.02, Math.min(50, view.zoom * factor));
  view.panX = sx - before[0] * view.zoom;
  view.panY = sy - before[1] * view.zoom;
  render();
}

// ---------- rendering ----------

function render() {
  if (!ctx) return;
  const { w, h } = cssSize();
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0b0e13';
  ctx.fillRect(0, 0, w, h);
  drawGrid(w, h);
  const safeControl = doc.control.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  const sampled = safeControl.length >= MIN_CONTROL_POINTS ? smoothControl(safeControl) : safeControl;

  // Road ribbon + centreline + dashed control polygon.
  if (sampled.length > 1) {
    strokeWorldPolyline(sampled, Math.max(1, (Number(doc.width) || 9) * view.zoom), '#31404c', true);
    strokeWorldPolyline(sampled, 2, '#d8dee9', true);
  }
  if (doc.control.length > 1) {
    ctx.save();
    ctx.setLineDash([6, 5]);
    strokeWorldPolyline(doc.control, 1.25, '#5f7f99', true);
    ctx.restore();
  }

  // Checkpoint preview (rendered on sampled centreline).
  const checkpointPts = sampled.length > 1 ? checkpointsFor(sampled, 8) : [];
  for (let i = 0; i < checkpointPts.length; i++) {
    const s = worldToScreen(checkpointPts[i]);
    ctx.beginPath(); ctx.arc(s.x, s.y, i === 0 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? '#f1c40f' : '#9ccfd8';
    ctx.fill();
  }

  // Start arrow.
  if (sampled.length > 1) {
    const a = sampled[0], b = sampled[1] ?? sampled[0];
    const start = worldToScreen(a);
    const angle = Math.atan2((b[1] - a[1]) * view.zoom, (b[0] - a[0]) * view.zoom);
    ctx.save();
    ctx.translate(start.x, start.y); ctx.rotate(angle);
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(0, -5); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Control handles.
  for (let i = 0; i < doc.control.length; i++) {
    const p = doc.control[i];
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const s = worldToScreen(p);
    const isSelected = i === selected, isHovered = i === hovered;
    ctx.beginPath(); ctx.arc(s.x, s.y, isSelected ? 8 : isHovered ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? '#ffd166' : '#8fd3a6';
    ctx.strokeStyle = '#0b0e13'; ctx.lineWidth = 2;
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8dee9'; ctx.font = '11px ui-monospace, monospace';
    ctx.fillText(String(i + 1), s.x + 9, s.y - 8);
  }

  updateMessages(sampled);
}

function strokeWorldPolyline(pts, width, color, closed) {
  if (!pts.length) return;
  ctx.beginPath();
  const first = worldToScreen(pts[0]);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < pts.length; i++) {
    const s = worldToScreen(pts[i]);
    ctx.lineTo(s.x, s.y);
  }
  if (closed) ctx.closePath();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.stroke();
}

function drawGrid(w, h) {
  const grid = Math.max(0.1, Number(gridInput.value) || 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.055)'; ctx.lineWidth = 1;
  ctx.beginPath();
  const rect = canvas.getBoundingClientRect();
  const leftTop = screenToWorld(rect.left, rect.top);
  const rightTop = screenToWorld(rect.left + w, rect.top);
  const leftBottom = screenToWorld(rect.left, rect.top + h);
  const x0 = Math.floor(leftTop[0] / grid) * grid, x1 = Math.ceil(rightTop[0] / grid) * grid;
  const y0 = Math.floor(leftTop[1] / grid) * grid, y1 = Math.ceil(leftBottom[1] / grid) * grid;
  const maxLines = 300;
  let count = 0;
  for (let x = x0; x <= x1 && count < maxLines; x += grid, count++) {
    const sx = worldToScreen([x, 0]).x;
    ctx.moveTo(sx, 0); ctx.lineTo(sx, h);
  }
  count = 0;
  for (let y = y0; y <= y1 && count < maxLines; y += grid, count++) {
    const sy = worldToScreen([0, y]).y;
    ctx.moveTo(0, sy); ctx.lineTo(w, sy);
  }
  ctx.stroke();
}

function updateMessages(sampled) {
  const validation = validateDocument(doc);
  const lines = [];
  for (const e of validation.errors) lines.push(`ERROR  ${e}`);
  for (const w of validation.warnings) lines.push(`WARN   ${w}`);
  if (!lines.length) lines.push('OK     Document valid.');
  logEl.textContent = lines.join('\n');
  logEl.classList.toggle('has-errors', validation.errors.length > 0);
  logEl.classList.toggle('has-warnings', validation.errors.length === 0 && validation.warnings.length > 0);

  const length = sampled.length > 1 ? closedLength(sampled) : 0;
  const controlCount = doc.control.length;
  statsEl.innerHTML = '';
  const stat = (label, value) => {
    const d = document.createElement('div');
    const b = document.createElement('b'); b.textContent = String(value);
    const s = document.createElement('span'); s.textContent = label;
    d.append(b, s); statsEl.appendChild(d);
  };
  stat('control points', controlCount);
  stat('length', `${length.toFixed(1)} m`);
  stat('width', `${Number(doc.width || 0).toFixed(1)} m`);
  stat('checkpoints', 8);
  if (selected >= 0 && doc.control[selected]) {
    const [x, y] = doc.control[selected];
    stat('selected', `${Number(x).toFixed(1)}, ${Number(y).toFixed(1)}`);
  }

  // Keep the export preview in sync.
  jsonOutput.value = JSON.stringify(toOverdriveTrack(doc), null, 2);
}

// ---------- editing operations ----------

function pointAtScreen(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left, sy = clientY - rect.top;
  let best = -1, bestDist = 12;
  for (let i = 0; i < doc.control.length; i++) {
    const p = doc.control[i];
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const s = worldToScreen(p);
    const d = Math.hypot(sx - s.x, sy - s.y);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}

function insertPoint() {
  if (!doc.control.length) { pushUndo(); doc.control.push([0, 0]); changed(); return; }
  pushUndo();
  const i = Math.max(0, Math.min(selected, doc.control.length - 1));
  const a = doc.control[i], b = doc.control[(i + 1) % doc.control.length] ?? a;
  const p = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  doc.control.splice(i + 1, 0, p);
  selected = i + 1;
  changed();
}

function insertPointAt(world) {
  pushUndo();
  const i = Math.max(0, Math.min(selected, doc.control.length - 1));
  doc.control.splice(i + 1, 0, snapPoint(world));
  selected = i + 1;
  changed();
}

function deletePoint() {
  if (doc.control.length <= MIN_CONTROL_POINTS) return;
  pushUndo();
  doc.control.splice(selected, 1);
  selected = Math.max(0, Math.min(selected, doc.control.length - 1));
  changed();
}

function nudge(dx, dy, multiplier = 1) {
  if (!doc.control[selected]) return;
  pushUndo();
  const base = snapInput.checked ? Math.max(0.1, Number(gridInput.value) || 5) : 1;
  const amount = base * multiplier;
  doc.control[selected][0] += dx * amount;
  doc.control[selected][1] += dy * amount;
  changed();
}

// ---------- import / export ----------

function exportDocument() {
  const check = validateDocument(doc);
  if (!check.ok) {
    // Export anyway only if user insists? Keep valid output strict.
    logEl.textContent = 'ERROR  Fix validation errors before export.\n' + check.errors.join('\n');
    logEl.classList.add('has-errors');
    return;
  }
  const blob = new Blob([JSON.stringify(toOverdriveTrack(doc), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${doc.id || 'custom-map'}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

async function copyDocument() {
  const text = JSON.stringify(toOverdriveTrack(doc), null, 2);
  try { await navigator.clipboard.writeText(text); logEl.textContent = 'Copied JSON to clipboard.'; }
  catch { jsonOutput.select(); logEl.textContent = 'Clipboard blocked; JSON output selected.'; }
}

async function importFile(file) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const clean = normalizeDocument(parsed);
    const check = validateDocument(clean);
    if (!check.ok) throw new Error(check.errors.join('\n'));
    replaceDocument(clean);
    fitView();
    logEl.textContent = `Imported ${file.name}.`;
  } catch (err) {
    logEl.textContent = `ERROR  ${err.message}`;
    logEl.classList.add('has-errors');
  }
}

// ---------- pointer + keyboard ----------

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const wantsPan = e.button === 1 || e.button === 2 || spaceDown;
  if (wantsPan) {
    drag = { kind: 'pan', lastX: e.clientX, lastY: e.clientY };
    canvas.classList.add('panning');
    return;
  }
  if (e.button !== 0) return;
  const idx = pointAtScreen(e.clientX, e.clientY);
  if (idx >= 0) {
    pushUndo();
    selected = idx;
    drag = { kind: 'point', index: idx };
    changed();
  } else if (e.shiftKey || e.altKey) {
    insertPointAt(screenToWorld(e.clientX, e.clientY));
  } else {
    // Empty-space drag pans. Plain click just clears hover selection styling.
    drag = { kind: 'pan', lastX: e.clientX, lastY: e.clientY };
    canvas.classList.add('panning');
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (drag?.kind === 'pan') {
    const dx = e.clientX - drag.lastX, dy = e.clientY - drag.lastY;
    view.panX += dx; view.panY += dy;
    drag.lastX = e.clientX; drag.lastY = e.clientY;
    render(); return;
  }
  if (drag?.kind === 'point') {
    const p = screenToWorld(e.clientX, e.clientY);
    doc.control[drag.index] = snapInput.checked ? snapPoint(p) : p;
    render(); return;
  }
  const h = pointAtScreen(e.clientX, e.clientY);
  if (h !== hovered) { hovered = h; render(); }
});

canvas.addEventListener('pointerup', (e) => {
  if (drag?.kind === 'point') { persistLocal(); syncInputs(); render(); }
  try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  drag = null; canvas.classList.remove('panning');
});

canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('panning'); });

canvas.addEventListener('dblclick', (e) => {
  e.preventDefault();
  const idx = pointAtScreen(e.clientX, e.clientY);
  if (idx < 0) insertPointAt(screenToWorld(e.clientX, e.clientY));
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
}, { passive: false });

window.addEventListener('keydown', (e) => {
  const target = e.target;
  const typing = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
  if (e.key === ' ') { spaceDown = true; if (!typing) e.preventDefault(); }
  if (typing && e.key !== 'Escape') return;

  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
  if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); exportDocument(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deletePoint(); return; }
  if (e.key === 'a' && !mod) { e.preventDefault(); insertPoint(); return; }
  if (e.key === 'f' && !mod) { e.preventDefault(); fitView(); return; }
  if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(canvas.getBoundingClientRect().left + 100, canvas.getBoundingClientRect().top + 100, 1.15); return; }
  if (e.key === '-') { e.preventDefault(); zoomAt(canvas.getBoundingClientRect().left + 100, canvas.getBoundingClientRect().top + 100, 1 / 1.15); return; }
  const nudgeMultiplier = e.shiftKey ? 10 : 1;
  if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-1, 0, nudgeMultiplier); return; }
  if (e.key === 'ArrowRight') { e.preventDefault(); nudge(1, 0, nudgeMultiplier); return; }
  if (e.key === 'ArrowUp') { e.preventDefault(); nudge(0, -1, nudgeMultiplier); return; }
  if (e.key === 'ArrowDown') { e.preventDefault(); nudge(0, 1, nudgeMultiplier); return; }
});

window.addEventListener('keyup', (e) => { if (e.key === ' ') spaceDown = false; });

// ---------- toolbar ----------

$('new').addEventListener('click', () => {
  replaceDocument(createDocument({ id: 'custom-map', name: 'Custom Map', control: [[0, 0], [50, 0], [50, 50], [0, 50]] }));
  fitView();
});
$('load-ring').addEventListener('click', () => { replaceDocument(createDocument({ id: 'overdrive-test-ring', name: 'Overdrive Test Ring' })); fitView(); });
$('fit').addEventListener('click', fitView);
$('undo').addEventListener('click', undo);
$('redo').addEventListener('click', redo);
$('add-point').addEventListener('click', insertPoint);
$('delete-point').addEventListener('click', deletePoint);
$('export').addEventListener('click', exportDocument);
$('copy').addEventListener('click', copyDocument);
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (file) await importFile(file);
  e.target.value = '';
});

nameInput.addEventListener('change', () => { doc.name = nameInput.value.trim() || 'Custom Map'; changed(); });
nameInput.addEventListener('input', () => { doc.name = nameInput.value; render(); }); // no undo per keystroke
nameInput.addEventListener('focus', () => pushUndo());
nameInput.addEventListener('blur', () => changed());

idInput.addEventListener('change', () => { pushUndo(); doc.id = slugify(idInput.value); changed(); });
widthInput.addEventListener('change', () => {
  pushUndo();
  const n = Number(widthInput.value);
  doc.width = Number.isFinite(n) && n > 0 ? n : 9;
  changed();
});
gridInput.addEventListener('input', render);
snapInput.addEventListener('change', render);
$('show-json').addEventListener('click', () => {
  const panel = $('json-panel');
  panel.classList.toggle('hidden');
});

// ---------- boot ----------

syncInputs();
resize();
fitView();
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(canvas.parentElement ?? canvas);
else window.addEventListener('resize', resize);

// Expose a small debug hook, like the main game does.
window.mapEditor = { doc: () => cloneDoc(), render, fitView, undo, redo, exec: (fn) => fn(doc) };
