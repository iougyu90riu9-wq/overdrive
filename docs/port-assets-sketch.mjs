// Generates docs/port-assets.svg — concept art for the port sprites, drawn in
// the same monochrome top-down line-art style as the existing car/plane PNGs.
// Run: node docs/port-assets-sketch.mjs
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('docs/port-assets.svg');
const S = [];
const add = (s) => S.push(s);
const n = (v) => Number(v).toFixed(1);

add(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1520" viewBox="0 0 1200 1520">`);
add(`<defs>
  <style>
    .title { fill:#e3edf1; font:600 22px 'Segoe UI',Arial,sans-serif; letter-spacing:2px; }
    .sub { fill:#8fa8b5; font:12px 'Segoe UI',Arial,sans-serif; letter-spacing:.8px; }
    .panel { fill:#cddde5; font:600 15px 'Segoe UI',Arial,sans-serif; letter-spacing:2px; }
    .lab { fill:#b9ccd6; font:11px 'Segoe UI',Arial,sans-serif; letter-spacing:.6px; }
    .note { fill:#89a2ae; font:10px 'Segoe UI',Arial,sans-serif; }
    .art { stroke:#111820; stroke-width:2.2; fill:#f2f1ec; }
    .thin { stroke:#111820; stroke-width:1.2; fill:none; }
    .hatchline { stroke:#7b878b; stroke-width:1; fill:none; opacity:.75; }
    .leader { stroke:#6cb6cb; stroke-width:1.4; fill:none; }
    .hull { stroke:#111820; stroke-width:2.2; fill:#8a5a4a; }
    .deck { stroke:#111820; stroke-width:2.2; fill:#d3d0c3; }
    .hatch { stroke:#111820; stroke-width:2.2; fill:#b6b4ab; }
    .house { stroke:#111820; stroke-width:2.2; fill:#dedcd0; }
  </style>
  <pattern id="shade" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <rect width="8" height="8" fill="#e4e2db"/><path d="M0 0 V8" stroke="#9aa3a3" stroke-width="1.4" opacity=".7"/>
  </pattern>
  <pattern id="dark" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
    <rect width="7" height="7" fill="#c9c8c1"/><path d="M0 0 V7" stroke="#6b7476" stroke-width="1.6" opacity=".75"/>
  </pattern>
  <pattern id="rust" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <rect width="9" height="9" fill="#8a5a4a"/><path d="M0 0 V9" stroke="#653d32" stroke-width="1.6" opacity=".7"/>
  </pattern>
  <pattern id="deckShade" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <rect width="8" height="8" fill="#b6b4ab"/><path d="M0 0 V8" stroke="#85847b" stroke-width="1.3" opacity=".7"/>
  </pattern>
  <pattern id="houseShade" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
    <rect width="7" height="7" fill="#dedcd0"/><path d="M0 0 V7" stroke="#a09f96" stroke-width="1.3" opacity=".7"/>
  </pattern>
</defs>`);
add(`<rect width="1200" height="1520" fill="#0d1519"/>`);
add(`<text x="44" y="42" class="title">PORT ASSETS — LINE-ART CONCEPT</text>`);
add(`<text x="44" y="68" class="sub">Top-down sprites in the style of the existing car / plane PNGs · dark outlines + hatched shading · bulker tinted, container swatches shown</text>`);
add(`<line x1="40" y1="94" x2="1160" y2="94" stroke="#33454e" stroke-width="1"/>`);
add(`<text x="44" y="126" class="panel">01 · BULK CARRIER</text>`);
add(`<text x="736" y="126" class="panel">02 · CONTAINERS</text>`);
add(`<line x1="710" y1="110" x2="710" y2="1460" stroke="#33454e" stroke-width="1"/>`);

// ---------- 01: bulk carrier, top-down sprite ----------
const cx = 300, top = 170, bottom = 1170, hw = 62;
add(`<g transform="translate(0,0)">`);
// hull with rounded bow and near-square stern
add(`<path d="M ${cx} ${top} C ${cx + 42} ${top + 8} ${cx + hw} ${top + 52} ${cx + hw} ${top + 96} L ${cx + hw} ${bottom - 40} Q ${cx + hw} ${bottom} ${cx} ${bottom} Q ${cx - hw} ${bottom} ${cx - hw} ${bottom - 40} L ${cx - hw} ${top + 96} C ${cx - hw} ${top + 52} ${cx - 42} ${top + 8} ${cx} ${top} Z" fill="url(#rust)" stroke="#111820" stroke-width="2.2"/>`);
add(`<path d="M ${cx} ${top + 22} C ${cx + 31} ${top + 30} ${cx + hw - 12} ${top + 66} ${cx + hw - 12} ${top + 102} L ${cx + hw - 12} ${bottom - 46} Q ${cx + hw - 12} ${bottom - 22} ${cx} ${bottom - 22} Q ${cx - hw + 12} ${bottom - 22} ${cx - hw + 12} ${bottom - 46} L ${cx - hw + 12} ${top + 102} C ${cx - hw + 12} ${top + 66} ${cx - 31} ${top + 30} ${cx} ${top + 22} Z" fill="#d3d0c3" stroke="#111820" stroke-width="2.2"/>`);
// bulwark shading + railings
for (const side of [-1, 1]) {
  const x = cx + side * (hw - 7);
  add(`<path d="M ${x} ${top + 100} L ${x} ${bottom - 44}" stroke="url(#rust)" stroke-width="9"/>`);
  add(`<path class="thin" d="M ${x - side * 3} ${top + 116} L ${x - side * 3} ${bottom - 60}" stroke-dasharray="7 6"/>`);
}
// hatch covers with coamings and cross-hatching
const hatchTops = [300, 470, 640, 810];
for (const [i, hy] of hatchTops.entries()) {
  // 16 m covers on a 30 m deck leave ~7 m of clear driving lane each side.
  const x1 = cx - 33, x2 = cx + 33, y2 = hy + 120;
  add(`<rect class="hatch" x="${x1}" y="${hy}" width="${x2 - x1}" height="${y2 - hy}" rx="3"/>`);
  add(`<rect x="${x1 + 5}" y="${hy + 5}" width="${x2 - x1 - 10}" height="${y2 - hy - 10}" fill="url(#deckShade)" stroke="#85847b" stroke-width="1"/>`);
  for (let y = hy + 12; y < y2 - 8; y += 14) add(`<path class="hatchline" d="M ${x1 + 5} ${y} H ${x2 - 5}"/>`);
  add(`<path class="thin" d="M ${cx} ${hy + 5} V ${y2 - 5}"/>`);
  add(`<text x="${x1 + 8}" y="${hy + 18}" class="note">H${i + 1}</text>`);
}
// drivable lanes down both sides of the hatch block
for (const side of [-1, 1]) {
  const lx = cx + side * 50;
  add(`<path class="thin" d="M ${lx} ${top + 130} L ${lx} ${bottom - 170}" stroke="#6b7476" stroke-dasharray="9 7"/>`);
}
add(`<path class="leader" d="M ${cx + 50} ${hatchTops[1] + 80} H 620"/>`);
add(`<text x="628" y="${hatchTops[1] + 76}" class="lab">DRIVABLE LANE ~7 m</text>`);
// deckhouse / bridge at the stern
add(`<rect class="house" x="${cx - 42}" y="${bottom - 150}" width="84" height="92" rx="4"/>`);
add(`<rect x="${cx - 36}" y="${bottom - 144}" width="72" height="80" fill="url(#houseShade)" stroke="#9a988e" stroke-width="1"/>`);
for (let y = bottom - 136; y < bottom - 74; y += 12) {
  add(`<path class="thin" d="M ${cx - 34} ${y} H ${cx + 34}" stroke="#e8e7e0"/>`);
}
add(`<rect x="${cx - 30}" y="${bottom - 62}" width="60" height="8" fill="#111820"/>`);
// helipad on H1
add(`<circle cx="${cx}" cy="${hatchTops[0] + 60}" r="26" fill="#6f9a66" stroke="#111820" stroke-width="2.2"/>`);
add(`<circle cx="${cx}" cy="${hatchTops[0] + 60}" r="19" fill="none" stroke="#eef3e6" stroke-width="1.8" stroke-dasharray="3 4"/>`);
add(`<text x="${cx - 6}" y="${hatchTops[0] + 68}" fill="#f4f8ef" font-family="Arial" font-size="21">H</text>`);
// bollards along both rails
for (let y = top + 150; y < bottom - 180; y += 95) {
  for (const side of [-1, 1]) {
    add(`<rect x="${cx + side * (hw - 13) - 4}" y="${y}" width="8" height="9" fill="#c9a23f" stroke="#111820" stroke-width="1"/>`);
  }
}
// gangway attach point on the port side, level with H3
const gy = hatchTops[2] + 60;
add(`<circle cx="${cx - hw}" cy="${gy}" r="7" fill="#67d3ea" stroke="#0d1519" stroke-width="2"/>`);
add(`<path class="leader" d="M ${cx - hw - 8} ${gy} H 150"/>`);
add(`<text x="44" y="${gy - 6}" class="lab">GANGWAY (z 0 → 6.5 m)</text>`);
// bow / stern / dimensions
add(`<path class="leader" d="M ${cx + hw + 8} ${top + 60} H 640"/>`);
add(`<text x="648" y="${top + 64}" class="lab">BOW · rounded</text>`);
add(`<path class="leader" d="M ${cx + hw + 8} ${bottom - 96} H 620"/>`);
add(`<text x="628" y="${bottom - 92}" class="lab">STERN · deckhouse</text>`);
add(`<path class="leader" d="M ${cx + 33} ${hatchTops[1] + 40} H 620"/>`);
add(`<text x="628" y="${hatchTops[1] + 36}" class="lab">HATCH COVERS ×4</text>`);
add(`<path class="leader" d="M ${cx + 26} ${hatchTops[0] + 60} H 620"/>`);
add(`<text x="628" y="${hatchTops[0] + 58}" class="lab">HELIPAD</text>`);
add(`<path d="M ${cx - hw} ${bottom + 34} H ${cx + hw}" stroke="#6cb6cb" stroke-width="1.4" marker-start="url(#arr)" marker-end="url(#arr)"/>`);
add(`<text x="${cx - 30}" y="${bottom + 56}" class="lab">30 m beam</text>`);
add(`<path d="M ${cx - hw - 46} ${top} V ${bottom}" stroke="#6cb6cb" stroke-width="1.4"/>`);
add(`<text x="${cx - hw - 60}" y="${(top + bottom) / 2}" class="lab" transform="rotate(-90 ${cx - hw - 60} ${(top + bottom) / 2})">240 m length</text>`);
add(`<text x="44" y="1252" class="note">Source sprite: ~1200 × 150 px · in-game scale (240 m × 12 px/m) / 1200 ≈ 2.4×</text>`);
// side profile inset: freeboard + ramp
add(`<text x="44" y="1290" class="panel" font-size="13">SIDE PROFILE</text>`);
add(`<path d="M 60 1380 L 60 1340 Q 60 1320 84 1318 L 560 1318 Q 588 1320 588 1342 L 588 1380 Z" fill="url(#rust)" stroke="#111820" stroke-width="2.2"/>`);
add(`<path class="thin" d="M 60 1350 H 588" stroke-dasharray="6 5"/>`);
add(`<rect class="house" x="470" y="1288" width="86" height="30"/>`);
add(`<path d="M 40 1410 L 240 1336" stroke="#111820" stroke-width="4" fill="none"/>`);
add(`<path d="M 40 1410 L 240 1336" stroke="#67d3ea" stroke-width="1.6" stroke-dasharray="7 5" fill="none"/>`);
add(`<text x="60" y="1438" class="lab">QUAY z=0</text>`);
add(`<text x="252" y="1308" class="lab">DECK z=6.5 m</text>`);
add(`<text x="60" y="1462" class="note">Hull freeboard is drawn as a dark band; the gangway is a separate deck strip in the elevation system.</text>`);
add(`</g>`);

// ---------- 02: containers ----------
const bx = 748;
function container(x, y, w = 300, h = 58, fill = '#f2f1ec') {
  add(`<rect class="art" x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}"/>`);
  for (let px = x + 10; px < x + w - 12; px += 9) {
    add(`<path class="thin" d="M ${px} ${y + 5} V ${y + h - 5}" stroke="#8d989b"/>`);
  }
  add(`<path class="thin" d="M ${x + 4} ${y + 4} H ${x + w - 4} M ${x + 4} ${y + h - 4} H ${x + w - 4}"/>`);
  // door end with locking rods
  add(`<rect x="${x + w - 20}" y="${y + 5}" width="15" height="${h - 10}" fill="url(#dark)" stroke="#111820" stroke-width="1.2"/>`);
  add(`<path class="thin" d="M ${x + w - 15} ${y + 8} V ${y + h - 8}"/>`);
  // corner castings
  for (const [dx, dy] of [[0, 0], [w - 8, 0], [0, h - 8], [w - 8, h - 8]]) {
    add(`<rect x="${x + dx}" y="${y + dy}" width="8" height="8" fill="#111820"/>`);
  }
}
add(`<text x="${bx}" y="176" class="lab">TOP-DOWN · SINGLE 12.2 m CONTAINER</text>`);
container(bx, 190, 300, 58);
add(`<path d="M ${bx + 300} 262 H 1120" class="leader"/>`);
add(`<text x="${bx + 300}" y="278" class="lab">DOOR END (locking rods)</text>`);
add(`<text x="${bx}" y="336" class="lab">STACKED ROWS · line work repeats, offsets give depth</text>`);
for (let i = 0; i < 3; i++) {
  const y = 352 + i * 72;
  add(`<rect x="${bx + 5}" y="${y + 5}" width="300" height="58" fill="#0d1519" opacity=".55"/>`);
  container(bx, y, 300, 58, i % 2 ? '#e6e4dd' : '#f2f1ec');
}
add(`<path d="M ${bx + 140} 588 H ${bx + 140} V 620" class="leader"/>`);
add(`<text x="${bx}" y="652" class="lab">SIDE VIEW · two-high stack (2.6 m each)</text>`);
for (const y of [666, 722]) {
  add(`<rect class="art" x="${bx}" y="${y}" width="300" height="52"/>`);
  for (let px = bx + 9; px < bx + 296; px += 9) add(`<path class="thin" d="M ${px} ${y + 5} V ${y + 47}" stroke="#8d989b"/>`);
  add(`<rect x="${bx + 4}" y="${y + 4}" width="8" height="8" fill="#111820"/>`);
  add(`<rect x="${bx + 288}" y="${y + 4}" width="8" height="8" fill="#111820"/>`);
  add(`<rect x="${bx + 4}" y="${y + 40}" width="8" height="8" fill="#111820"/>`);
  add(`<rect x="${bx + 288}" y="${y + 40}" width="8" height="8" fill="#111820"/>`);
}
add(`<path d="M ${bx + 145} 718 V 724" stroke="#67d3ea" stroke-width="2"/>`);
add(`<text x="${bx + 158}" y="722" class="note">twistlocks</text>`);
add(`<text x="${bx}" y="822" class="lab">COLOUR SWATCHES (top-down tint)</text>`);
const colors = [['#3f6079', 'BLUE'], ['#8d4c46', 'RED'], ['#4a6b5e', 'GREEN'], ['#b39a5e', 'SAND'], ['#6a5b7a', 'VIOLET'], ['#8a8f96', 'GREY']];
colors.forEach(([c, label], i) => {
  const x = bx + (i % 3) * 140, y = 840 + Math.floor(i / 3) * 58;
  add(`<rect x="${x}" y="${y}" width="120" height="40" fill="${c}" stroke="#0d1519" stroke-width="2"/>`);
  add(`<text x="${x + 2}" y="${y + 56}" class="note">${label}</text>`);
});
add(`<text x="${bx}" y="1010" class="lab">STACK BLOCK IN THE PLAN</text>`);
add(`<rect x="${bx}" y="1028" width="300" height="190" fill="#202a2b" stroke="#8a9695" stroke-width="2"/>`);
let k = 0;
for (let row = 0; row < 4; row++) {
  for (let col = 0; col < 4; col++) {
    const x = bx + 8 + col * 73, y = 1036 + row * 45;
    add(`<rect x="${x}" y="${y}" width="67" height="39" fill="${colors[(k + row) % colors.length][0]}" stroke="#0d1519" stroke-width="1.2"/>`);
    add(`<path d="M ${x + 8} ${y + 4} V ${y + 35} M ${x + 20} ${y + 4} V ${y + 35} M ${x + 32} ${y + 4} V ${y + 35} M ${x + 44} ${y + 4} V ${y + 35} M ${x + 56} ${y + 4} V ${y + 35}" stroke="#0d1519" stroke-width=".7" opacity=".45"/>`);
    k++;
  }
}
add(`<text x="${bx}" y="1260" class="note">One block ≈ 115 × 72 m in the world; individual containers are drawn as tinted rects with 5 corrugation lines.</text>`);
add(`<text x="${bx}" y="1290" class="note">Shadows are offset 4–5 px to read as stacked boxes from the top-down camera.</text>`);
add(`<text x="44" y="1496" class="note">Final PNGs keep the dark line work: rust hull, pale deck and deckhouse, green helipad; container swatches are baked in alongside them.</text>`);
add(`<defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#6cb6cb"/></marker></defs>`);
add(`</svg>`);

fs.writeFileSync(OUT, S.join('\n') + '\n');
console.log(`Wrote ${OUT} (${S.length} SVG elements)`);
