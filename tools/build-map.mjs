// Regenerates assets/map-data.js from public-domain boundary and river data.
// Usage: node tools/build-map.mjs <data dir>
// The data dir holds: hi-county.json (Census 1:500k counties, from
// github.com/uscensusbureau/citysdk, v2/GeoJSON/500k/2019/county.json), the ne_10m_*.geojson files from github.com/nvkelso/natural-earth-vector,
// and npm/node_modules with topojson-client, topojson-server, topojson-simplify and us-atlas.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const neDir = process.argv[2];
const req = createRequire(path.resolve(neDir, 'npm/x.js'));
const topo = req('topojson-client');
const atlas = req('us-atlas/states-10m.json');
const load = f => JSON.parse(fs.readFileSync(path.join(neDir, f + '.json'))).features;
const all = load('hi-county').filter(f => /^(45|37|13)/.test(f.properties.GEOID)).map(f => ({ ...f, id: f.properties.GEOID }));
const simp = req('topojson-simplify');
let us = req('topojson-server').topology({ all: { type: 'FeatureCollection', features: all } }, 1e6);
us = simp.simplify(simp.presimplify(us), 2.5e-6);
us = simp.filter(us, simp.filterWeight(us, 2e-5));
const read = f => JSON.parse(fs.readFileSync(path.join(neDir, f + '.geojson'))).features;

const P = { lon0: -84, lat0: 35.6, s: 200 }; // Mercator, 200 units per degree of longitude
const R = 180 / Math.PI;
const merc = lat => R * Math.log(Math.tan(Math.PI / 4 + lat / R / 2));
const proj = ([lon, lat]) => [(lon - P.lon0) * P.s, (merc(P.lat0) - merc(lat)) * P.s];
const n = v => +v.toFixed(1);
const line = (pts, close) => {
  let last = '', out = [];
  for (const p of pts) { const q = proj(p).map(n).join(' '); if (q !== last) out.push(last = q); }
  if (close && out.length < 4) return '';
  return 'M' + out.join('L') + (close ? 'Z' : '');
};
const polys = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
const areaPath = g => polys(g).flatMap(p => p.map(r => line(r, true))).join('');

const area = r => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const edge = (r, x, y) => { let m = 1e9; for (let i = 0; i < r.length; i++) { const [a, b] = r[i], [c, d] = r[(i + 1) % r.length]; const L = (c - a) ** 2 + (d - b) ** 2; const t = L ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / L)) : 0; m = Math.min(m, Math.hypot(x - a - t * (c - a), (y - b - t * (d - b)) * 2.2)); } return m; };

const geoms = us.objects.all.geometries.filter(g => /^45.../.test(g.id));
const nb = topo.neighbors(geoms);
const tint = [];
// Backtracking, so that no two neighbouring counties share a tint.
const order = geoms.map((_, i) => i).sort((a, b) => nb[b].length - nb[a].length);
const paint = d => d === order.length || [0, 1, 2, 3, 4].some(t => { const i = order[d], c = (t + d) % 5; if (nb[i].some(j => tint[j] === c)) return false; tint[i] = c; return paint(d + 1) || (tint[i] = undefined, false); });
if (!paint(0)) throw new Error('no colouring found');
const counties = geoms.map((g, i) => {
  const f = topo.feature(us, g);
  const ring = polys(f.geometry).map(p => p[0].map(proj)).sort((a, b) => area(b) - area(a))[0];
  const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
  const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  let best = [0, 0, -1];
  for (let x = b[0]; x < b[2]; x += 2) for (let y = b[1]; y < b[3]; y += 2) if (inside(ring, x, y)) { const e = edge(ring, x, y); if (e > best[2]) best = [x, y, e]; }
  let l = best[0], r = best[0];
  while (inside(ring, l, best[1])) l -= 1; while (inside(ring, r, best[1])) r += 1;
  return { name: f.properties.NAME, tint: tint[i], at: [n((l + r) / 2), n(best[1])], w: n(r - l), box: b.map(n), d: areaPath(f.geometry) };
}).sort((a, b) => a.name.localeCompare(b.name));

const hi = us.objects.all.geometries;
const far = atlas.objects.states.geometries.filter(g => ['47', '12', '01', '51', '54', '21'].includes(g.id));
const land = areaPath(topo.merge(us, hi)) + areaPath(topo.merge(atlas, far));
const borders = topo.mesh(us, { type: 'GeometryCollection', geometries: hi.filter(g => !g.id.startsWith('45')) }, (a, b) => a.id.slice(0, 2) !== b.id.slice(0, 2)).coordinates.map(l => line(l)).join('')
  + topo.mesh(atlas, { type: 'GeometryCollection', geometries: far }, () => true).coordinates.map(l => line(l)).join('');
const state = areaPath(topo.merge(us, geoms));

const inBox = ([x, y]) => x > -84.6 && x < -77.5 && y > 31.2 && y < 35.9;
const want = /^(Savannah|Tugaloo|Chattooga|Great Pee Dee|Congaree|Cooper|Broad|Santee|Waccamaw|Little Pee Dee|Lynches|Saluda|S\.\s+Fk\.\s+Edisto|North Fork Edisto|Edisto|Catawba|Wateree|Ogeechee|Oconee|Ocmulgee|Cape Fear|French Broad)$/;
let rivers = '', major = '';
for (const [file, big] of [['ne_10m_rivers_lake_centerlines', 1], ['ne_10m_rivers_north_america', 0]])
  for (const f of read(file)) {
    if (!f.geometry || !want.test(f.properties.name || '')) continue;
    const ls = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const l of ls) { const seg = l.filter(inBox); if (seg.length > 1) big ? major += line(seg) : rivers += line(seg); }
  }
const lakes = [...read('ne_10m_lakes'), ...read('ne_10m_lakes_north_america')]
  .filter(f => /Thurmond|Moultrie|Lake Marion|Hartwell|Murray|Russell|Wylie|Lake Wateree|Lake Greenwood/.test(f.properties.name || '') && inBox(polys(f.geometry)[0][0][0]))
  .map(f => areaPath(f.geometry)).join('');
fs.writeFileSync('assets/map-data.js', '// Generated by tools/build-map.mjs. Do not edit by hand.\nwindow.YE_MAP=' + JSON.stringify({ proj: P, land, borders, state, rivers, major, lakes, counties }) + ';\n');
console.log(counties.length, 'counties', fs.statSync('assets/map-data.js').size, 'bytes', counties.map(c => c.name).join(' '));
