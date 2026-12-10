import { snapshotEuropeSource, applyEuropeSource, EUROPE_SOURCE_FORMAT, EUROPE_SOURCE_VERSION } from './data/europeSource.js';

const $ = (id) => document.getElementById(id);
const canvas = $('canvas'); const ctx = canvas.getContext('2d');
const clone = (v) => JSON.parse(JSON.stringify(v));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STORAGE_KEY = 'od.europeEditor.source.v1';
// Editable generated-scenery layers in Europe.

let source = loadLocal() ?? snapshotSource();
let mode = 'shoreline';
// Real roads are the only road source in current Europe.
let sceneryType = 'buildings';
let selected = null; // {index, pointIndex?}
let hovered = null;
let view = { zoom: 0.002, panX: 0, panY: 0 };
let drag = null;
let spaceDown = false;
let undoStack = [], redoStack = [];

function snapshotSource() {
  const s = snapshotEuropeSource();
  s.format = EUROPE_SOURCE_FORMAT; s.version = EUROPE_SOURCE_VERSION; s.map = 'europe';
  return s;
}

function loadLocal() {
  try { const raw = localStorage.getItem(STORAGE_KEY); if (!raw) return null; const s=JSON.parse(raw); if (!s.countries) return null; return s; } catch { return null; }
}
function persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(source)); } catch { /* blocked */ } }
function pushUndo() { undoStack.push(clone(source)); if (undoStack.length > 30) undoStack.shift(); redoStack=[]; updateButtons(); }
function undo() { if (!undoStack.length) return; redoStack.push(clone(source)); source=undoStack.pop(); selected=null; changed(); }
function redo() { if (!redoStack.length) return; undoStack.push(clone(source)); source=redoStack.pop(); selected=null; changed(); }
function changed() { persist(); render(); renderInspector(); updateButtons(); syncJson(); }
function updateButtons() { $('undo').disabled=!undoStack.length; $('redo').disabled=!redoStack.length; }
function reset() { pushUndo(); source=snapshotSource(); selected=null; changed(); fitView(); }

function cssSize() { const r=canvas.getBoundingClientRect(); return { w:r.width||800, h:r.height||600 }; }
function resize() { const dpr=window.devicePixelRatio||1; const {w,h}=cssSize(); canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr); ctx.setTransform(dpr,0,0,dpr,0,0); render(); }
function screenToWorld(cx,cy) { const r=canvas.getBoundingClientRect(); const x=cx-r.left,y=cy-r.top; return [(x-view.panX)/view.zoom,(y-view.panY)/view.zoom]; }
function worldToScreen(p) { return { x:p[0]*view.zoom+view.panX, y:p[1]*view.zoom+view.panY }; }
function screenPoint(p) { return worldToScreen(p); }
function currentRoads() { return source.realRoads ?? []; }

function allBounds() {
  let minX=-50000,minY=-30000,maxX=50000,maxY=30000;
  return {minX,minY,maxX,maxY};
}
function fitView() { const {w,h}=cssSize(); const b=allBounds(); const z=Math.min(w/(b.maxX-b.minX),h/(b.maxY-b.minY))*0.94; view.zoom=z; view.panX=(w-(b.maxX-b.minX)*z)/2-b.minX*z; view.panY=(h-(b.maxY-b.minY)*z)/2-b.minY*z; render(); }
function zoomAt(cx,cy,factor) { const r=canvas.getBoundingClientRect(); const sx=cx-r.left,sy=cy-r.top; const before=screenToWorld(cx,cy); view.zoom=clamp(view.zoom*factor,1e-5,1); view.panX=sx-before[0]*view.zoom; view.panY=sy-before[1]*view.zoom; render(); }

function inViewport(minX,minY,maxX,maxY) { const {w,h}=cssSize(); const p1=worldToScreen([minX,minY]),p2=worldToScreen([maxX,maxY]); const loX=Math.min(p1.x,p2.x),hiX=Math.max(p1.x,p2.x),loY=Math.min(p1.y,p2.y),hiY=Math.max(p1.y,p2.y); return hiX>=0&&loX<=w&&hiY>=0&&loY<=h; }

function render() {
  if (!ctx) return; const {w,h}=cssSize(); ctx.clearRect(0,0,w,h); ctx.fillStyle='#0b0e13'; ctx.fillRect(0,0,w,h); drawGrid(w,h);
  const layers={ shorelines:$('layer-shorelines').checked,cities:$('layer-cities').checked,roads:$('layer-roads').checked,scenery:$('layer-scenery').checked };
  // Countries / shorelines.
  if (layers.shorelines) for (let i=0;i<source.countries.length;i++) renderCountry(source.countries[i],i,mode==='shoreline'&&selected?.index===i);
  // Roads.
  if (layers.roads) {
    renderRoadSet(source.realRoads??[], mode==='road'?selected?.index:-1, '#9f9370', 1.5);
  }
  // Scenery.
  if (layers.scenery) renderScenery();
  // Cities.
  if (layers.cities) for (let i=0;i<source.cities.length;i++) renderCity(source.cities[i],i,mode==='city'&&selected?.index===i);
  updateCounts();
  syncJson();
}

function drawGrid(w,h) { ctx.strokeStyle='rgba(255,255,255,.035)'; ctx.lineWidth=1; const grid=5000; const rect=canvas.getBoundingClientRect(); const p0=screenToWorld(rect.left,rect.top); const p1=screenToWorld(rect.left+w,rect.top+h); ctx.beginPath(); let count=0; for(let x=Math.floor(p0[0]/grid)*grid;x<=p1[0]&&count<250;x+=grid,count++){const s=worldToScreen([x,0]);ctx.moveTo(s.x,0);ctx.lineTo(s.x,h);} count=0; for(let y=Math.floor(p0[1]/grid)*grid;y<=p1[1]&&count<250;y+=grid,count++){const s=worldToScreen([0,y]);ctx.moveTo(0,s.y);ctx.lineTo(w,s.y);} ctx.stroke(); }

function renderCountry(c,i,isSel) {
  const pts=c.pts??[]; if(pts.length<3) return; const screen=pts.map(screenPoint); const first=screen[0];
  // Fill translucently only when zoomed enough; always stroke outline.
  ctx.beginPath();ctx.moveTo(first.x,first.y);for(const p of screen.slice(1))ctx.lineTo(p.x,p.y);ctx.closePath();ctx.fillStyle=hexColor(c.color,0.16);ctx.fill();ctx.strokeStyle=isSel?'#ffd166':'#2b3524';ctx.lineWidth=isSel?2:0.7;ctx.stroke();
  if (mode==='shoreline' && (isSel || view.zoom>0.003)) { for(let j=0;j<screen.length;j++){ const p=screen[j];ctx.beginPath();ctx.arc(p.x,p.y,isSel&&selected?.pointIndex===j?6:3,0,Math.PI*2);ctx.fillStyle=isSel&&selected?.pointIndex===j?'#ffd166':'#8fd3a6';ctx.fill(); } }
}
function hexColor(n,alpha=1) { const v=Number(n)||0x839774; const r=(v>>16)&255,g=(v>>8)&255,b=v&255; return `rgba(${r},${g},${b},${alpha})`; }

function renderRoadSet(roads,selectedIndex,color,widthScale) {
  for(let i=0;i<roads.length;i++){
    const r=roads[i];const pts=r.pts??[];if(pts.length<2)continue; let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const p of pts){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);} if(!inViewport(minX,minY,maxX,maxY))continue;
    const isSel=i===selectedIndex; const screen=pts.map(screenPoint); const first=screen[0];ctx.beginPath();ctx.moveTo(first.x,first.y);for(const p of screen.slice(1))ctx.lineTo(p.x,p.y);ctx.strokeStyle=isSel?'#ffd166':color;ctx.lineWidth=Math.max(0.45,(r.width??4)*view.zoom*0.35*widthScale);ctx.globalAlpha=isSel?1:.55;ctx.stroke();ctx.globalAlpha=1;
    if(isSel){for(let j=0;j<screen.length;j++){const p=screen[j];ctx.beginPath();ctx.arc(p.x,p.y,selected?.pointIndex===j?6:4,0,Math.PI*2);ctx.fillStyle=selected?.pointIndex===j?'#ffd166':'#9ccfd8';ctx.fill();}}
  }
}

function renderScenery() {
  const shown=sceneryType; // draw all scenery lightly; selected type stronger
  renderBuildings(shown==='buildings'); renderTrees(shown==='trees'); renderFields(shown==='fields');
}
function renderBuildings(strong) { const list=source.scenery?.buildings??[];for(let i=0;i<list.length;i++){const b=list[i];if(b.placeId)continue;if(!inViewport(b.x,b.y,b.x+b.w,b.y+b.h))continue;const p=worldToScreen([b.x,b.y]);const w=(b.w??1)*view.zoom,h=(b.h??1)*view.zoom;const isSel=mode==='scenery'&&sceneryType==='buildings'&&selected?.index===i;ctx.fillStyle=hexColor(b.color,strong?.55:.22);ctx.fillRect(p.x,p.y,w,h);ctx.strokeStyle=isSel?'#ffd166':'#1c1a14';ctx.lineWidth=isSel?2:.5;ctx.strokeRect(p.x,p.y,w,h);if(isSel){ctx.beginPath();ctx.arc(p.x+w/2,p.y+h/2,3,0,Math.PI*2);ctx.fillStyle='#ffd166';ctx.fill();}} }
function renderTrees(strong) { const list=source.scenery?.trees??[];for(let i=0;i<list.length;i++){const t=list[i];const p=worldToScreen([t.x,t.y]);if(p.x<-20||p.y<-20||p.x>cssSize().w+20||p.y>cssSize().h+20)continue;const isSel=mode==='scenery'&&sceneryType==='trees'&&selected?.index===i;ctx.beginPath();ctx.arc(p.x,p.y,isSel?5:strong?3:2,0,Math.PI*2);ctx.fillStyle=t.kind==='conifer'?'#3d5730':'#46633a';ctx.globalAlpha=strong?.9:.45;ctx.fill();ctx.globalAlpha=1;if(isSel){ctx.strokeStyle='#ffd166';ctx.stroke();}} }
function renderFields(strong) { const list=source.scenery?.fields??[];for(let i=0;i<list.length;i++){const f=list[i];if(!inViewport(f.x,f.y,f.x+f.w,f.y+f.h))continue;const p=worldToScreen([f.x,f.y]);const w=f.w*view.zoom,h=f.h*view.zoom;const isSel=mode==='scenery'&&sceneryType==='fields'&&selected?.index===i;ctx.strokeStyle=isSel?'#ffd166':hexColor(f.tone,1);ctx.fillStyle=hexColor(f.tone,strong?.18:.07);ctx.fillRect(p.x,p.y,w,h);ctx.strokeRect(p.x,p.y,w,h);} }
function renderCity(c,i,isSel) { const p=worldToScreen([c.x,c.y]);if(p.x<-50||p.y<-50||p.x>cssSize().w+50||p.y>cssSize().h+50)return;const rad=c.tier===0?5:c.tier===1?4:2.5;ctx.beginPath();ctx.arc(p.x,p.y,isSel?rad+3:rad,0,Math.PI*2);ctx.fillStyle=isSel?'#ffd166':c.tier===0?'#f0e0b0':c.tier===1?'#d8cba4':'#9ccfd8';ctx.fill(); if(view.zoom>0.0035||isSel||c.tier===0){ctx.fillStyle='#d8dee9';ctx.font='10px ui-monospace,monospace';ctx.fillText(c.name,p.x+7,p.y-5);} }

function updateCounts() { $('counts').textContent=`${source.countries.length} countries · ${source.cities.length} cities · ${(source.realRoads??[]).length} roads · scenery ${(source.scenery?.buildings??[]).length}/${(source.scenery?.trees??[]).length}/${(source.scenery?.fields??[]).length}`; }

// ---------- validation + output ----------
function validateBasic() {
  const errors=[],warnings=[];
  if(source.countries.length<1)errors.push('No countries.');
  for(const [i,c] of source.countries.entries()){if(!c.name)errors.push(`country ${i} name`);if(!c.pts||c.pts.length<3)errors.push(`country ${i} needs 3 shoreline points`);else if(c.pts.some(p=>!p.every(Number.isFinite)))errors.push(`country ${i} has invalid point`);}
  for(const [i,c] of source.cities.entries()){if(!c.name)errors.push(`city ${i} name`);if(!Number.isFinite(c.x)||!Number.isFinite(c.y))errors.push(`city ${i} position`);if(![0,1,2].includes(c.tier))errors.push(`city ${i} tier`);}
  for(const [i,r] of (source.realRoads??[]).entries()){if(!r.pts||r.pts.length<2)errors.push(`road ${i} needs 2 points`);else if(r.pts.some(p=>!p.every(Number.isFinite)))errors.push(`road ${i} invalid point`);if(r.width!==undefined&&!(r.width>0))errors.push(`road ${i} width`);}
  for(const type of ['buildings','trees','fields'])for(const [i,s] of (source.scenery?.[type]??[]).entries()){if(!Number.isFinite(s.x)||!Number.isFinite(s.y))errors.push(`${type} ${i} position`);if(type==='buildings'&&(!s.w||!s.h||s.w<=0||s.h<=0))errors.push(`building ${i} size`);if(type==='fields'&&(!s.w||!s.h||s.w<=0||s.h<=0))errors.push(`field ${i} size`);}
  if(!errors.length)warnings.push('Basic validation OK; applyEuropeSource performs full checks.');
  const el=$('messages');el.textContent=[...errors.map(e=>'ERROR '+e),...warnings].join('\n');el.classList.toggle('error',errors.length>0);return errors.length===0;
}
function exportObject() { return clone(source); }
function syncJson() { $('json-output').value=JSON.stringify(exportObject(),null,2); validateBasic(); syncApplyCommand(); }
function syncApplyCommand() { $('apply-command').value=`// Save exported JSON as /my-europe-map.json on the server, then in Overdrive console:\njs (async () => { const d = await (await fetch('/my-europe-map.json')).json(); applyEuropeSource(d); })()\njs game.scene.stop('Drive'); game.scene.start('Drive', { trackId: 'ring' })`; }

// ---------- selection + hit testing ----------
function hitDistance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
function findCountryPoint(cx,cy) { let best=null,bestD=11;for(let i=0;i<source.countries.length;i++){const pts=source.countries[i].pts??[];for(let j=0;j<pts.length;j++){const s=screenPoint(pts[j]);const d=hitDistance(s,{x:cx,y:cy});if(d<bestD){bestD=d;best={index:i,pointIndex:j};}}}return best; }
function pointInPolyScreen(x,y,pts) { let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const xi=pts[i][0],yi=pts[i][1],xj=pts[j][0],yj=pts[j][1];if(((yi>y)!==(yj>y))&&x<((xj-xi)*(y-yi))/(yj-yi||1e-9)+xi)inside=!inside;}return inside; }
function findCountry(cx,cy) { const w=screenToWorld(cx,cy);for(let i=source.countries.length-1;i>=0;i--){const c=source.countries[i];if(pointInPolyScreen(w[0],w[1],c.pts??[]))return {index:i};}return null; }
function findCity(cx,cy) { let best=null,bestD=12;for(let i=0;i<source.cities.length;i++){const p=screenPoint([source.cities[i].x,source.cities[i].y]);const d=hitDistance(p,{x:cx,y:cy});if(d<bestD){bestD=d;best={index:i};}}return best; }
function findRoadPoint(cx,cy) { const roads=source.realRoads??[];let best=null,bestD=11;for(let i=0;i<roads.length;i++){for(let j=0;j<(roads[i].pts??[]).length;j++){const s=screenPoint(roads[i].pts[j]);const d=hitDistance(s,{x:cx,y:cy});if(d<bestD){bestD=d;best={index:i,pointIndex:j};}}}return best; }
function findRoad(cx,cy) { const w=screenToWorld(cx,cy);let best=null,bestD=10/view.zoom;for(let i=0;i<(source.realRoads??[]).length;i++){const pts=source.realRoads[i].pts??[];for(let j=1;j<pts.length;j++){const a=pts[j-1],b=pts[j];const dx=b[0]-a[0],dy=b[1]-a[1];const t=clamp(((w[0]-a[0])*dx+(w[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);const px=a[0]+dx*t,py=a[1]+dy*t;const d=Math.hypot(w[0]-px,w[1]-py);if(d<bestD){bestD=d;best={index:i};}}}return best; }
function findScenery(cx,cy) { const type=sceneryType;const list=(source.scenery?.[type]??[]);let best=null;for(let i=list.length-1;i>=0;i--){const s=list[i];let hit=false;if(type==='buildings'||type==='fields'){const p=screenPoint([s.x,s.y]);const q=screenPoint([s.x+s.w,s.y+s.h]);const loX=Math.min(p.x,q.x),hiX=Math.max(p.x,q.x),loY=Math.min(p.y,q.y),hiY=Math.max(p.y,q.y);hit=cx>=loX&&cx<=hiX&&cy>=loY&&cy<=hiY;}else{const p=screenPoint([s.x,s.y]);hit=hitDistance(p,{x:cx,y:cy})<10;}if(hit)return {index:i};}return best; }

function canvasXY(e) { const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}; }

// ---------- add/remove/edit ----------
function addAt(worldPoint=null) { pushUndo(); let centerPoint = worldPoint; if (!centerPoint) { const rect=canvas.getBoundingClientRect(); const size=cssSize(); centerPoint=screenToWorld(rect.left+size.w/2,rect.top+size.h/2); } const [x,y]=centerPoint; const w=source;
  if(mode==='shoreline'){ const i=w.countries.length; w.countries.push({id:'custom-country-'+i,name:'CUSTOM COUNTRY '+i,color:0x839774,bounds:{minX:x,maxX:x+100,minY:y,maxY:y+100},pts:[[x,y],[x+100,y],[x+100,y+100],[x,y+100]]});selected={index:i,pointIndex:0}; }
  else if(mode==='city'){const i=w.cities.length;w.cities.push({name:'NEW CITY',x,y,tier:2});selected={index:i};}
  else if(mode==='road'){ const roads=w.realRoads;const i=roads.length; roads.push({id:'custom-road-'+i,kind:'road',surface:'road',width:8,pts:[[x,y],[x+100,y]]});selected={index:i,pointIndex:0}; }
  else { const type=sceneryType;const list=w.scenery[type];const i=list.length; if(type==='buildings')list.push({x,y,w:30,h:30,color:0xa89a80,roof:0x6b4a3a});else if(type==='trees')list.push({x,y,r:1,kind:'broad'});else list.push({x,y,w:50,h:50,tone:0x66723c,crop:0x8c963e,rows:'h',gap:6});selected={index:i}; }
  changed(); }
function removeSelected() { if(!selected)return; pushUndo(); if(mode==='shoreline'){if(source.countries.length>1)source.countries.splice(selected.index,1);}else if(mode==='city'){source.cities.splice(selected.index,1);}else if(mode==='road'){source.realRoads.splice(selected.index,1);}else{source.scenery[sceneryType].splice(selected.index,1);}selected=null;changed(); }
function addPoint() { if(!selected)return; if(mode==='shoreline'){pushUndo();const c=source.countries[selected.index];const pts=c.pts;const i=(selected.pointIndex??pts.length-1);const a=pts[i];const b=pts[(i+1)%pts.length];pts.splice(i+1,0,[(a[0]+b[0])/2,(a[1]+b[1])/2]);selected.pointIndex=i+1;changed();} else if(mode==='road'){pushUndo();const road=source.realRoads[selected.index];const pts=road.pts;const i=selected.pointIndex??pts.length-1;const a=pts[i];const b=pts[Math.min(pts.length-1,i+1)];const p=[(a[0]+(b?.[0]??a[0]+50))/2,(a[1]+(b?.[1]??a[1]))/2];pts.splice(i+1,0,p);selected.pointIndex=i+1;changed();} }
function removePoint() { if(!selected?.pointIndex && selected?.pointIndex!==0)return; if(mode==='shoreline'){const pts=source.countries[selected.index].pts;if(pts.length<=3)return;pushUndo();pts.splice(selected.pointIndex,1);selected.pointIndex=Math.max(0,selected.pointIndex-1);changed();}else if(mode==='road'){const pts=source.realRoads[selected.index].pts;if(pts.length<=2)return;pushUndo();pts.splice(selected.pointIndex,1);selected.pointIndex=Math.max(0,selected.pointIndex-1);changed();} }

function recalcCountryBounds(c) { const pts=c.pts; if(!pts?.length)return; const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);c.bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)}; }

// ---------- inspector ----------
function renderInspector() { const host=$('inspector');host.replaceChildren(); if(!selected){host.innerHTML='<p class="hint">Select something.</p>';return;} const addField=(label,value,onChange,type='number',attrs='')=>{const wrap=document.createElement('div');wrap.className='field';const lab=document.createElement('label');lab.textContent=label;const input=document.createElement('input');input.type=type;input.value=value??'';if(attrs)input.setAttribute('attributes',attrs);input.addEventListener('change',()=>{pushUndo();onChange(type==='number'?Number(input.value):input.value);changed();});wrap.append(lab,input);host.appendChild(wrap);return input;}; const addSelect=(label,value,options,onChange)=>{const wrap=document.createElement('div');wrap.className='field';const lab=document.createElement('label');lab.textContent=label;const sel=document.createElement('select');for(const o of options){const opt=document.createElement('option');opt.value=o;opt.textContent=o;if(o===value)opt.selected=true;sel.appendChild(opt);}sel.addEventListener('change',()=>{pushUndo();onChange(sel.value);changed();});wrap.append(lab,sel);host.appendChild(wrap);};
  if(mode==='shoreline'){const c=source.countries[selected.index];if(!c)return;const pi=selected.pointIndex??0;addField('Country name',c.name,v=>{c.name=v;},'text');addField('ID',c.id,v=>{c.id=v.toLowerCase().replace(/[^a-z0-9]+/g,'-');},'text'); if(selected.pointIndex!==undefined){addField('Point X',c.pts[pi]?.[0]??0,v=>{if(c.pts[pi])c.pts[pi][0]=v;recalcCountryBounds(c);});addField('Point Y',c.pts[pi]?.[1]??0,v=>{if(c.pts[pi])c.pts[pi][1]=v;recalcCountryBounds(c);});} const color=addField('Color (number)',c.color??0x839774,v=>{c.color=v;});void color; }
  else if(mode==='city'){const c=source.cities[selected.index];if(!c)return;addField('Name',c.name,v=>{c.name=v.toUpperCase();},'text');addField('X',c.x,v=>{c.x=v;});addField('Y',c.y,v=>{c.y=v;});addSelect('Tier',''+c.tier,['0','1','2'],v=>{c.tier=Number(v);});}
  else if(mode==='road'){const r=source.realRoads[selected.index];if(!r)return; addField('ID',r.id,v=>{r.id=v;},'text');addField('Name',r.name??'',v=>{r.name=v;},'text');addField('Kind',r.kind??'road',v=>{r.kind=v;},'text');addSelect('Surface',r.surface??'road',['road','motorway','trunk','city','highway','dirt'],v=>{r.surface=v;});addField('Width',r.width??4,v=>{r.width=Math.max(.1,v);}); if(selected.pointIndex!==undefined){const pi=selected.pointIndex;const p=r.pts[pi];addField('Point X',p?.[0]??0,v=>{if(r.pts[pi])r.pts[pi][0]=v;});addField('Point Y',p?.[1]??0,v=>{if(r.pts[pi])r.pts[pi][1]=v;});} }
  else { const type=sceneryType;const s=(source.scenery?.[type]??[])[selected.index];if(!s)return; addField('X',s.x,v=>{s.x=v;});addField('Y',s.y,v=>{s.y=v;}); if(type==='buildings'){addField('Width',s.w,v=>{s.w=Math.max(.1,v);});addField('Height',s.h,v=>{s.h=Math.max(.1,v);});addField('Color',s.color??0,v=>{s.color=v;});addField('Roof',s.roof??0,v=>{s.roof=v;});}else if(type==='trees'){addField('Radius',s.r??1,v=>{s.r=Math.max(.1,v);});addSelect('Kind',s.kind??'broad',['broad','conifer'],v=>{s.kind=v;});}else{addField('Width',s.w,v=>{s.w=Math.max(.1,v);});addField('Height',s.h,v=>{s.h=Math.max(.1,v);});addField('Gap',s.gap??6,v=>{s.gap=Math.max(.1,v);});addSelect('Rows',s.rows??'h',['h','v'],v=>{s.rows=v;});} }
}

// ---------- apply ----------
function applyAndRestart() { const messages=$('messages');try{validateBasic();const result=applyEuropeSource(clone(source));messages.textContent=`Applied + rebuilt.\n${JSON.stringify(result,null,2)}`;messages.classList.remove('error'); // refresh snapshot, preserving edits now canonical
    const preserved=snapshotSource(); // `applyEuropeSource` normalizes + rebuilds; snapshot current map
    source=preserved; source.format=EUROPE_SOURCE_FORMAT;source.version=EUROPE_SOURCE_VERSION;source.map='europe';persist();render();renderInspector();syncJson();
    // `snapshotSource()` resets `messages`; restore result.
    messages.textContent=`Applied + rebuilt.\n${JSON.stringify(result,null,2)}`;
  }catch(err){messages.textContent='ERROR '+err.message;messages.classList.add('error');} }
function download(filename,text) { const blob=new Blob([text],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url); }
function validateFullBeforeExport() { if(!validateBasic())return false; try{ // Don't mutate live map for export validation; full checks happen on apply.
    return true;}catch{return false;} }

// ---------- events ----------
for(const button of document.querySelectorAll('[data-mode]'))button.addEventListener('click',()=>{mode=button.dataset.mode;selected=null;for(const b of document.querySelectorAll('[data-mode]'))b.classList.toggle('active',b===button);render();renderInspector();});
// Roads are sourced directly from `realRoads`; synthetic per-city layers are not added.
$('scenery-type').addEventListener('change',()=>{sceneryType=$('scenery-type').value;selected=null;render();renderInspector();});
for(const id of ['layer-shorelines','layer-cities','layer-roads','layer-scenery'])$(id).addEventListener('change',render);
$('undo').addEventListener('click',undo);$('redo').addEventListener('click',redo);$('add').addEventListener('click',()=>addAt());$('remove').addEventListener('click',removeSelected);$('add-point').addEventListener('click',addPoint);$('remove-point').addEventListener('click',removePoint);$('fit').addEventListener('click',fitView);$('reset').addEventListener('click',reset);$('apply').addEventListener('click',applyAndRestart);
$('show-json').addEventListener('click',()=>{syncJson();$('json-panel').classList.toggle('hidden');});$('close-json').addEventListener('click',()=>$('json-panel').classList.add('hidden'));
$('export').addEventListener('click',()=>{if(!validateFullBeforeExport())return;download('europe.map.json',JSON.stringify(exportObject(),null,2));});$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(exportObject(),null,2));}catch{syncJson();$('json-output').select();}});
$('import').addEventListener('click',()=>$('file').click());$('file').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;try{const parsed=JSON.parse(await file.text());pushUndo();source=parsed;source.format=EUROPE_SOURCE_FORMAT;source.version=EUROPE_SOURCE_VERSION;source.map='europe';source.scenery??={};source.realRoads??=[];selected=null;changed();fitView();}catch(err){$('messages').textContent='ERROR '+err.message;$('messages').classList.add('error');}e.target.value='';});

canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{const pos=canvasXY(e);const wantsPan=spaceDown||e.button===1||e.button===2||e.shiftKey;canvas.setPointerCapture(e.pointerId);if(wantsPan){drag={kind:'pan',lastX:e.clientX,lastY:e.clientY};canvas.classList.add('panning');return;}if(e.button!==0)return;let hit=null;if(mode==='shoreline')hit=findCountryPoint(pos.x,pos.y)??findCountry(pos.x,pos.y);else if(mode==='city')hit=findCity(pos.x,pos.y);else if(mode==='road')hit=findRoadPoint(pos.x,pos.y)??findRoad(pos.x,pos.y);else hit=findScenery(pos.x,pos.y);if(!hit){if(e.altKey||e.ctrlKey){const w=screenToWorld(pos.x,pos.y);addAt(w);return;}drag={kind:'pan',lastX:e.clientX,lastY:e.clientY};canvas.classList.add('panning');return;}pushUndo();selected=hit;drag={kind:'move',hit,mode,sceneryType,lastWorld:screenToWorld(pos.x,pos.y)};render();renderInspector();});
canvas.addEventListener('pointermove',e=>{const pos=canvasXY(e);const world=screenToWorld(e.clientX,e.clientY);$('cursor').textContent=`${world[0].toFixed(0)}, ${world[1].toFixed(0)}`;if(drag?.kind==='pan'){view.panX+=e.clientX-drag.lastX;view.panY+=e.clientY-drag.lastY;drag.lastX=e.clientX;drag.lastY=e.clientY;render();return;}if(drag?.kind!=='move')return;const w=screenToWorld(e.clientX,e.clientY);const dx=w[0]-drag.lastWorld[0],dy=w[1]-drag.lastWorld[1];drag.lastWorld=w;const sel=selected;if(!sel)return; if(mode==='shoreline'){if(sel.pointIndex!==undefined){const p=source.countries[sel.index].pts[sel.pointIndex];if(p){p[0]+=dx;p[1]+=dy;recalcCountryBounds(source.countries[sel.index]);}}else{const c=source.countries[sel.index];for(const p of c.pts){p[0]+=dx;p[1]+=dy;}recalcCountryBounds(c);}}else if(mode==='city'){const c=source.cities[sel.index];if(c){c.x+=dx;c.y+=dy;}}else if(mode==='road'){const roads=source.realRoads??[];if(sel.pointIndex!==undefined){const p=roads[sel.index]?.pts?.[sel.pointIndex];if(p){p[0]+=dx;p[1]+=dy;}}else{for(const p of roads[sel.index]?.pts??[]){p[0]+=dx;p[1]+=dy;}}}else{const s=(source.scenery?.[sceneryType]??[])[sel.index];if(s){s.x+=dx;s.y+=dy;}}render();renderInspector();});
canvas.addEventListener('pointerup',e=>{if(drag?.kind==='move'){persist();renderInspector();}drag=null;canvas.classList.remove('panning');try{canvas.releasePointerCapture(e.pointerId);}catch{/*ignore*/}});canvas.addEventListener('pointercancel',()=>{drag=null;canvas.classList.remove('panning');});
canvas.addEventListener('dblclick',e=>{e.preventDefault();if(mode==='shoreline'||mode==='road'){/* point add uses button */}});
canvas.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,e.deltaY<0?1.12:1/1.12);},{passive:false});

window.addEventListener('keydown',e=>{const typing=['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName);if(e.key===' ')spaceDown=true;if(typing)return;const mod=e.ctrlKey||e.metaKey;if(mod&&e.key.toLowerCase()==='z'&&!e.shiftKey){e.preventDefault();undo();}else if(mod&&(e.key.toLowerCase()==='y'||(e.key.toLowerCase()==='z'&&e.shiftKey))){e.preventDefault();redo();}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSelected();}else if(e.key.toLowerCase()==='a'&&!mod){e.preventDefault();addAt();}else if(e.key.toLowerCase()==='f'&&!mod){e.preventDefault();fitView();}});window.addEventListener('keyup',e=>{if(e.key===' ')spaceDown=false;});

// ---------- boot ----------
syncInputs();resize();fitView();renderInspector();syncJson();if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(canvas.parentElement);else window.addEventListener('resize',resize);window.europeEditor={source:()=>clone(source),render,fitView,applyAndRestart,applyEuropeSource,snapshotSource};

function syncInputs() { /* placeholders retained for symmetry */ }
