(() => {
'use strict';
const M = window.YE_MAP, LORE = window.YE_COUNTIES, PL = window.YE_PLACES, MORE = window.YE_MORE, FARMS = window.YE_FARMS;
const $ = s => document.querySelector(s);
const svg = $('#map'), wrap = $('#mapwrap'), tale = $('#tale'), panel = $('#panel'), tip = $('#tip');
const R = 180 / Math.PI, merc = a => R * Math.log(Math.tan(Math.PI / 4 + a / R / 2));
const proj = (lon, lat) => [(lon - M.proj.lon0) * M.proj.s, (merc(M.proj.lat0) - merc(lat)) * M.proj.s];
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');
const still = matchMedia('(prefers-reduced-motion:reduce)');

const KINDS = {
  town: ['Towns', 'A town', '<path d="M5 18V9l3.5-3L12 9v9M12 11h7v7M5 18h14M8.5 6V3M15 14.500v3.500M8.500 12v2"/>'],
  battle: ['Battles & forts', 'A field of battle', '<path d="M5 5l12 12M19 5L7 17M4.500 15l4.500 4.500M19.500 15L15 19.500"/>'],
  wonder: ['Wonders of nature & art', 'A wonder', '<path d="M3 18l6-10 3.500 5.500L15 10l6 8zM7 11.500l2 1.500 1.500-1.500"/>'],
  heritage: ['Peoples & heritage', 'A place of remembrance', '<path d="M12 7C9.500 5 7 5 4 5.500V17c3-.5 5.500-.5 8 1.500 2.500-2 5-2 8-1.500V5.500C17 5 14.500 5 12 7zm0 0v11.500"/>'],
  legend: ['Myths & legends', 'A myth or legend', '<path d="M6.500 19V10a5.500 5.500 0 0 1 11 0v9l-2.750-2L12 19l-2.750-2zM10 10v1M14 10v1"/>'],
  oddity: ['Oddities', 'An oddity', '<path d="M2.500 12Q12 3 21.500 12 12 21 2.500 12z"/><circle cx="12" cy="12" r="3"/>'],
  harvest: ['Fields, mills & mines', 'A place of harvest or labour', '<path d="M12 21V6M12 9Q7 9 7 4q5 0 5 5zM12 9q5 0 5-5-5 0-5 5zM12 15q-5 0-5-5 5 0 5 5zM12 15q5 0 5-5-5 0-5 5z"/>']
};
const icon = k => `<circle class="disc" r="12"/><g class="ico" transform="translate(-8.6 -8.6) scale(.72)">${KINDS[k][2]}</g>`;
const places = PL.map(([id, name, kind, lon, lat, rank, text]) => ({ id, name, kind, rank, text, at: proj(lon, lat) }));
const counties = M.counties.map(c => ({ ...c, id: slug(c.name) + '-county', seat: LORE[c.name][0], year: LORE[c.name][1], text: LORE[c.name][2], more: MORE[c.name], farm: FARMS[c.name] }));
const crops = window.YE_CROPS.map(([id, name, text, by, at]) => ({ id: 'crop-' + id, name, text, by, at }));
const chron = window.YE_CHRONICLE;
const ART = window.YE_ART, shown = new Set(Object.keys(KINDS));
let pictures = true;
let sel = null, view = 'chart', crop = null, era = -1;
const ONLY = { harvests: ['harvest'], oddities: ['oddity', 'legend'] };
const seen = k => ONLY[view] ? ONLY[view].includes(k) : shown.has(k);

/* ---------- drawing ---------- */
const palmetto = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1 0q2-7 0-13M1.500 0q2-7 0-13"/><path d="M0-13q-5-5-9 0 5-1.500 9 0-7 0-7 6 2-5 7-6 5 1 7 6 0-6-7-6 4-1.500 9 0-4-5-9 0-1-5-5-7 1 4 5 7 1-4 5-7-4 1-5 7" fill="#7f8f5c"/></g>`;
const pine = (x, y) => `<path d="M${x} ${y}v-3M${x} ${y - 14}l-4 11h8z" fill="#93a072"/>`;
const hill = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-15 8Q-6-4 0-11 7-3 16 8" fill="#d9c593"/><path d="M0-11q2 8-1 18M3-7q3 7 2 14M7-3q3 5 4 11M11 2l4 6" stroke-width=".8"/></g>`;
function waves() {
  let s = '';
  for (let i = 5; i >= 0; i--) { const w = 5 + i * 7.5; s += `<path class="wave" d="${M.land}" stroke="#5d7672" stroke-opacity="${.75 - i * .11}" stroke-width="${w + 1.3}"/><path class="wave" d="${M.land}" stroke="#b9c4ac" stroke-width="${w}"/>`; }
  return s;
}
function compass(x, y, r) {
  let rays = '', rose = '';
  for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; rays += `<path class="rhumb" d="M${x} ${y}l${(1500 * Math.sin(a)).toFixed(0)} ${(-1500 * Math.cos(a)).toFixed(0)}"/>`; }
  for (const [off, len] of [[22.5, .55], [45, .75], [0, 1]]) for (let i = 0; i < (off === 22.5 ? 8 : 4); i++) {
    const a = off + i * (off === 22.5 ? 45 : 90), L = r * len, w = r * .15;
    rose += `<g transform="rotate(${a})"><path d="M0 ${-L}L${w} ${-w * 1.2}L0 0z" fill="#33241a"/><path d="M0 ${-L}L${-w} ${-w * 1.2}L0 0z" fill="${len === 1 ? '#c4553f' : '#f0e2bd'}"/></g>`;
  }
  return [rays, `<g class="deco" transform="translate(${x} ${y})"><circle r="${r * .84}" fill="#dcd6b0" fill-opacity=".7"/><circle r="${r * .6}"/><circle r="${r * .57}" stroke-width=".5"/>${rose}<path d="M0 ${-r - 21}q-8 9-1.500 14h3q6.500-5 -1.500-14M-6 ${-r - 6}q-6-2-5-8 5 0 6 7M6 ${-r - 6}q6-2 5-8-5 0-6 7M-6 ${-r - 5}h12" fill="#c4553f" stroke-width=".8"/></g>`];
}
const ship = (x, y, s) => `<g class="deco" transform="translate(${x} ${y}) scale(${s})"><path d="M-34 12h12l4 5h30l6-10h12q-3 16-12 20h-42q-9-5-10-15z" fill="#a87d4d"/><path d="M-30 18h46M-22 22h34" stroke-width=".7"/><path d="M-18 16v-54M4 16v-64M20 8v-44M30 7l16-10"/><path d="M-27-6q9 5 18 0l2 18q-11 5-22 0zM-25-28q7 4 14 0l2 18q-9 4-18 0zM-7-12q11 5 22 0l3 22q-14 5-28 0zM-5-38q9 4 18 0l2 22q-11 4-22 0zM14-28q6 3 13 0l2 16q-8 3-16 0zM15-10q7 3 14 0l2 14q-9 3-17 0z" fill="#f3e8ca"/><path d="M4-48q7-5 14 0-6 4-14 5zM-18-38q6-4 12 0-5 4-12 4z" fill="#8f2a20"/><path d="M-46 30q6-5 12 0t12 0 12 0 12 0 12 0 12 0 12 0M-36 35q6-4 12 0t12 0 12 0 12 0 12 0" stroke="#4d6b70"/></g>`;
const serpent = (x, y, s) => `<g class="deco" transform="translate(${x} ${y}) scale(${s})"><path d="M-52 14q2-26 17-26t16 26h-9q0-14-7-14t-8 14zM-12 14q2-22 14-22t13 22h-8q0-12-5-12t-6 12zM22 14Q20-10 28-22q6-10 18-8 9 2 15 9l-13 4q-6-1-9 5-4 9-3 26z" fill="#8da07c"/><path d="M-66 14q-8-12-3-20 3 6 8 7 3-6 9-6-4 9-7 19z" fill="#8da07c"/><circle cx="45" cy="-24" r="1.800" fill="#33241a"/><path d="M61-21l9-2M61-21l8 4M34-28l-6-8 9 3 2-9 5 8M-42-10l4-7 4 6 5-5M-3-7l4-6 4 6"/><path d="M-74 17q6-5 12 0t12 0 12 0 12 0 12 0 12 0 12 0 12 0 12 0" stroke="#4d6b70"/></g>`;
const mile = M.proj.s / (111.32 * Math.cos(33.6 / R) * .621371);

const cx = 1118, cy = 640, [rays, rose] = compass(cx, cy, 52);
const range = [];
for (let i = 0; i < 26; i++) { const lon = -84.3 + i * .125; range.push([...proj(lon, 34.98 + (lon + 84.3) * .125 + (i % 3) * .13 + .04), .62 + (i * 7 % 5) * .09]); }
range.sort((a, b) => a[1] - b[1]);
const [ox, oy] = proj(-78.78, 32.5);
const north = proj(-79.3, 35.12), geo = proj(-82.75, 32.72);
const scale = (() => { const x = ox - mile * 25, y = oy + 124; let s = ''; for (let i = 0; i < 5; i++) s += `<rect x="${x + i * 10 * mile}" y="${y}" width="${10 * mile}" height="6" fill="${i % 2 ? '#f3e6c4' : '#33241a'}"/>`; return `<g class="deco">${s}</g><g class="ocean" font-family="Fell,serif" font-size="15" text-anchor="middle" pointer-events="none"><text x="${x}" y="${y - 6}">0</text><text x="${x + 25 * mile}" y="${y - 6}">English miles</text><text x="${x + 50 * mile}" y="${y - 6}">50</text></g>`; })();

svg.innerHTML = `<g id="world"><rect x="-4000" y="-4000" width="9000" height="9000" fill="#b9c4ac"/>${waves()}${rays}
<path class="land" d="${M.land}"/><path class="borders" d="${M.borders}"/>
<g class="deco">${range.map(h => hill(...h)).join('')}</g>
<g id="counties">${counties.map(c => `<path class="c t${c.tint}" data-c="${c.id}" d="${c.d}"/>`).join('')}</g>
<path class="river" style="--w:1.1px" d="${M.rivers}"/><path class="river" style="--w:1.9px" d="${M.major}"/><path class="lake" d="${M.lakes}"/><path class="state" d="${M.state}"/>
<g class="deco">${[[-81.05, 31.95], [-81.35, 31.75], [-81.6, 32.15], [-78.35, 34.1], [-78.1, 34.3]].map(p => palmetto(...proj(...p))).join('')}${[[-82.1, 32.95], [-82.02, 32.9], [-82.6, 33.2], [-82.9, 33.3], [-79, 34.85], [-78.9, 34.8], [-79.1, 34.8], [-80.4, 35.05], [-80.3, 35], [-83.3, 33.9], [-83.4, 33.86]].map(p => pine(...proj(...p))).join('')}</g>
<text class="big" x="${north[0]}" y="${north[1]}" font-size="32">North Carolina</text><text class="big" x="${geo[0]}" y="${geo[1]}" font-size="46">Georgia</text>
<text class="big ocean" x="${ox}" y="${oy + 40}" font-size="44">The Atlantick</text><text class="big ocean" x="${ox}" y="${oy + 80}" font-size="44">Ocean</text>
${scale}${rose}${ship(1000, 655, .8)}${serpent(860, 812, .95)}
<g id="cnames">${counties.map(c => `<text class="cn" data-n="${c.id}">${c.name}</text>`).join('')}</g>
<g id="marks">${places.map(p => `<g class="m ${p.kind}" data-p="${p.id}"><g class="tok"><circle class="hit" r="20"/>${icon(p.kind)}</g>${ART[p.id] ? `<g class="art"><rect class="hit" x="-46" y="-96" width="92" height="98"/><ellipse class="halo" cy="-4" rx="56" ry="15"/>${ART[p.id]}</g>` : ''}</g>`).join('')}</g>
<g id="pnames">${places.map(p => `<text class="pn">${p.name}</text>`).join('')}</g></g>`;

const world = $('#world');
document.querySelectorAll('.cn').forEach((el, i) => counties[i].label = el);
document.querySelectorAll('.pn').forEach((el, i) => places[i].label = el);
document.querySelectorAll('.m').forEach((el, i) => { places[i].mark = el; places[i].art = el.querySelector('.art'); places[i].tok = el.querySelector('.tok'); });
document.querySelectorAll('.c').forEach((el, i) => counties[i].path = el);
for (const p of places) {
  const pt = svg.createSVGPoint(); [pt.x, pt.y] = p.at;
  p.county = counties.find(c => c.path.isPointInFill(pt)) || (['sumterfort', 'moultrie', 'romain', 'emanuel', 'lavinia'].includes(p.id) ? counties.find(c => c.name === 'Charleston') : p.id === 'hunting' ? counties.find(c => c.name === 'Beaufort') : null);
}

/* ---------- the view: screen = world * k + (x, y) ---------- */
let W = 1, H = 1, fitK = 1, v = { k: 1, x: 0, y: 0 }, tick = 0, anim = 0;
const box = counties.reduce((b, c) => [Math.min(b[0], c.box[0]), Math.min(b[1], c.box[1]), Math.max(b[2], c.box[2]), Math.max(b[3], c.box[3])], [1e9, 1e9, -1e9, -1e9]);
const fit = (b, pad = .05, max = 1e9) => { const k = Math.min(max, W * (1 - 2 * pad) / (b[2] - b[0]), H * (1 - 2 * pad) / (b[3] - b[1])); return { k, x: W / 2 - k * (b[0] + b[2]) / 2, y: H / 2 - k * (b[1] + b[3]) / 2 }; };
const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
function tidy(n) {
  const k = clamp(n.k, fitK * .7, Math.max(fitK * 14, 8)), cxw = clamp((W / 2 - n.x) / n.k, box[0] - 60, box[2] + 60), cyw = clamp((H / 2 - n.y) / n.k, box[1] - 40, box[3] + 60);
  return { k, x: W / 2 - cxw * k, y: H / 2 - cyw * k };
}
function set(n) { v = tidy(n); if (!tick) tick = requestAnimationFrame(paint); }
function zoomAt(f, px = W / 2, py = H / 2) { const k = clamp(v.k * f, fitK * .7, Math.max(fitK * 14, 8)), r = k / v.k; set({ k, x: px - (px - v.x) * r, y: py - (py - v.y) * r }); }
function glide(to) {
  cancelAnimationFrame(anim); to = tidy(to);
  if (still.matches) return set(to);
  const a = { ...v }, t0 = performance.now(), wx = o => (W / 2 - o.x) / o.k, wy = o => (H / 2 - o.y) / o.k;
  const step = t => { const u = clamp((t - t0) / 480, 0, 1), e = u * u * (3 - 2 * u), k = a.k * (to.k / a.k) ** e, X = wx(a) + (wx(to) - wx(a)) * e, Y = wy(a) + (wy(to) - wy(a)) * e; set({ k, x: W / 2 - X * k, y: H / 2 - Y * k }); if (u < 1) anim = requestAnimationFrame(step); };
  anim = requestAnimationFrame(step);
}
const measure = () => { for (const o of [...counties, ...places]) { o.label.style.display = ''; o.label.setAttribute('font-size', 100); o.len = o.label.getComputedTextLength() / 100; } };

const byRank = () => [...places].sort((a, b) => (b === sel) - (a === sel) || a.rank - b.rank);
function paint() {
  tick = 0;
  const { k, x, y } = v, z = k / fitK, small = W < 560;
  world.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
  world.style.setProperty('--thin', Math.min(1.3, z ** -.7).toFixed(3));
  const taken = [], hits = b => taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  const ms = small ? .85 : 1, tier = (small ? k : k * .8);
  // markers first, then their names, then the counties' names in what room is left
  const live = [], drawn = [];
  for (const p of byRank()) {
    const on = sel === p, need = [0, 0, 1.75, 3][p.rank], focus = ONLY[view], vis = on || (seen(p.kind) && (tier >= need * .8 * (p.rank > 1 ? 1 : 0) || (focus && tier >= need * .18)));
    const [sx, sy] = [p.at[0] * k + x, p.at[1] * k + y];
    p.vis = vis && !(small && z < 1.3 && !on && !focus && p.rank === 1 && p.kind === 'town' && !['charleston', 'columbia', 'greenville', 'myrtle'].includes(p.id));
    p.mark.style.display = p.vis ? '' : 'none'; p.label.style.display = 'none';
    if (!p.vis) continue;
    p.pic = p.art && pictures ? clamp((small ? 27 : 47) * z ** .62, small ? 27 : 40, small ? 92 : 150) / 100 * (on ? 1.15 : 1) : 0;
    if (p.pic) { // where drawings would crowd one another, the lesser keepeth its small token
      const a = p.pic, b = [sx - 44 * a, sy - 88 * a, sx + 44 * a, sy];
      if (!on && drawn.some(t => Math.min(b[2], t[2]) - Math.max(b[0], t[0]) > 22 * a && Math.min(b[3], t[3]) - Math.max(b[1], t[1]) > 22 * a)) p.pic = 0; else drawn.push(b);
    }
    if (p.big !== !!p.pic && p.mark !== document.activeElement) { p.big = !!p.pic; p.mark.parentNode[p.big ? 'prepend' : 'append'](p.mark); } // tokens lie above drawings
    if (p.art) { p.art.style.display = p.pic ? '' : 'none'; p.tok.style.display = p.pic ? 'none' : ''; }
    if (p.pic) {
      const lift = p.id === 'statehouse' && z < 5 ? 11 : 0;
      p.mark.setAttribute('transform', `translate(${p.at[0]} ${p.at[1] - lift / k}) scale(${p.pic / k})`);
      p.low = lift; live.push(p); taken.push([sx - 44 * p.pic, sy - lift - 92 * p.pic, sx + 44 * p.pic, sy - lift + 2]); continue;
    }
    const s = ms * (on ? 1.25 : 1);
    p.mark.setAttribute('transform', `translate(${p.at}) scale(${s / k})`);
    live.push(p); taken.push([sx - 12 * s, sy - 12 * s, sx + 12 * s, sy + 12 * s]);
  }
  live.sort((a, b) => (b === sel) - (a === sel) || a.rank - b.rank);
  const fs = small ? 14 : 16;
  const name = p => {
    if (small && z < 1.3 && p !== sel && p.kind !== 'town' && !ONLY[view]) return;
    const sx = p.at[0] * k + x, sy = p.at[1] * k + y, w = p.len * fs, r = (p === sel ? 20 : 15) * ms;
    const h = p.pic * 50;
    for (const [dx, dy] of p.pic ? [[-w / 2, 15 - p.low], [h, -h * .7 - p.low], [-h - w, -h * .7 - p.low], [-w / 2, -h * 2 - 3 - p.low]] : [[r, 5], [-r - w, 5], [-w / 2, r + 12], [-w / 2, -r - 2]]) {
      const b = [sx + dx - 2, sy + dy - fs * .75, sx + dx + w + 2, sy + dy + 4];
      if (hits(b) || (sx > 0 && sx < W && (b[0] < 0 || b[2] > W))) continue;
      taken.push(b); p.label.style.display = '';
      p.label.setAttribute('font-size', fs / k); p.label.style.strokeWidth = 3.5 / k + 'px';
      p.label.setAttribute('x', p.at[0] + dx / k); p.label.setAttribute('y', p.at[1] + dy / k); break;
    }
  };
  const late = p => p.pic && p !== sel && z < 1.6 && !ONLY[view];
  live.filter(p => !late(p)).forEach(name);
  for (const c of counties) {
    const size = Math.min(c.w * k * .86 / c.len, 15 + 5 * z, 40);
    c.label.style.display = 'none';
    if (size < 11.5) continue;
    const w = c.len * size, sx = c.at[0] * k + x, sy = c.at[1] * k + y;
    for (const d of [0, -.9, .9, -1.7, 1.7, -2.6, 2.6, 3.4]) {
      const cy0 = sy + d * size, b = [sx - w / 2, cy0 - size * .42, sx + w / 2, cy0 + size * .42];
      if (cy0 - size * .4 < c.box[1] * k + y || cy0 + size * .4 > c.box[3] * k + y || hits(b)) continue;
      taken.push(b); c.label.style.display = ''; c.label.setAttribute('font-size', size / k);
      c.label.setAttribute('x', c.at[0]); c.label.setAttribute('y', (cy0 + size * .3 - y) / k); break;
    }
  }
  live.filter(late).forEach(name);
}

/* ---------- hands upon the map ---------- */
const ptr = new Map(); let moved = 0, start = null;
const local = e => { const r = svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
svg.addEventListener('pointerdown', e => { if (e.button) return; cancelAnimationFrame(anim); if (!ptr.size) { moved = 0; start = e.target; } ptr.set(e.pointerId, local(e)); });
window.addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) return;
  const old = [...ptr.values()], q = local(e), p = ptr.get(e.pointerId);
  moved += Math.hypot(q[0] - p[0], q[1] - p[1]); ptr.set(e.pointerId, q);
  const now = [...ptr.values()];
  if (moved < 6 && now.length < 2) return;
  svg.classList.add('drag'); tip.hidden = true;
  const mid = a => [(a[0][0] + a[a.length - 1][0]) / 2, (a[0][1] + a[a.length - 1][1]) / 2], a = mid(old), b = mid(now);
  let r = 1; if (now.length > 1) { moved = 99; r = Math.hypot(now[0][0] - now[1][0], now[0][1] - now[1][1]) / (Math.hypot(old[0][0] - old[1][0], old[0][1] - old[1][1]) || 1); }
  const k = clamp(v.k * r, fitK * .7, Math.max(fitK * 14, 8)); r = k / v.k;
  set({ k, x: b[0] - (a[0] - v.x) * r, y: b[1] - (a[1] - v.y) * r });
});
const find = el => { const p = el.closest && el.closest('[data-p],[data-c]'); return p ? p.dataset.p ? places.find(o => o.id === p.dataset.p) : counties.find(o => o.id === p.dataset.c) : null; };
const lift = e => {
  if (!ptr.delete(e.pointerId) || ptr.size) return;
  svg.classList.remove('drag');
  if (e.type === 'pointerup' && moved < 6 && start) { const o = find(start); if (o) choose(o, false); }
};
window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
svg.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(anim); zoomAt(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * (e.ctrlKey ? .01 : .0022)), ...local(e)); }, { passive: false });
svg.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || ptr.size) return;
  const o = find(e.target); tip.hidden = !o; if (!o) return;
  tip.textContent = o.text && o.seat ? o.name + ' County' : o.name;
  const [px, py] = local(e), w = tip.offsetWidth;
  tip.style.transform = `translate(${Math.min(px + 16, W - w - 4)}px,${py > H - 60 ? py - 42 : py + 18}px)`;
});
svg.addEventListener('pointerleave', () => tip.hidden = true);
$('#zin').onclick = () => glide({ k: v.k * 1.7, x: W / 2 - (W / 2 - v.x) * 1.7, y: H / 2 - (H / 2 - v.y) * 1.7 });
$('#zout').onclick = () => glide({ k: v.k / 1.7, x: W / 2 - (W / 2 - v.x) / 1.7, y: H / 2 - (H / 2 - v.y) / 1.7 });
$('#zfit').onclick = () => glide(fit(box));

/* ---------- the tale ---------- */
const btn = o => `<li><button type="button" data-go="${o.id}">${o.name}</button></li>`;
const key = k => `<svg viewBox="-13 -13 26 26" class="m ${k}" aria-hidden="true">${icon(k)}</svg>`;
const LINKS = window.YE_LINKS, CL = window.YE_COUNTY_LINKS, HL = window.YE_CHRON_LINKS;
const link = u => {
  const wiki = u.startsWith('w:'), sce = u.startsWith('e:'), t = u.slice(2), at = u.indexOf('|');
  const words = t.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()).replace(/ county$/, ' County');
  const [href, label, where] = wiki ? ['https://en.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, '_')), t, 'Wikipedia'] : sce ? [`https://www.scencyclopedia.org/sce/entries/${t}/`, words, 'S.C. Encyclopedia'] : [u.slice(at + 1), u.slice(0, at), ''];
  return `<a href="${href.replace(/&/g, '&amp;').replace(/'/g, '%27')}" target="_blank" rel="noopener">${label}</a>${where ? `<small> ${where}</small>` : ''}`;
};
const further = (...us) => { const all = [...new Set(us.flat().filter(Boolean))]; return all.length ? `<h3>Read further</h3><ul class="links">${all.map(u => `<li>${link(u)}</li>`).join('')}</ul>` : ''; };
const byId = id => counties.find(c => c.id === id) || places.find(p => p.id === id) || crops.find(c => c.id === id);
const TABS = { chart: 'The Chart', chronicle: 'Chronicle', harvests: 'Harvests', oddities: 'Oddities' };
const tabs = () => document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.view === view ? 'page' : 'false'));
const luck = t => `<button class="act" type="button" data-luck>${t}</button>`;
const lists = ks => ks.map(k => `<h3>${KINDS[k][0]}</h3><ul class="list">${places.filter(p => p.kind === k).sort((a, b) => a.name.localeCompare(b.name)).map(btn).join('')}</ul>`).join('');
const PAGES = {
  chart: () => `<h2>Good morrow, traveller</h2>
<p class="tale">Here is a true chart of South Carolina, with her forty and six counties, her rivers, her battlefields and her monsters. Press upon any county or token to hear its tale. Draw nearer, and more shall be revealed.</p>
${luck('Let Fortune choose')}
<h3>Tokens upon the map</h3><ul class="keys">${Object.entries(KINDS).map(([k, d]) => `<li><button type="button" data-kind="${k}" aria-pressed="${shown.has(k)}">${key(k)}<span>${d[0]}</span></button></li>`).join('')}<li><button type="button" data-pics aria-pressed="${pictures}"><svg viewBox="-50 -98 100 104" class="art" aria-hidden="true">${ART.peach}</svg><span>Drawings of landmarks</span></button></li></ul>
<p class="note">Press a token to hide it or to bring it back. The page linketh out to fuller and plainer accounts of every place.</p>
<h3>The counties</h3><ul class="list">${counties.map(btn).join('')}</ul>${lists(Object.keys(KINDS))}
<h3>Of this chart</h3><p class="note">The \u201cY\u201d in \u201cYe\u201d is a printer\u2019s stand-in for the old letter thorn (\u00fe), so \u201cYe\u201d is rightly said \u201cthe\u201d. Bounds are those of the present counties. Several were districts first and counties later, so historians give differing years for their founding. Boundaries come from the U.S. Census Bureau; rivers and lakes from Natural Earth; farm figures from the U.S. Department of Agriculture\u2019s 2022 Census of Agriculture.</p>`,
  chronicle: () => `<h2>A chronicle of the years</h2><p>Press upon a year, and the map shall carry thee to the place.</p>
<div class="chron">${chron.map((c, i) => c.length === 1 ? `<h3>${c[0]}</h3>` : `<div class="era"><button type="button" data-era="${i}" aria-pressed="${i === era}" ${c[3] ? '' : 'disabled'}><b>${c[0]}</b><strong>${c[1]}</strong><span>${c[2]}</span></button><p>${link(HL[c[1]])}</p></div>`).join('')}</div>`,
  harvests: () => `<h2>Of harvests</h2><p>What the land hath yielded, then and now. Choose a harvest, and the counties that grew it shall be coloured upon the map.</p>
<h3>Of elder days</h3><ul class="list">${crops.filter(c => Array.isArray(c.by)).map(btn).join('')}</ul>
<h3>Of the present age</h3><ul class="list">${crops.filter(c => !Array.isArray(c.by)).map(btn).join('')}</ul>
<h3>The whole state in 2022</h3><dl><dt>Farms</dt><dd>22,633</dd><dt>Acres farmed</dt><dd>4,553,922</dd><dt>Goods sold</dt><dd>$4.43 billion</dd></dl>
<h3>The richest farm counties</h3><ol class="rank">${counties.slice().sort((a, b) => b.farm.sales - a.farm.sales).slice(0, 10).map(c => `<li><button type="button" data-go="${c.id}">${c.name}</button><span>${money(c.farm.sales / 1000)}</span></li>`).join('')}</ol>
${lists(['harvest'])}<p class="note">Figures from the U.S. Department of Agriculture\u2019s 2022 Census of Agriculture.</p>`,
  oddities: () => `<h2>Oddities and myths</h2><p class="tale">Beasts, haunts, follies and mischances. The oddities are true, so far as can be learned. The myths are but told here as the people tell them, and the wise traveller shall judge.</p>${luck('Show me a marvel')}${lists(['oddity', 'legend'])}`
};
const money = k => k >= 1e6 ? `$${(k / 1e6).toFixed(2)} billion` : k >= 1000 ? `$${(k / 1000).toFixed(1)} million` : `$${k},000`;
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
function shade() {
  for (const c of counties) {
    const r = crop && (Array.isArray(crop.by) ? (crop.by.includes(c.name) ? 1 : 0) : c.farm.r[crop.by]);
    c.path.classList.remove('g0', 'g1', 'g2', 'g3');
    if (crop) c.path.classList.add(!r ? 'g0' : r <= 5 ? 'g1' : r <= 10 ? 'g2' : 'g3');
  }
}
function tellCrop(o) {
  const old = Array.isArray(o.by), i = crops.indexOf(o), next = crops[(i + 1) % crops.length];
  const top = old ? [] : counties.filter(c => c.farm.r[o.by] <= 10).sort((a, b) => a.farm.r[o.by] - b.farm.r[o.by]);
  return `<div class="nav"><button type="button" data-home>&larr; Harvests</button><button type="button" data-go="${next.id}">${next.name} &rarr;</button></div><h2>${o.name}</h2><p class="tale">${o.text}</p>
${old ? `<p class="swatches"><i class="s1"></i> Where it chiefly grew</p><ul class="list">${counties.filter(c => o.by.includes(c.name)).map(btn).join('')}</ul><p class="note">The bounds are approximate, drawn upon the counties of today.</p>`
  : `<p class="swatches"><span><i class="s1"></i> First five</span> <span><i class="s2"></i> Next five</span> <span><i class="s3"></i> Lesser</span> <span><i class="s0"></i> None, or not ranked</span></p><h3>Foremost by sales, 2022</h3><ol class="rank">${top.map(c => `<li value="${c.farm.r[o.by]}"><button type="button" data-go="${c.id}">${c.name}</button><span>${c.farm.v[o.by] ? money(c.farm.v[o.by]) : 'sum withheld'}</span></li>`).join('')}</ol><p class="note">Ranked by the 2022 Census of Agriculture, which withholdeth a sum where it would betray a single farm\u2019s affairs.</p>`}
${further(LINKS[o.id])}${o.at.length ? `<h3>Places to seek</h3><ul class="list one">${o.at.map(id => btn(byId(id))).join('')}</ul>` : ''}`;
}
function tell(o) {
  if (o.by) return tellCrop(o);
  const nav = `<div class="nav"><button type="button" data-home>&larr; ${TABS[view]}</button>`;
  if (o.seat) {
    const i = counties.indexOf(o), next = counties[(i + 1) % counties.length], inside = places.filter(p => p.county === o), f = o.farm;
    const best = crops.filter(c => f.r[c.by] <= 10).sort((a, b) => f.r[a.by] - f.r[b.by]).slice(0, 5);
    return `${nav}<button type="button" data-go="${next.id}">${next.name} &rarr;</button></div><h2>${o.name} County</h2>
<dl><dt>County seat</dt><dd>${o.seat}</dd><dt>First laid out</dt><dd>${o.year}</dd></dl><p class="tale">${o.text}</p><p>${o.more}</p>
${further(CL[o.name], 'e:' + o.name.toLowerCase() + '-county', `w:${o.name} County, South Carolina`)}
<h3>Husbandry</h3><dl><dt>Farms</dt><dd>${f.farms.toLocaleString('en-US')}</dd><dt>Acres farmed</dt><dd>${f.acres.toLocaleString('en-US')}</dd><dt>Goods sold</dt><dd>${money(Math.round(f.sales / 1000))}, ${nth(f.rank)} of 46</dd></dl>
${best.length ? `<ol class="rank">${best.map(c => `<li value="${f.r[c.by]}"><button type="button" data-go="${c.id}">${c.name}</button><span>${nth(f.r[c.by])} in the state</span></li>`).join('')}</ol>` : ''}
${inside.length ? `<h3>To be found herein</h3><ul class="list one">${inside.map(btn).join('')}</ul>` : ''}
<p class="note">Farm figures are from the 2022 Census of Agriculture.</p>`;
  }
  return `${nav}</div><h2>${o.name}</h2><p class="sub">${KINDS[o.kind][1]}${o.county ? ` in <button class="link" type="button" data-go="${o.county.id}">${o.county.name} County</button>` : ', upon the water'}</p>${ART[o.id] ? `<svg class="art plate" viewBox="-72 -108 144 118" aria-hidden="true">${ART[o.id]}</svg>` : ''}<p class="tale">${o.text}</p>${further(LINKS[o.id])}${luck(view === 'oddities' ? 'Show me another marvel' : 'Let Fortune choose another')}`;
}
const frame = o => glide(o.path ? fit(o.box, .2, fitK * 4) : (k => ({ k, x: W / 2 - o.at[0] * k, y: H / 2 - o.at[1] * k }))(Math.max(v.k, fitK * 2.6)));
function mark(o) {
  if (sel) (sel.path || sel.mark).classList.remove('on');
  sel = o;
  if (o) { (o.path || o.mark).classList.add('on'); if (o.mark) o.mark.parentNode.append(o.mark); }
}
const goto = hash => history.replaceState(null, '', hash ? '#' + hash : location.pathname + location.search);
function open(name, move = true, push = true) {
  view = name; crop = null; era = -1; mark(null); shade(); tabs();
  tale.innerHTML = PAGES[name](); panel.scrollTop = 0;
  if (push) goto(name === 'chart' ? '' : name);
  if (move) glide(fit(box));
  if (!tick) tick = requestAnimationFrame(paint);
}
function choose(o, move = true, push = true) {
  if (o.by) { view = 'harvests'; crop = o; mark(null); }
  else { if (view === 'chronicle' || (ONLY[view] && o.kind && !seen(o.kind))) view = 'chart'; crop = null; mark(o); }
  shade(); tabs(); tale.innerHTML = tell(o); panel.scrollTop = 0;
  if (push) goto(o.id);
  if (move) o.by ? glide(fit(box)) : frame(o);
  if (!tick) tick = requestAnimationFrame(paint);
}
function visit(i) {
  const o = byId(chron[i][3]); era = i;
  tale.querySelectorAll('[data-era]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.era === i));
  if (o.by) { mark(null); crop = o; shade(); glide(fit(box)); } else { crop = null; shade(); mark(o); frame(o); }
  if (!tick) tick = requestAnimationFrame(paint);
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(b.dataset.view); });
tale.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('pics' in b.dataset) { pictures = !pictures; b.setAttribute('aria-pressed', pictures); return paint(); }
  if (b.dataset.era) return visit(+b.dataset.era);
  if (b.dataset.go) choose(byId(b.dataset.go));
  else if ('home' in b.dataset) open(view);
  else if ('luck' in b.dataset) { const all = (view === 'oddities' ? places.filter(p => seen(p.kind)) : [...counties, ...places]).filter(o => o !== sel); choose(all[Math.floor(Math.random() * all.length)]); }
  else if (b.dataset.kind) { const k = b.dataset.kind, on = !shown.delete(k); if (on) shown.add(k); b.setAttribute('aria-pressed', on); paint(); return; }
  panel.focus({ preventScroll: true });
});

/* ---------- seeking ---------- */
const q = $('#q'), hitsEl = $('#hits'); let found = [], at = 0;
const plain = s => s.toLowerCase().replace(/[\u2019']/g, '');
const alias = { charleston: 'charleston', cowpens: 'cowpens', peach: 'peachoid', iaam: 'international african american museum' };
function seek() {
  const s = plain(q.value.trim());
  found = !s ? [] : [...counties, ...places, ...crops].map(o => { const n = plain(o.name), extra = plain((o.seat || '') + ' ' + (alias[o.id] && !o.seat ? alias[o.id] : '')); const r = n.startsWith(s) ? 0 : n.includes(' ' + s) ? 1 : n.includes(s) ? 2 : extra.includes(s) ? 3 : 9; return [r, o]; }).filter(a => a[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 8).map(a => a[1]);
  at = 0; hitsEl.hidden = !s; q.setAttribute('aria-expanded', !!s);
  hitsEl.innerHTML = found.length ? found.map((o, i) => `<li role="option" id="h${i}" data-i="${i}" aria-selected="${!i}">${o.seat ? o.name + ' County' : o.name}<small>${o.seat ? 'seat, ' + o.seat : o.by ? 'harvest' : KINDS[o.kind][1].replace(/^An? /, '').replace(/^place of harvest or labour$/, 'harvest place')}</small></li>`).join('') : '<li>Naught by that name is upon the chart</li>';
  found.length ? q.setAttribute('aria-activedescendant', 'h0') : q.removeAttribute('aria-activedescendant');
}
const shut = () => { hitsEl.hidden = true; q.setAttribute('aria-expanded', false); q.removeAttribute('aria-activedescendant'); };
const take = o => { if (!o) return; q.value = ''; shut(); q.blur(); choose(o); };
q.addEventListener('input', seek); q.addEventListener('focus', () => q.value && seek()); q.addEventListener('blur', shut);
q.addEventListener('keydown', e => {
  if (e.key === 'Escape') shut();
  if (!found.length || !/^Arrow(Up|Down)$/.test(e.key)) return;
  e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length;
  [...hitsEl.children].forEach((li, i) => { li.setAttribute('aria-selected', i === at); if (i === at) li.scrollIntoView({ block: 'nearest' }); }); q.setAttribute('aria-activedescendant', 'h' + at);
});
hitsEl.addEventListener('pointerdown', e => e.preventDefault());
hitsEl.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) take(found[+li.dataset.i]); });
$('#search').addEventListener('submit', e => { e.preventDefault(); take(found[at]); });

/* ---------- begin ---------- */
const fromHash = () => byId(decodeURIComponent(location.hash.slice(1)));
function begin(move) { const h = location.hash.slice(1), o = fromHash(); o ? choose(o, true, false) : open(TABS[h] ? h : 'chart', move, false); }
let ready = false;
new ResizeObserver(() => {
  const mid = [(W / 2 - v.x) / v.k, (H / 2 - v.y) / v.k], z = v.k / fitK;
  W = svg.clientWidth || 1; H = svg.clientHeight || 1; fitK = fit(box).k;
  if (!ready) { ready = true; measure(); v = fit(box); begin(false); }
  else { const k = z * fitK; v = tidy({ k, x: W / 2 - mid[0] * k, y: H / 2 - mid[1] * k }); }
  paint();
}).observe(wrap);
window.addEventListener('hashchange', () => begin(true));
document.fonts.ready.then(() => { measure(); paint(); });
})();
