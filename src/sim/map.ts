// Bản đồ khu: các phòng nối bằng cầu/hành lang, lưới đi được 0,5 m và trường khoảng cách (SDF) để va chạm mượt.
import { ENEMIES, ZONES, type ZoneDef } from '../data/content.ts';
import { Rng, TAU, angDiff, clamp, lerp } from './util.ts';

export type Style = ZoneDef['style'];
export interface Room { x: number; y: number; r: number; w: number; h: number; ang: number; shape: 'circle' | 'rect' | 'oct' | 'blob'; kind: 'start' | 'fight' | 'side' | 'boss' | 'town'; lvl: number }
export interface Prop { k: string; x: number; y: number; rot: number; s: number; r: number }
export interface Pack { id: number; room: number; x: number; y: number; foes: string[]; elite: number; mode: 'idle' | 'rise' | 'gate'; lvl: number; trig: number }
export interface MapEvent { id: number; kind: 'shrine' | 'bell' | 'chest' | 'thief' | 'rift' | 'npc' | 'portal' | 'waystone'; x: number; y: number; sub: number; room: number }
export interface Layout { style: Style; zone: number; seed: number; cell: number; gw: number; gh: number; ox: number; oy: number; walk: Uint8Array; sdf: Float32Array; /** SDF nền, chưa trừ vật cản */ bsdf: Float32Array; rooms: Room[]; links: { a: number; b: number; w: number; pts: [number, number][] }[]; packs: Pack[]; props: Prop[]; events: MapEvent[]; start: [number, number]; arena: { x: number; y: number; r: number; ang: number } | null }

function edt(src: Uint8Array, w: number, h: number, want: number): Float32Array {
  const INF = 1e8, n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), out = new Float64Array(w * h);
  const pass = (len: number) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = src[y * w + x] === want ? 0 : INF; pass(h); for (let y = 0; y < h; y++) out[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = out[y * w + x]; pass(w); for (let x = 0; x < w; x++) out[y * w + x] = d[x]; }
  return Float32Array.from(out, Math.sqrt);
}
export function sdfOf(walk: Uint8Array, w: number, h: number, cell: number) { const a = edt(walk, w, h, 0), b = edt(walk, w, h, 1), o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = (walk[i] ? a[i] - .5 : -(b[i] - .5)) * cell; return o; }
/** Làm mượt để mép không răng cưa. */
function smooth(s: Float32Array, w: number, h: number, n = 3) { let a = s.slice(), b = new Float32Array(a.length); for (let k = 0; k < n; k++) { b.set(a); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; b[i] = a[i] * .25 + (a[i - 1] + a[i + 1] + a[i - w] + a[i + w]) * .125 + (a[i - w - 1] + a[i - w + 1] + a[i + w - 1] + a[i + w + 1]) * .0625; } [a, b] = [b, a]; } return a; }
/** Khoảng cách tới mép, dương khi ở trong vùng đi được. */
export function sdfAt(L: Layout, x: number, y: number) {
  const gx = clamp((x - L.ox) / L.cell - .5, 0, L.gw - 1.001), gy = clamp((y - L.oy) / L.cell - .5, 0, L.gh - 1.001), ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy, i = iy * L.gw + ix, s = L.sdf;
  return (s[i] * (1 - fx) + s[i + 1] * fx) * (1 - fy) + (s[i + L.gw] * (1 - fx) + s[i + L.gw + 1] * fx) * fy;
}
const _g: [number, number] = [0, 0];
export function sdfGrad(L: Layout, x: number, y: number) { const e = .3, gx = sdfAt(L, x + e, y) - sdfAt(L, x - e, y), gy = sdfAt(L, x, y + e) - sdfAt(L, x, y - e), l = Math.hypot(gx, gy) || 1; _g[0] = gx / l; _g[1] = gy / l; return _g; }
/** Đường thẳng có thông không (dò theo SDF). */
export function clearLine(L: Layout, x0: number, y0: number, x1: number, y1: number, r = .35) { const d = Math.hypot(x1 - x0, y1 - y0); if (d < .01) return true; const ux = (x1 - x0) / d, uy = (y1 - y0) / d; let t = 0; for (let i = 0; i < 60 && t < d; i++) { const s = sdfAt(L, x0 + ux * t, y0 + uy * t) - r; if (s < 0) return false; t += Math.max(.3, s); } return true; }

const inRoom = (R: Room, px: number, py: number) => {
  const dx = px - R.x, dy = py - R.y, c = Math.cos(-R.ang), s = Math.sin(-R.ang), x = dx * c - dy * s, y = dx * s + dy * c;
  if (R.shape === 'circle') return dx * dx + dy * dy < R.r * R.r;
  if (R.shape === 'rect') return Math.abs(x) < R.w / 2 && Math.abs(y) < R.h / 2;
  if (R.shape === 'oct') return Math.abs(x) < R.r && Math.abs(y) < R.r && Math.abs(x) + Math.abs(y) < R.r * 1.42;
  const a = Math.atan2(y, x); return Math.hypot(x, y) < R.r * (.9 + .09 * Math.sin(a * 3 + R.x) + .07 * Math.sin(a * 5 + R.y));
};
const CFG: Record<Style, { shape: Room['shape']; r: [number, number]; lw: number; gap: [number, number] }> = {
  town: { shape: 'circle', r: [17, 17], lw: 6, gap: [8, 8] }, frost: { shape: 'rect', r: [12.5, 14.5], lw: 5.4, gap: [10, 13] }, sun: { shape: 'rect', r: [13, 15.5], lw: 7.5, gap: [8, 11] },
  sky: { shape: 'oct', r: [12, 14.5], lw: 5, gap: [12, 15] }, flesh: { shape: 'blob', r: [13, 16], lw: 6.5, gap: [7, 10] }, king: { shape: 'oct', r: [12.5, 15], lw: 6, gap: [10, 13] },
};

export function makeLayout(zone: number, seed: number): Layout {
  const Z = ZONES[zone], rng = new Rng(seed * 7 + zone * 1013 + 5), C = CFG[Z.style], rooms: Room[] = [], links: Layout['links'] = [], packs: Pack[] = [], props: Prop[] = [], events: MapEvent[] = [];
  const mk = (x: number, y: number, r: number, ang: number, kind: Room['kind'], shape = C.shape, lvl = Z.lvl[0]): Room => ({ x, y, r, w: r * 2.15, h: r * 1.65, ang: shape === 'rect' ? Math.round(ang / (Math.PI / 12)) * (Math.PI / 12) : ang, shape, kind, lvl });
  let arena: Layout['arena'] = null; let nid = 0;
  const ev = (kind: MapEvent['kind'], x: number, y: number, sub: number, room: number) => events.push({ id: nid++, kind, x, y, sub, room });
  if (Z.style === 'town') {
    rooms.push(mk(0, 0, 17, 0, 'town', 'circle'));
    ev('npc', -6.5, -6.2, 0, 0); ev('npc', 7.2, -5.2, 1, 0); ev('npc', -9.2, 3.6, 2, 0); ev('waystone', 0, -11, 0, 0);
  } else {
    const n = Z.rooms; let head = rng.pick([-.5, .4, -2.4, 2.8]) + rng.range(-.2, .2); // hướng đi chung
    rooms.push(mk(0, 0, 7, head, 'start', 'circle'));
    let prev = 0;
    for (let i = 0; i <= n; i++) {
      const boss = i === n, r = boss ? 19 : rng.range(C.r[0], C.r[1]), P = rooms[prev]; const gap = i === 0 && zone === 1 ? 20 : rng.range(C.gap[0], C.gap[1]) + (boss ? 5 : 0); let best: Room | null = null, bh = head;
      for (let t = 0; t < 40; t++) { const a = boss && t < 20 ? -Math.PI / 2 + rng.range(-.8, .8) : head + rng.range(-1, 1) * (t < 20 ? .75 : 1.5), D = P.r + r + gap; const R = mk(P.x + Math.cos(a) * D, P.y + Math.sin(a) * D, r, a, boss ? 'boss' : 'fight', boss ? 'circle' : undefined, Math.round(lerp(Z.lvl[0], Z.lvl[1], Math.min(1, i / (n - .5))))); if (rooms.every((q) => Math.hypot(q.x - R.x, q.y - R.y) > q.r + R.r + 5)) { best = R; bh = a; break; } if (!best) { best = R; bh = a; } }
      rooms.push(best!); const id = rooms.length - 1; links.push({ a: prev, b: id, w: boss ? C.lw + .8 : C.lw, pts: [] }); head = bh + rng.range(-.25, .25); prev = id;
      if (boss) arena = { x: best!.x, y: best!.y, r: 18.2, ang: bh };
    }
    // phòng phụ: rương, đền, chuông
    const mains = rooms.map((_, i) => i).filter((i) => rooms[i].kind === 'fight'); const sides = 2 + (zone > 2 ? 1 : 0); let made = 0;
    for (const i of [...mains].sort(() => rng.next() - .5)) { if (made >= sides) break; const P = rooms[i]; for (let t = 0; t < 24; t++) { const a = rng.range(0, TAU), r = 7.5, D = P.r + r + 7, R = mk(P.x + Math.cos(a) * D, P.y + Math.sin(a) * D, r, a, 'side', C.shape === 'rect' ? 'oct' : C.shape, P.lvl); if (rooms.every((q, k) => Math.hypot(q.x - R.x, q.y - R.y) > q.r + R.r + (k === i ? 2 : 6))) { rooms.push(R); links.push({ a: i, b: rooms.length - 1, w: C.lw * .8, pts: [] }); made++; break; } } }
  }
  // lưới
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of rooms) { const e = Math.max(r.r, r.shape === 'rect' ? Math.hypot(r.w, r.h) / 2 : 0) + 10; x0 = Math.min(x0, r.x - e); y0 = Math.min(y0, r.y - e); x1 = Math.max(x1, r.x + e); y1 = Math.max(y1, r.y + e); }
  const cell = .5, gw = Math.ceil((x1 - x0) / cell), gh = Math.ceil((y1 - y0) / cell), walk = new Uint8Array(gw * gh);
  const paint = (test: (x: number, y: number) => boolean, ax: number, ay: number, bx: number, by: number, v = 1) => { for (let j = Math.max(1, Math.floor((ay - y0) / cell)); j < Math.min(gh - 1, Math.ceil((by - y0) / cell)); j++) for (let i = Math.max(1, Math.floor((ax - x0) / cell)); i < Math.min(gw - 1, Math.ceil((bx - x0) / cell)); i++) if (test(x0 + (i + .5) * cell, y0 + (j + .5) * cell)) walk[j * gw + i] = v; };
  for (const r of rooms) { const e = Math.max(r.r * 1.1, Math.hypot(r.w, r.h) / 2); paint((x, y) => inRoom(r, x, y), r.x - e, r.y - e, r.x + e, r.y + e); }
  for (const l of links) {
    const A = rooms[l.a], B = rooms[l.b], d = Math.hypot(B.x - A.x, B.y - A.y), nx = -(B.y - A.y) / d, ny = (B.x - A.x) / d, bend = Z.style === 'flesh' ? rng.range(-3, 3) : 0; const N = Math.ceil(d / 1.2);
    for (let k = 0; k <= N; k++) { const t = k / N, o = Math.sin(t * Math.PI) * bend; l.pts.push([lerp(A.x, B.x, t) + nx * o, lerp(A.y, B.y, t) + ny * o]); }
    if (bend) for (const [px, py] of l.pts) paint((x, y) => Math.hypot(x - px, y - py) < l.w / 2, px - l.w, py - l.w, px + l.w, py + l.w);
    else { const ux = (B.x - A.x) / d, uy = (B.y - A.y) / d; paint((x, y) => { const q = (x - A.x) * ux + (y - A.y) * uy; return q > 0 && q < d && Math.abs((x - A.x) * nx + (y - A.y) * ny) < l.w / 2; }, Math.min(A.x, B.x) - l.w, Math.min(A.y, B.y) - l.w, Math.max(A.x, B.x) + l.w, Math.max(A.y, B.y) + l.w); }
  }
  const L: Layout = { style: Z.style, zone, seed, cell, gw, gh, ox: x0, oy: y0, walk, sdf: sdfOf(walk, gw, gh, cell), bsdf: new Float32Array(0), rooms, links, packs, props, events, start: Z.style === 'town' ? [0, 4.2] : [0, 0], arena };
  L.bsdf = smooth(L.sdf, gw, gh);
  // vật cản: tránh lối đi giữa các phòng
  const onPath = (x: number, y: number, m: number) => links.some((l) => l.pts.some(([a, b]) => Math.hypot(a - x, b - y) < m));
  const put = (k: string, x: number, y: number, rot: number, s: number, r: number) => { props.push({ k, x, y, rot, s, r }); };
  rooms.forEach((R, i) => {
    if (R.kind === 'town') { put('fire', 0, 0, 0, 1, 1.5); return; }
    const local = (lx: number, ly: number): [number, number] => { const c = Math.cos(R.ang), s = Math.sin(R.ang); return [R.x + lx * c - ly * s, R.y + lx * s + ly * c]; };
    if (R.kind === 'boss') { for (let k = 0; k < 12; k++) { const a = R.ang + Math.PI + (k + .5) / 12 * TAU, x = R.x + Math.cos(a) * (R.r - .4), y = R.y + Math.sin(a) * (R.r - .4); if (!onPath(x, y, 4)) put(k % 3 === 1 ? 'statue' : 'pillar', x, y, a + Math.PI, 1.25, .9); } return; }
    if (R.kind === 'start') return;
    const sym: [number, number][] = [];
    if (R.shape === 'rect') { const nx = R.w > 28 ? 3 : 2; for (let k = 0; k < nx; k++) for (const s of [-1, 1]) sym.push([(k - (nx - 1) / 2) * (R.w / (nx + .4)), s * R.h * .34]); } else if (R.kind === 'fight') for (let k = 0; k < 6; k++) sym.push([Math.cos((k + .5) / 6 * TAU) * R.r * .66, Math.sin((k + .5) / 6 * TAU) * R.r * .66]);
    const kind = rng.pick(['pillar', 'pillar', 'statue', 'pillar']);
    for (const [lx, ly] of sym) { if (rng.chance(.14)) continue; const [x, y] = local(lx, ly); if (!onPath(x, y, 3.1)) put(rng.chance(.2) ? 'rubble' : kind, x, y, kind === 'statue' ? Math.atan2(R.y - y, R.x - x) : R.ang, rng.range(.92, 1.1), .85); }
    const nR = R.kind === 'side' ? 3 : rng.int(5, 8); for (let k = 0; k < nR; k++) { for (let t = 0; t < 12; t++) { const a = rng.range(0, TAU), d = R.r * rng.range(.72, 1.15), x = R.x + Math.cos(a) * d, y = R.y + Math.sin(a) * d, sd = sdfAt(L, x, y); if (sd > .5 && sd < 2.2 && !onPath(x, y, 3.4) && props.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + 1.8)) { put(k < 2 ? 'brazier' : rng.pick(['rock', 'rock', 'grave', 'crate', 'tree', 'brazier']), x, y, rng.range(0, TAU), rng.range(.8, 1.25), .7); break; } } }
    void i;
  });
  // cổng ở đầu hành lang
  for (const l of links) { const A = rooms[l.a], B = rooms[l.b]; if (B.kind === 'fight' && l.a > 0 || B.kind === 'boss') { const N = l.pts.length, k = B.kind === 'boss' ? l.pts.findIndex(([x, y]) => Math.hypot(x - B.x, y - B.y) < B.r + 1.5) : l.pts.findIndex(([x, y]) => !inRoom(A, x, y) && Math.hypot(x - A.x, y - A.y) > A.r * .8); if (k > 0 && k < N) { const [x, y] = l.pts[k], a = Math.atan2(B.y - A.y, B.x - A.x); put('gate', x, y, a, l.w, 0); for (const s of [-1, 1]) put('gatepost', x - Math.sin(a) * s * (l.w / 2 + .1), y + Math.cos(a) * s * (l.w / 2 + .1), a, 1, .7); } } }
  for (const p of props) if (p.r) paint((x, y) => Math.hypot(x - p.x, y - p.y) < p.r, p.x - 2, p.y - 2, p.x + 2, p.y + 2, 0);
  { const q = sdfOf(walk, gw, gh, cell); for (let i = 0; i < q.length; i++) q[i] = Math.min(q[i], L.bsdf[i]); L.sdf = smooth(q, gw, gh, 1); }
  // quái và sự kiện
  if (Z.style !== 'town') {
    let pid = 0; const free = (R: Room, m = .7): [number, number] => { for (let t = 0; t < 40; t++) { const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * R.r * m, x = R.x + Math.cos(a) * d, y = R.y + Math.sin(a) * d; if (sdfAt(L, x, y) > 1.2) return [x, y]; } return [R.x, R.y]; };
    const main = rooms.map((_, i) => i).filter((i) => rooms[i].kind === 'fight');
    main.forEach((ri, k) => {
      const R = rooms[ri], intro = Math.min(Z.foes.length, 1 + Math.floor(k / 1.3) + (zone > 1 ? 1 : 0)), foes = Z.foes.slice(0, Math.max(2, intro)).map((id) => ENEMIES[id]); const lvl = R.lvl;
      const group = (n: number) => { const out: string[] = []; while (out.length < n) { const d = rng.weighted(foes, (e) => e.w ?? 1); for (let j = 0; j < (d.pack ?? 3) && out.length < n; j++) out.push(d.id); } return out; };
      if (zone === 1 && k === 0) { packs.push({ id: pid++, room: ri, x: R.x, y: R.y, foes: ['f_skel', 'f_skel', 'f_skel'], elite: 0, mode: 'rise', lvl, trig: R.r + 3 }); packs.push({ id: pid++, room: ri, x: R.x + Math.cos(R.ang) * 7, y: R.y + Math.sin(R.ang) * 7, foes: ['f_skel', 'f_skel', 'f_archer', 'f_skel'], elite: 0, mode: 'idle', lvl, trig: 9 }); return; }
      if ((zone === 1 && k === 1) || (k === Math.floor(main.length / 2) + 1)) { // cổng mở, cả đám ùa ra
        const nx = links.find((l) => l.a === ri && rooms[l.b].kind !== 'side')!, B = rooms[nx.b], a = Math.atan2(B.y - R.y, B.x - R.x), D = (R.shape === 'rect' ? R.r * .95 : R.r * .85); const mob = zone === 1 ? [...Array(19).fill('f_skel'), ...Array(5).fill('f_archer'), 'f_knight'] : group(24); packs.push({ id: pid++, room: ri, x: R.x + Math.cos(a) * D, y: R.y + Math.sin(a) * D, foes: mob, elite: 0, mode: 'gate', lvl, trig: R.r * .95 }); return; }
      const np = 2 + (k > 1 ? 1 : 0); for (let j = 0; j < np; j++) { const [x, y] = free(R, .78); packs.push({ id: pid++, room: ri, x, y, foes: group(rng.int(6, 8) + (zone > 2 ? 1 : 0)), elite: j === 0 && rng.chance(.55) ? 1 + (rng.chance(.35) ? 1 : 0) : 0, mode: rng.chance(.25) ? 'rise' : 'idle', lvl, trig: 11 }); }
    });
    const kinds = ['shrine', 'bell', 'rift', 'thief', 'shrine', 'chest'] as const; const order = [...kinds].sort(() => rng.next() - .5); let q = 0;
    main.slice(1).forEach((ri) => { const [x, y] = free(rooms[ri], .6); const kd = order[q++ % order.length]; ev(kd, x, y, kd === 'shrine' ? rng.int(0, 4) : 0, ri); });
    rooms.forEach((R, i) => { if (R.kind !== 'side') return; ev(rng.chance(.6) ? 'chest' : 'shrine', R.x, R.y, rng.int(0, 4), i); packs.push({ id: pid++, room: i, x: R.x, y: R.y, foes: [rng.pick(Z.foes), rng.pick(Z.foes), rng.pick(Z.foes), rng.pick(Z.foes)], elite: 1, mode: 'rise', lvl: R.lvl, trig: 8 }); });
  }
  void angDiff; return L;
}
/** Sân thử tròn: dùng cho xem trước kỹ năng và kiểm thử. */
export function makeArena(r = 16, style: Style = 'frost'): Layout {
  const cell = .5, n = Math.ceil((r + 4) * 2 / cell), walk = new Uint8Array(n * n), o = -(r + 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (Math.hypot(o + (i + .5) * cell, o + (j + .5) * cell) < r) walk[j * n + i] = 1;
  const sdf = sdfOf(walk, n, n, cell); return { style, zone: 1, seed: 1, cell, gw: n, gh: n, ox: o, oy: o, walk, sdf, bsdf: smooth(sdf, n, n), rooms: [{ x: 0, y: 0, r, w: r * 2, h: r * 2, ang: 0, shape: 'circle', kind: 'boss', lvl: 1 }], links: [], packs: [], props: [], events: [], start: [0, 0], arena: null };
}
