// Thế giới chiến đấu. Không phụ thuộc three.js: view chỉ đọc trạng thái và hàng đợi sự kiện `ev`.
import type { AnimKey, Elem, Part, StatMods } from '../data/skills.ts';
import { SKILLS } from '../data/skills.ts';
import { CLASSES, DIFFS, ELITE_AFFIX, ENEMIES, MINIONS, SHRINES, SUPPORTS, ZONES, type Attack, type EnemyDef, type Proc } from '../data/content.ts';
import { computeSheet, elemKey, gainXp, resolve, xpUnit, BAG, FLASKS, type Hero, type Inst, type Sheet } from './hero.ts';
import { genItem, passFilter, salvageYield, type Item } from './items.ts';
import { clearLine, makeLayout, sdfAt, sdfGrad, type Layout, type MapEvent, type Pack } from './map.ts';
import { Rng, TAU, angDiff, clamp, lerp, rad } from './util.ts';
import { runPart, type Ctx } from './cast.ts';
import { foeStep, allyStep } from './ai.ts';

export interface Anim { k: string; t: number; dur: number; contact: number; seq: number; heavy: boolean }
export interface Curse { mods: StatMods; t: number }
export interface Unit {
  id: number; kind: 'hero' | 'foe' | 'ally'; key: string; def: EnemyDef | null; mk: string; lvl: number; x: number; y: number; a: number; r: number; hp: number; max: number; sh: number; shT: number; spd: number; scale: number; dmg: number;
  kx: number; ky: number; z: number; mx: number; my: number; anim: Anim; tint: number[]; glow: number[]; ghost: boolean;
  dead: boolean; dt: number; flash: number; flN?: number; stop: number; hitA: number; born: number; bornDur: number;
  burnT: number; burnD: number; bleedT: number; bleedD: number; poiN: number; poiT: number; poiD: number; shockT: number; chillT: number; frz: number; frzImm: number; stun: number; slowT: number; slow: number; curses: Curse[];
  st: 'sleep' | 'idle' | 'chase' | 'wind' | 'act' | 'rec' | 'flee' | 'intro'; sT: number; atk: Attack | null; atkI: number; cds: number[]; aimX: number; aimY: number; pack: number; elite: string[]; aggro: boolean; phase: number; life: number; next: number; owner: number; jump: Jump | null; spiral: { t: number; n: number; a: number } | null; strafe: number; sub?: Part[]; ctx?: Ctx; aTick: number; hx: number; hy: number; stuck: number;
}
export interface Jump { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; h: number; hit?: Set<number>; w?: number; end?: () => void; along?: (u: Unit) => void }
export interface Tele { id: number; k: 'circle' | 'ring' | 'rect' | 'cone'; x: number; y: number; r: number; r2: number; a: number; ang: number; len: number; w: number; t: number; dur: number; v: string; e: Elem; src: number; dmg: number; quiet: boolean; slow: number; fn?: () => void }
export interface Shot { id: number; x: number; y: number; vx: number; vy: number; r: number; life: number; age: number; foe: boolean; v: string; e: Elem; dmg: number; ctx?: Ctx; p?: Part; pierce: number; bounce: number; split: number; back: boolean; ret: boolean; home: number; hit: Map<number, number>; lob: { x0: number; y0: number; x1: number; y1: number; dur: number } | null; wave: number; src: number; z: number; every: number }
export interface Ground { id: number; k: 'zone' | 'wall' | 'beam' | 'spin' | 'orbit' | 'trap'; x: number; y: number; a: number; r: number; w: number; len: number; t: number; dur: number; next: number; tick: number; v: string; e: Elem; ctx: Ctx; p: Part; follow: boolean; n: number; hit: Map<number, number>; arm: number; dead?: boolean }
export interface Drop { id: number; k: 'item' | 'gold' | 'gem' | 'sup' | 'dust' | 'ember' | 'life'; x: number; y: number; t: number; item?: Item; n: number; vx: number; vy: number; hide: boolean; rar: number }
export interface Buff { id: string; mods: StatMods; t: number; dur: number; v: string; aura?: { p: Part; ctx: Ctx; next: number; cost: number }; name: string }
export interface EvState { def: MapEvent; st: 0 | 1 | 2; t: number; n: number }
export interface Corpse { x: number; y: number; max: number; t: number; id: number }
export interface Input { mx: number; my: number; ax: number; ay: number; held: boolean[]; tap: number[]; dodge: number; flask: [boolean, boolean]; interact: boolean; moveTo: [number, number] | null }
export type Ev = { t: string;[k: string]: any };

const foeHp = (l: number) => 25 * Math.pow(1.168, l - 1), foeDmg = (l: number) => 8.6 * Math.pow(1.112, l - 1);
let UID = 1;

export class World {
  rng: Rng; hero: Hero; sheet!: Sheet; L: Layout; pl: Unit; foes: Unit[] = []; allies: Unit[] = []; shots: Shot[] = []; grounds: Ground[] = []; teles: Tele[] = []; drops: Drop[] = []; corpses: Corpse[] = []; buffs: Buff[] = []; ev: Ev[] = []; evs: EvState[] = [];
  sched: { t: number; fn: () => void }[] = []; time = 0; mana = 0; cds: Record<string, number> = {}; insts: (Inst | null)[] = []; dodgeCd = 0; dodgeT = 0; iframe = 0; cast: { i: Inst; t: number; fired: boolean; cx: number; cy: number; slot: number } | null = null; combat = 0; hurtAt = -99; flow = 0; ritual = 0; seq = 0; procCd = new Map<Proc, number>(); flaskHot: [number, number] = [0, 0]; flaskRg: { k: 0 | 1; t: number } | null = null; cheatCd = 0; shotHot = 0;
  input: Input = { mx: 0, my: 0, ax: 1, ay: 0, held: [false, false, false, false, false, false], tap: [0, 0, 0, 0, 0, 0], dodge: 0, flask: [false, false], interact: false, moveTo: null };
  boss: Unit | null = null; bossOn = false; bossDead = false; hazard = 0; packs: (Pack & { live: boolean })[] = []; over = false; dieT = 0; near: EvState | null = null; field: Int16Array = new Int16Array(61 * 61); fx0 = 0; fy0 = 0; fT = 0; slowmo = 0; dmgLog = 0; test = false; combo = 0; comboT = 0; atkTokens = 0; killed = 0;

  constructor(hero: Hero, zone: number, layout?: Layout, seed?: number) {
    this.hero = hero; const sd = seed ?? hero.nextSeed; this.rng = new Rng(sd + 77); this.L = layout ?? makeLayout(zone, sd);
    this.pl = this.unit('hero', CLASSES[hero.cls].model, this.L.start[0], this.L.start[1]); this.pl.r = .5; this.refresh(); this.pl.hp = this.pl.max; this.mana = this.sheet.mana;
    if (!layout) {
      const resume = hero.run && hero.run.zone === zone && hero.run.seed === sd ? hero.run : null;
      if (!resume) hero.run = zone ? { zone, seed: sd, dead: [], used: [], x: this.L.start[0], y: this.L.start[1], boss: false } : null;
      this.packs = this.L.packs.map((p) => ({ ...p, live: false })); if (resume) { this.packs = this.packs.filter((p) => !resume.dead.includes(p.id)); this.pl.x = resume.x; this.pl.y = resume.y; }
      this.evs = this.L.events.map((d) => ({ def: d, st: resume?.used.includes(d.id) ? 2 : 0, t: 0, n: 0 }));
      for (const p of this.packs) if (p.mode === 'idle') this.spawnPack(p);
      const Z = ZONES[zone]; if (Z.boss && this.L.arena) { if (resume?.boss) { this.bossDead = true; this.openPortals(); } else this.spawnBoss(); }
      if (zone && !hero.seen.includes(Z.id)) hero.seen.push(Z.id);
    }
  }
  // ---- tiện ích ----
  emit(e: Ev) { this.ev.push(e); }
  later(t: number, fn: () => void) { if (t <= 0) fn(); else this.sched.push({ t: this.time + t, fn }); }
  id() { return UID++; }
  unit(kind: Unit['kind'], key: string, x: number, y: number): Unit {
    return { id: UID++, kind, key, def: null, mk: '', lvl: 1, x, y, a: 0, r: .5, hp: 1, max: 1, sh: 0, shT: 0, spd: 4, scale: 1, dmg: 0, kx: 0, ky: 0, z: 0, mx: 0, my: 0, anim: { k: '', t: 0, dur: 0, contact: 0, seq: 0, heavy: false }, tint: [1, 1, 1], glow: [0, 0, 0], ghost: false, dead: false, dt: 0, flash: 0, stop: 0, hitA: 0, born: 0, bornDur: 0,
      burnT: 0, burnD: 0, bleedT: 0, bleedD: 0, poiN: 0, poiT: 0, poiD: 0, shockT: 0, chillT: 0, frz: 0, frzImm: 0, stun: 0, slowT: 0, slow: 0, curses: [], st: 'idle', sT: 0, atk: null, atkI: 0, cds: [], aimX: x, aimY: y, pack: -1, elite: [], aggro: false, phase: 0, life: 1e9, next: 0, owner: 0, jump: null, spiral: null, strafe: 1, aTick: 0, hx: x, hy: y, stuck: 0 };
  }
  play(u: Unit, k: string, dur: number, contact: number, heavy = false) { u.anim = { k, t: 0, dur, contact, seq: ++this.seq, heavy }; }
  has(f: string) { return this.sheet.flags.has(f); }
  refresh() { // tính lại chỉ số khi đồ, điểm, buff đổi
    const f = this.pl.max > 1 ? this.pl.hp / this.pl.max : 1; this.sheet = computeSheet(this.hero, this.buffs.map((b) => b.mods)); let life = this.sheet.life; for (const b of this.buffs) if (b.id === 'aura-blood') life *= .8;
    this.pl.max = Math.round(life); this.pl.hp = Math.min(this.pl.max, Math.max(1, f * this.pl.max)); this.mana = Math.min(this.mana, this.manaMax()); this.insts = this.hero.bar.map((id) => (id ? resolve(this.hero, this.sheet, id) : null)); this.pl.spd = this.sheet.move;
  }
  manaMax() { let k = 1; for (const b of this.buffs) if (b.aura && b.id !== 'aura-blood') k -= b.aura.cost / 100; return Math.max(0, Math.round(this.sheet.mana * k)); }
  diff() { return DIFFS[this.hero.diff]; }
  // ---- sinh quái ----
  spawn(id: string, x: number, y: number, lvl: number, opt: { elite?: number; pack?: number; rise?: number } = {}): Unit {
    const d = ENEMIES[id], u = this.unit('foe', d.model, x, y), D = this.diff(); u.def = d; u.lvl = lvl; u.r = d.r * (d.ai === 'boss' ? 1 : 1); u.scale = d.scale; u.max = u.hp = foeHp(lvl) * d.hp * D.hp * (d.ai === 'boss' ? 3.1 : 1); u.dmg = foeDmg(lvl) * d.dmg * D.dmg; u.spd = d.speed * this.rng.range(.92, 1.08); u.tint = d.tint ?? [1, 1, 1]; u.glow = d.glow ?? [0, 0, 0]; u.cds = d.atk.map(() => this.rng.range(0, .8)); u.pack = opt.pack ?? -1; u.a = this.rng.range(0, TAU); u.strafe = this.rng.chance(.5) ? 1 : -1; u.scale *= d.ai === 'boss' ? 1 : this.rng.range(.95, 1.07);
    if (opt.elite) { const pool = [...ELITE_AFFIX]; for (let i = 0; i < opt.elite + (this.hero.diff > 1 ? 1 : 0); i++) u.elite.push(pool.splice(this.rng.int(0, pool.length - 1), 1)[0].id); u.max = u.hp = u.hp * 4.2; u.dmg *= 1.3; u.scale *= 1.28; u.r *= 1.2; if (u.elite.includes('swift')) u.spd *= 1.35; u.glow = opt.elite > 1 ? [.5, .32, .04] : [.12, .2, .55]; }
    if (opt.rise) { u.born = u.bornDur = opt.rise; u.aggro = true; u.st = 'chase'; this.emit({ t: 'rise', x, y, u: u.id }); }
    this.foes.push(u); return u;
  }
  spawnPack(p: Pack & { live: boolean }) {
    p.live = true; p.foes.forEach((id, i) => {
      const place = (rise: number) => { let x = p.x, y = p.y; for (let t = 0; t < 12; t++) { const a = this.rng.range(0, TAU), d = Math.sqrt(this.rng.next()) * (1.6 + p.foes.length * .28); x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d; if (sdfAt(this.L, x, y) > .6) break; } return this.spawn(id, x, y, p.lvl, { elite: i === 0 ? p.elite : 0, pack: p.id, rise }); };
      if (p.mode === 'idle') place(0); else if (p.mode === 'rise') this.later(i * .16, () => place(.95)); else this.later(.6 + i * .11, () => { const u = place(0); u.aggro = true; u.st = 'chase'; });
    });
    if (p.mode === 'gate') this.emit({ t: 'gate', x: p.x, y: p.y });
  }
  spawnBoss() { const Z = ZONES[this.L.zone], A = this.L.arena!; const b = this.spawn(Z.boss, A.x + Math.cos(A.ang) * 4, A.y + Math.sin(A.ang) * 4, Z.lvl[1]); b.a = A.ang; b.st = 'sleep'; b.cds = b.def!.atk.map((a) => a.cd * .3); this.boss = b; }
  openPortals() { const A = this.L.arena!; const mk = (dx: number, sub: number) => this.evs.push({ def: { id: 900 + sub, kind: 'portal', x: A.x + Math.cos(A.ang) * 7 - Math.sin(A.ang) * dx, y: A.y + Math.sin(A.ang) * 7 + Math.cos(A.ang) * dx, sub, room: 0 }, st: 0, t: 0, n: 0 }); mk(-3, 0); if (this.L.zone < ZONES.length - 1) mk(3, this.L.zone + 1); }
  // ---- vòng lặp ----
  step(dt: number) {
    if (this.slowmo > 0) { this.slowmo -= dt; dt *= .28; }
    this.time += dt; this.hero.time += dt; const T = this.time;
    if (this.sched.length) { const due = this.sched.filter((s) => s.t <= T); if (due.length) { this.sched = this.sched.filter((s) => s.t > T); for (const s of due) s.fn(); } }
    if (this.pl.dead) { this.dieT += dt; this.pl.dt += dt; } else this.heroStep(dt);
    this.fT -= dt; if (this.fT <= 0) { this.fT = .22; this.flowField(); }
    this.atkTokens = 0; for (const u of this.foes) if (u.st === 'wind' && !u.dead) this.atkTokens++;
    for (const u of this.foes) { if (u.dead) { u.dt += dt; this.push(u, dt); continue; } if (u !== this.boss && Math.abs(u.x - this.pl.x) + Math.abs(u.y - this.pl.y) > 62) continue; this.common(u, dt); if (!u.dead) foeStep(this, u, dt); }
    for (const u of this.allies) { if (u.dead) { u.dt += dt; continue; } u.life -= dt; if (u.life <= 0) { this.killAlly(u); continue; } this.common(u, dt); allyStep(this, u, dt); }
    this.separate(dt); this.teleStep(dt); this.shotStep(dt); this.groundStep(dt); this.dropStep(dt); this.eventStep(dt); this.bossStep(dt);
    if (this.foes.some((u) => u.dead && u.dt > 2.2)) this.foes = this.foes.filter((u) => !(u.dead && u.dt > 2.2)); if (this.allies.some((u) => u.dead && u.dt > 1.4)) this.allies = this.allies.filter((u) => !(u.dead && u.dt > 1.4));
    for (const c of this.corpses) c.t -= dt; if (this.corpses.length && this.corpses[0].t <= 0) this.corpses.shift(); this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    for (const p of this.packs) if (!p.live && Math.hypot(p.x - this.pl.x, p.y - this.pl.y) < p.trig + (p.mode === 'gate' ? 7 : 0)) this.spawnPack(p);
  }
  common(u: Unit, dt: number) { // trạng thái chung: nhiễm, đẩy lùi, đếm giờ
    if (u.flash > 0) u.flash -= dt; if (u.stop > 0) { u.stop -= dt; return; }
    if (u.born > 0) u.born -= dt; u.anim.t += dt; if (u.shT > 0) { u.shT -= dt; if (u.shT <= 0) u.sh = 0; }
    this.push(u, dt); if (u.stun > 0) u.stun -= dt; if (u.frz > 0) { u.frz -= dt; if (u.frz <= 0) u.frzImm = 1.6; } if (u.frzImm > 0) u.frzImm -= dt; if (u.shockT > 0) u.shockT -= dt; if (u.chillT > 0) u.chillT -= dt; if (u.slowT > 0) u.slowT -= dt;
    if (u.curses.length) { for (const c of u.curses) c.t -= dt; u.curses = u.curses.filter((c) => c.t > 0); }
    if (u.burnT > 0 || u.bleedT > 0 || u.poiT > 0) { u.burnT -= dt; u.bleedT -= dt; u.poiT -= dt; if (u.poiT <= 0) u.poiN = 0; u.aTick -= dt; if (u.aTick <= 0) { u.aTick = .5; const d = (u.burnT > 0 ? u.burnD : 0) + (u.bleedT > 0 ? u.bleedD : 0) + (u.poiT > 0 ? u.poiD * u.poiN : 0); if (d > 0) this.rawHit(u, d * .5, u.poiT > 0 && u.poiD * u.poiN > u.burnD ? 'poison' : u.burnT > 0 ? 'fire' : 'phys', true); } }
  }
  push(u: Unit, dt: number) { if (u.kx || u.ky) { const k = Math.exp(-dt * 7); this.move(u, u.kx * dt, u.ky * dt); u.kx *= k; u.ky *= k; if (Math.hypot(u.kx, u.ky) < .15) u.kx = u.ky = 0; } }
  move(u: Unit, dx: number, dy: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .4)); const R = Math.min(u.r, 1.1); for (let i = 0; i < n; i++) { u.x += dx / n; u.y += dy / n; const s = sdfAt(this.L, u.x, u.y); if (s < R) { const g = sdfGrad(this.L, u.x, u.y); u.x += g[0] * (R - s); u.y += g[1] * (R - s); } }
    if (this.bossOn && this.L.arena && u.kind !== 'ally') { const A = this.L.arena, ex = u.x - A.x, ey = u.y - A.y, d = Math.hypot(ex, ey), m = A.r - u.r; if (d > m) { u.x = A.x + ex / d * m; u.y = A.y + ey / d * m; } }
    if (u.kind === 'foe') for (const g of this.grounds) if (g.k === 'wall' && g.p.block) { const c = Math.cos(g.a), s = Math.sin(g.a), ex = u.x - g.x, ey = u.y - g.y, l = ex * c + ey * s, q = -ex * s + ey * c, h = .7 + u.r; if (Math.abs(l) < g.len / 2 && Math.abs(q) < h) { const o = (h - Math.abs(q)) * (q < 0 ? -1 : 1); u.x += -s * o; u.y += c * o; } }
  }
  separate(dt: number) {
    const a = this.foes.filter((u) => !u.dead && !u.jump && Math.abs(u.x - this.pl.x) < 30 && Math.abs(u.y - this.pl.y) < 30); if (!this.pl.dead) a.push(this.pl); for (const m of this.allies) if (!m.dead && !m.sub) a.push(m); const k = Math.min(1, dt * 12);
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const p = a[i], q = a[j]; let dx = q.x - p.x, dy = q.y - p.y; const m = (p.r + q.r) * (p.kind === 'hero' || q.kind === 'hero' ? .82 : .95); if (Math.abs(dx) > m || Math.abs(dy) > m) continue; let d = Math.hypot(dx, dy); if (d >= m) continue; if (d < .001) { dx = .01; dy = .013; d = .016; } const o = (m - d) * k * .5, wp = p === this.boss || p.st === 'sleep' ? 0 : p.kind === 'hero' ? (this.dodgeT > 0 ? 0 : .35) : 1, wq = q === this.boss || q.st === 'sleep' ? 0 : q.kind === 'hero' ? (this.dodgeT > 0 ? 0 : .35) : 1; if (wp) this.move(p, -dx / d * o * wp * 1.6, -dy / d * o * wp * 1.6); if (wq) this.move(q, dx / d * o * wq * 1.6, dy / d * o * wq * 1.6); }
  }
  flowField() { // BFS quanh người chơi, ô 1 m, để quái tự vòng qua cột và mép
    const N = 61, F = this.field; F.fill(-1); this.fx0 = Math.floor(this.pl.x) - 30; this.fy0 = Math.floor(this.pl.y) - 30; const q = new Int32Array(N * N); let h = 0, t = 0; const s = 30 * N + 30; F[s] = 0; q[t++] = s;
    while (h < t) { const c = q[h++], cx = c % N, cy = (c / N) | 0; for (let k = 0; k < 8; k++) { const nx = cx + [1, -1, 0, 0, 1, 1, -1, -1][k], ny = cy + [0, 0, 1, -1, 1, -1, 1, -1][k]; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const i = ny * N + nx; if (F[i] >= 0 || sdfAt(this.L, this.fx0 + nx + .5, this.fy0 + ny + .5) < .35) continue; F[i] = F[c] + (k > 3 ? 3 : 2); q[t++] = i; } }
  }
  flowDir(x: number, y: number, out: [number, number]) { const N = 61, F = this.field, ix = Math.floor(x) - this.fx0, iy = Math.floor(y) - this.fy0; out[0] = out[1] = 0; if (ix < 1 || iy < 1 || ix >= N - 1 || iy >= N - 1) return false; let best = 32000, bx = 0, by = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = F[(iy + j) * N + ix + i]; if (v >= 0 && v < best && (i || j)) { best = v; bx = i; by = j; } } if (best === 32000) return false; const tx = this.fx0 + ix + bx + .5 - x, ty = this.fy0 + iy + by + .5 - y, l = Math.hypot(tx, ty) || 1; out[0] = tx / l; out[1] = ty / l; return true; }
  // ---- người chơi ----
  heroStep(dt: number) {
    const u = this.pl, I = this.input, S = this.sheet; if (u.flash > 0) u.flash -= dt; if (this.iframe > 0) this.iframe -= dt; if (this.dodgeCd > 0) this.dodgeCd -= dt; if (this.flow > 0) this.flow -= dt; if (this.cheatCd > 0) this.cheatCd -= dt; this.combat -= dt;
    for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt; for (const [p, v] of this.procCd) this.procCd.set(p, v - dt); for (let i = 0; i < 6; i++) if (I.tap[i] > 0) I.tap[i] -= dt; if (I.dodge > 0) I.dodge -= dt;
    let changed = false; for (const b of this.buffs) { if (!b.aura) { b.t -= dt; if (b.t <= 0) changed = true; } else this.auraStep(b, dt); } if (changed) { this.buffs = this.buffs.filter((b) => b.aura || b.t > 0); this.refresh(); }
    // hồi phục
    const half = this.has('lowLife') ? .5 : 1; u.hp = Math.min(u.max, u.hp + u.max * (.004 + (S.s.lifeRegen ?? 0) / 100) * half * dt); this.mana = Math.min(this.manaMax(), this.mana + (S.s.manaRegen + this.sheet.mana * .022) * dt);
    if (this.has('manaShield') && this.time - this.hurtAt > 4 && u.sh < S.mana * .45) { u.sh = S.mana * .45; u.shT = 1e9; this.emit({ t: 'shield', u: u.id }); }
    if (u.shT > 0) { u.shT -= dt; if (u.shT <= 0) u.sh = 0; }
    this.common(u, 0); for (let i = 0; i < 2; i++) if (I.flask[i as 0 | 1]) { I.flask[i as 0 | 1] = false; this.drink(i as 0 | 1); }
    if (this.flaskRg) { const f = this.flaskRg; f.t -= dt; if (f.k === 0) u.hp = Math.min(u.max, u.hp + u.max * .32 * dt); else this.mana = Math.min(this.manaMax(), this.mana + this.sheet.mana * .4 * dt); if (f.t <= 0) this.flaskRg = null; }
    if (I.interact) { I.interact = false; if (this.near) this.interact(this.near); }
    if (u.stop > 0) { u.stop -= dt; return; } u.anim.t += dt; this.push(u, dt);
    const aimA = Math.atan2(I.ay - u.y, I.ax - u.x);
    if (u.jump) { this.jumpStep(u, dt); return; }
    if (u.stun > 0) { u.stun -= dt; u.mx = u.my = 0; return; }
    // lướt: hủy được mọi thứ, trừ đúng khoảnh khắc chạm
    if (I.dodge > 0 && this.dodgeCd <= 0 && !(this.cast && !this.cast.fired && this.cast.t > this.cast.i.contact - .035)) {
      I.dodge = 0; this.cast = null; this.grounds = this.grounds.filter((g) => !(g.k === 'spin' || g.k === 'beam') || g.ctx.src !== u); let dx = I.mx, dy = I.my; if (!dx && !dy) { dx = Math.cos(aimA); dy = Math.sin(aimA); } const l = Math.hypot(dx, dy); u.a = Math.atan2(dy, dx); this.dodgeT = .3; this.iframe = .34; this.dodgeCd = .95; this.play(u, 'dodge', .42, .2); const D = 5.2;
      u.jump = { x0: u.x, y0: u.y, x1: u.x + dx / l * D, y1: u.y + dy / l * D, t: 0, dur: .3, h: 0 }; this.emit({ t: 'dodge', x: u.x, y: u.y, a: u.a }); this.proc('dash', null); this.flow = 2; this.move(u, 0, 0); return;
    }
    this.dodgeT -= dt;
    const c = this.cast; let slowK = 1;
    if (c) {
      c.t += dt; const chan = this.channel(); if (!c.fired) { u.a = Math.atan2(c.cy - u.y, c.cx - u.x); }
      if (!c.fired && c.t >= c.i.contact) { c.fired = true; this.fire(c.i, c.cx, c.cy); }
      slowK = c.fired ? .75 : c.i.heavy ? .12 : .5; if (c.i.heavy && !c.fired && c.i.sk.anim === 'slam') { this.move(u, Math.cos(u.a) * dt * 1.6, Math.sin(u.a) * dt * 1.6); }
      const free = c.fired && c.t >= c.i.contact + (c.i.heavy ? .1 : .02); if (c.t >= c.i.cast || (free && (I.mx || I.my) && !this.wantCast())) { if (c.t >= c.i.cast || c.i.heavy === false) this.cast = null; } void chan;
    }
    if (!this.cast || (this.cast.fired && this.cast.t >= this.cast.i.contact + .1)) { const s = this.wantCast(); if (s >= 0) { const same = this.cast && this.insts[s]?.sk.id === this.cast.i.sk.id; if (!same || !this.cast || this.cast.t >= this.cast.i.cast) this.tryCast(s); } }
    const ch = this.channel(); if (ch) { slowK = ch.k === 'spin' ? .85 : .4; if (ch.k === 'beam') u.a += clamp(angDiff(aimA, u.a), -dt * 5, dt * 5); }
    // di chuyển
    let dx = I.mx, dy = I.my; if (!dx && !dy && I.moveTo) { dx = I.moveTo[0] - u.x; dy = I.moveTo[1] - u.y; if (Math.hypot(dx, dy) < .25) { I.moveTo = null; dx = dy = 0; } }
    const l = Math.hypot(dx, dy); let sp = u.spd * slowK; if (u.slowT > 0) sp *= 1 - u.slow; if (u.chillT > 0) sp *= .75; if (l > .01) { const k = Math.min(1, dt * 22); u.mx = lerp(u.mx, dx / l * sp, k); u.my = lerp(u.my, dy / l * sp, k); if (!this.cast && !(ch && ch.k === 'beam')) u.a += clamp(angDiff(Math.atan2(dy, dx), u.a), -dt * 16, dt * 16); } else { const k = Math.min(1, dt * 26); u.mx = lerp(u.mx, 0, k); u.my = lerp(u.my, 0, k); }
    if (Math.abs(u.mx) + Math.abs(u.my) > .02) this.move(u, u.mx * dt, u.my * dt); else u.mx = u.my = 0;
  }
  channel() { return this.grounds.find((g) => (g.k === 'spin' || g.k === 'beam') && g.ctx.src === this.pl && !g.dead) ?? null; }
  wantCast() { const I = this.input; for (let i = 0; i < 6; i++) if (I.tap[i] > 0 && this.ready(i)) return i; for (let i = 5; i >= 0; i--) if (I.held[i] && this.ready(i)) return i; return -1; }
  cost(i: Inst) { return i.flags.has('ritual') && this.ritual % 3 === 2 ? 0 : i.mana; }
  ready(s: number) { const i = this.insts[s]; if (!i || (this.cds[i.sk.id] ?? 0) > 0 || this.channel()) return false; const c = this.cost(i); return i.flags.has('bloodMagic') ? this.pl.hp > c * 1.0 + 1 : this.mana >= c || this.auraOn(i); }
  auraOn(i: Inst) { const p = i.sk.parts.find((q) => q.k === 'aura'); return !!p && this.buffs.some((b) => b.id === 'aura-' + p.kind); }
  tryCast(s: number) {
    const i = this.insts[s]!, u = this.pl, I = this.input; I.tap[s] = 0; const c = this.cost(i); if (!this.auraOn(i)) { if (i.flags.has('bloodMagic')) u.hp -= c; else this.mana -= c; }
    this.cds[i.sk.id] = Math.max(i.cd, 0); let cx = I.ax, cy = I.ay; u.a = Math.atan2(cy - u.y, cx - u.x); this.cast = { i, t: 0, fired: false, cx, cy, slot: s }; this.play(u, i.sk.anim, i.cast, i.contact, i.heavy); this.emit({ t: 'cast', id: i.sk.id, e: i.sk.elem, anim: i.sk.anim, x: u.x, y: u.y, a: u.a, contact: i.contact, heavy: i.heavy, tier: i.sk.tier });
  }
  fire(i: Inst, cx: number, cy: number) {
    const u = this.pl; const mul = (i.flags.has('ritual') && this.ritual++ % 3 === 2 ? 2 : 1) * (this.has('flow') && this.flow > 0 ? 1.6 : 1); this.flow = Math.min(this.flow, 0); if (i.flags.has('guard')) { u.sh = Math.max(u.sh, u.max * .06); u.shT = 4; }
    const d = Math.hypot(cx - u.x, cy - u.y), R = 15; if (d > R) { cx = u.x + (cx - u.x) / d * R; cy = u.y + (cy - u.y) / d * R; }
    const ctx: Ctx = { i, src: u, x: u.x, y: u.y, a: Math.atan2(cy - u.y, cx - u.x), cx, cy, hx: cx, hy: cy, mul, depth: 0, hero: true }; this.emit({ t: 'contact', id: i.sk.id, e: i.sk.elem, heavy: i.heavy, x: u.x, y: u.y, a: ctx.a, tier: i.sk.tier }); const again = (c: Ctx) => { for (const p of i.sk.parts) runPart(this, p, c); };
    if (i.flags.has('trapify') && !i.sk.parts.some((p) => ['aura', 'buff', 'shield', 'heal', 'summon', 'trap', 'turret'].includes(p.k))) runPart(this, { k: 'trap', at: 'cur', n: 1, r: 1.9, arm: .35, dur: 14, sub: i.sk.parts }, ctx);
    else if (i.flags.has('totem') && !i.sk.parts.some((p) => ['aura', 'buff', 'shield', 'heal', 'summon', 'turret'].includes(p.k))) runPart(this, { k: 'turret', at: 'cur', kind: 'idol', dur: 6, rate: Math.max(.6, i.cast * 1.7), sub: i.sk.parts }, ctx);
    else { again(ctx); const n = (i.flags.has('echo') ? 1 : 0); const ec = (i.s.echo ?? 0) + (i.flags.has('echo12') && i.sk.anim === 'slash' ? 12 : 0); if ((n || this.rng.chance(ec / 100)) && !i.sk.parts.some((p) => ['aura', 'leap', 'blink', 'summon', 'beam', 'spin'].includes(p.k))) this.later(Math.max(.22, i.cast * .6), () => { if (u.dead) return; this.emit({ t: 'echo', x: u.x, y: u.y, a: ctx.a, anim: i.sk.anim }); again({ ...ctx, x: u.x, y: u.y, mul: mul * .65, depth: 0 }); }); }
    this.proc('cast', null, ctx);
  }
  jumpStep(u: Unit, dt: number) { const j = u.jump!; const p0 = j.t / j.dur; j.t += dt; const p = Math.min(1, j.t / j.dur), e = (x: number) => (j.h ? x : 1 - (1 - x) ** 1.8), k = e(p) - e(p0); const ox = u.x, oy = u.y; if (j.h) { u.x += (j.x1 - j.x0) * k; u.y += (j.y1 - j.y0) * k; u.z = Math.sin(p * Math.PI) * j.h; } else this.move(u, (j.x1 - j.x0) * k, (j.y1 - j.y0) * k); u.mx = (u.x - ox) / Math.max(dt, .001); u.my = (u.y - oy) / Math.max(dt, .001); j.along?.(u); if (p >= 1) { u.jump = null; u.z = 0; this.move(u, 0, 0); j.end?.(); } }
  drink(k: 0 | 1) { const f = this.hero.flask; if (f[k] < 1 || (this.flaskRg && this.flaskRg.k === k) || (k === 0 ? this.pl.hp >= this.pl.max * .98 : this.mana >= this.manaMax() * .98)) return; f[k]--; this.flaskRg = { k, t: 1.4 }; if (k === 0) this.pl.hp = Math.min(this.pl.max, this.pl.hp + this.pl.max * .15); this.emit({ t: 'drink', k, x: this.pl.x, y: this.pl.y }); }
  auraStep(b: Buff, dt: number) { const A = b.aura!, p = A.p; if (!p.r) return; A.next -= dt; if (A.next <= 0) { A.next = p.tick ?? 1; const rr = p.r * this.aoe(A.ctx.i); for (const f of this.foes) if (!f.dead && !f.born && Math.hypot(f.x - this.pl.x, f.y - this.pl.y) < rr + f.r) { if (p.slow) { f.slowT = 1.2; f.slow = Math.max(f.slow, p.slow / 100); } if (p.m) this.hit(f, A.ctx, p, p.m); } } }
  aoe(i: Inst) { return Math.sqrt(Math.max(.3, 1 + (i.s.aoe ?? 0) / 100)); }
  addBuff(b: Buff) { const o = this.buffs.findIndex((x) => x.id === b.id); if (o >= 0) this.buffs[o] = b; else this.buffs.push(b); this.refresh(); this.emit({ t: 'buff', v: b.v, u: this.pl.id }); }
  // ---- sát thương ----
  /** Sát thương từ kỹ năng của người chơi (hoặc triệu hồi) lên quái. */
  hit(f: Unit, c: Ctx, p: Part, m = p.m ?? 1, opt: { zone?: boolean; dir?: number } = {}) {
    if (f.dead || f.st === 'sleep' && !this.bossOn && f === this.boss) return; const i = c.i, s = i.s, F = i.flags, g = (k: string) => s[k] ?? 0, e: Elem = p.e ?? i.sk.elem, R = this.rng;
    if (m <= 0) { this.applySt(f, c, p, e, 0); return; }
    const min = c.minion; let inc = min ? g('minionPct') : g('dmgPct') + g(elemKey(e)); const k = p.k; if (!min) { if (k === 'arc' || k === 'dash' || k === 'spin') inc += g('meleePct'); if (k === 'proj') inc += g('projPct'); if (['nova', 'zone', 'rain', 'det', 'line', 'leap'].includes(k)) inc += g('areaPct'); if (opt.zone) inc += g('dotPct'); if (c.trap) inc += g('trapPct'); }
    let d = i.base * m * c.mul * (1 + inc / 100) * (1 + g('more') / 100) * R.range(.92, 1.08); const hf = f.hp / f.max;
    if (F.has('zoneLord')) d *= opt.zone ? 1.5 : .8; if (F.has('lowLife')) d *= 1 + (1 - this.pl.hp / this.pl.max) * .7; if (F.has('circuit') && e !== 'light') d *= .8; if (F.has('trapper') && !c.trap) d *= .7; if (F.has('doublePoison') && !opt.zone) d *= .75; if (F.has('overlord') && !min) d *= .55; if (F.has('cull') && hf < .35) d *= 1.6; if (F.has('debt')) d *= 1 + f.curses.length * .15; if (F.has('winter') && Math.hypot(f.x - this.pl.x, f.y - this.pl.y) < 8) d *= 1.15;
    if (p.per) { const near = (r: number) => this.foes.filter((q) => !q.dead && Math.hypot(q.x - f.x, q.y - f.y) < r).length; switch (p.per) { case 'low': if (hf < .35) d *= 2; break; case 'far': d *= 1 + Math.min(1.2, Math.hypot(f.x - this.pl.x, f.y - this.pl.y) / 12); break; case 'chill': if (f.chillT > 0 || f.frz > 0) d *= 1.6; break; case 'burn': if (f.burnT > 0) d *= 1.5; break; case 'bleed': if (f.bleedT > 0) d *= 1.6; break; case 'shock': if (f.shockT > 0) d *= 1.6; break; case 'poison': if (f.poiN > 0) d *= 1 + Math.min(1.5, f.poiN * .12); break; case 'many': d *= 1 + Math.min(1.2, near(4) * .12); break; case 'near': if (Math.hypot(f.x - this.pl.x, f.y - this.pl.y) < 3.5) d *= 1.5; break; case 'missing': d *= 1 + (1 - hf) * 1.5; break; } }
    let cc = g('critChance'), take = 0; for (const q of f.curses) { cc += q.mods.critOn ?? 0; take += (q.mods.takeAll ?? 0) + (e === 'cold' ? q.mods.takeCold ?? 0 : 0); } take *= 1 + g('cursePct') / 100; if (f.shockT > 0) take += 20; d *= 1 + take / 100;
    if (F.has('opener')) cc = hf > .85 ? 100 : hf < .3 ? 0 : cc; let crit = !min && R.chance(cc / 100); const nc = this.buffs.find((b) => b.mods.nextCrit); if (nc && !min && !c.depth && !opt.zone) { crit = true; if (!this.sched.some((q) => (q as any).nc)) this.later(.08, () => { this.buffs = this.buffs.filter((b) => b !== nc); this.refresh(); }); } if (crit) d *= 1.0 + g('critMult') / 100;
    if (f.elite.includes('tough')) d *= .65; const heavy = i.heavy && !opt.zone;
    const kb = (p.kb ?? 0) + (opt.zone ? 0 : g('kb')); const dir = opt.dir ?? Math.atan2(f.y - c.src.y, f.x - c.src.x); if (kb && f !== this.boss) { const w = f.elite.length ? .5 : f.scale > 1.1 ? .7 : 1; f.kx += Math.cos(dir) * kb * w * 1.5; f.ky += Math.sin(dir) * kb * w * 1.5; }
    f.hitA = dir; const st = (p.stun ?? 0) + (opt.zone ? 0 : g('stun')); if (st) { const x = st * (1 + g('stunPct') / 100) * (f === this.boss ? 0 : f.elite.length ? .5 : 1); if (x > f.stun) { f.stun = x; if (f.st === 'wind') { f.st = 'chase'; f.atk = null; this.teles = this.teles.filter((q) => q.src !== f.id); } } }
    this.applySt(f, c, p, e, d); const lch = (p.leech ?? 0) * 100 + (min ? 0 : g('leechPct')); if (lch && !F.has('debt') && !this.pl.dead) { this.pl.hp = Math.min(this.pl.max, this.pl.hp + Math.min(d * lch / 100, this.pl.max * .06)); if (p.leech) this.emit({ t: 'leech', x: f.x, y: f.y }); }
    this.rawHit(f, d, e, !!opt.zone, crit, heavy, dir, c); if (!f.aggro) this.alert(f);
    if (!opt.zone) { const hs = heavy ? .08 : .042; if (f !== this.boss) f.stop = Math.max(f.stop, hs + (crit ? .03 : 0)); if (!min && c.src === this.pl && ['arc', 'dash', 'line', 'nova', 'leap'].includes(k)) this.pl.stop = Math.max(this.pl.stop, hs * .8); }
    if (!c.depth) { this.proc('hit', f, c); if (crit) this.proc('crit', f, c); } if (f.dead && !c.depth && F.has('chainExplode')) this.boom(f, .22, 3, 'fire', c); return d;
  }
  boom(f: Unit, k: number, r: number, v: string, c: Ctx) { this.emit({ t: 'fx', k: 'nova', x: f.x, y: f.y, r, v, e: c.i.sk.elem }); for (const q of this.foes) if (!q.dead && Math.hypot(q.x - f.x, q.y - f.y) < r + q.r) this.rawHit(q, Math.min(f.max, this.pl.max * 40) * k, c.i.sk.elem, false, false, false, Math.atan2(q.y - f.y, q.x - f.x), { ...c, depth: 1 }); }
  applySt(f: Unit, c: Ctx, p: Part, e: Elem, d: number) {
    const s = c.i.s, F = c.i.flags, R = this.rng, base = c.i.base * c.mul * (1 + ((s.dotPct ?? 0) + (s.dmgPct ?? 0) + (s[elemKey(e)] ?? 0)) / 100) * (1 + (s.more ?? 0) / 100); const ch = (p.st ?? (d > 0 ? 18 : 0)) + (s.statusPct ?? 0), dur = 1 + (s.durPct ?? 0) / 100, boss = f === this.boss; if (p.slow) { f.slowT = Math.max(f.slowT, .8); f.slow = Math.max(f.slow, p.slow / 100 * (boss ? .4 : 1)); }
    const go = (el: Elem, always: boolean) => { if (!always && !R.chance(ch / 100)) return; switch (el) {
      case 'fire': if (F.has('shatter')) return; f.burnD = Math.max(f.burnT > 0 ? f.burnD : 0, base * .32); f.burnT = 3 * dur; break;
      case 'phys': f.bleedD = Math.max(f.bleedT > 0 ? f.bleedD : 0, base * .3); f.bleedT = 3.5 * dur; break;
      case 'cold': if (f.chillT > 0 && f.frzImm <= 0 && f.frz <= 0) { f.frz = boss ? .35 : (f.elite.length ? .7 : 1.4) * dur; if (boss) f.frzImm = 6; this.emit({ t: 'freeze', u: f.id, x: f.x, y: f.y, r: f.r }); if (f.st === 'wind' && !boss) { f.st = 'chase'; f.atk = null; this.teles = this.teles.filter((q) => q.src !== f.id); } } f.chillT = 2.5 * dur; break;
      case 'light': f.shockT = 3.5 * dur; break; case 'poison': f.poiD = Math.max(f.poiN ? f.poiD : 0, base * .14); f.poiN = Math.min(30, f.poiN + (F.has('doublePoison') ? 3 : 1)); f.poiT = 4 * dur; break; case 'shadow': f.curses.length < (F.has('debt') ? 30 : 6) && f.curses.push({ mods: { weak: 8, takeAll: 4 }, t: 4 * dur }); break; } };
    go(e, false); if (F.has('addFire')) go('fire', true); if (F.has('addCold')) go('cold', true); if (F.has('addLight')) go('light', true); if (F.has('addPoison')) go('poison', true);
  }
  rawHit(f: Unit, d: number, e: Elem, dot: boolean, crit = false, heavy = false, dir = 0, c?: Ctx) {
    if (f.dead) return; f.hp -= d; this.dmgLog += d; if (!dot && this.time > (f.flN ?? 0)) { f.flash = .07; f.flN = this.time + .2; } this.emit({ t: 'hit', x: f.x, y: f.y, z: f.scale, d, e, crit, dot, u: f.id, a: dir, heavy, r: f.r }); if (f.def?.id === 'thief' && !dot && this.rng.chance(.35)) this.dropAt({ k: 'gold', n: Math.round(this.rng.range(2, 5) * (2 + f.lvl)) }, f.x, f.y);
    if (f.hp <= 0) { if (this.test) { f.hp = f.max; this.emit({ t: 'die', u: f.id, x: f.x, y: f.y, r: f.r, e }); if (!c?.depth) this.proc('kill', f, c); this.corpses.push({ x: f.x, y: f.y, max: f.max, t: 9, id: f.id }); return; } this.kill(f, e, dir, heavy, c); }
  }
  kill(f: Unit, e: Elem, dir: number, heavy: boolean, c?: Ctx) {
    f.dead = true; f.dt = 0; f.hp = 0; this.killed++; const fz = f.frz > 0; f.kx += Math.cos(dir) * (heavy ? 9 : 5.5); f.ky += Math.sin(dir) * (heavy ? 9 : 5.5); if (f === this.boss) f.kx = f.ky = 0; this.teles = this.teles.filter((q) => q.src !== f.id); f.atk = null; f.spiral = null; f.jump = null; f.z = 0;
    this.emit({ t: 'die', u: f.id, x: f.x, y: f.y, r: f.r, e, a: dir, heavy, fz, kind: f.def!.death ?? '', boss: f === this.boss, elite: f.elite.length }); this.corpses.push({ x: f.x, y: f.y, max: f.max, t: 9, id: f.id }); if (this.corpses.length > 40) this.corpses.shift();
    const h = this.hero, D = this.diff(); h.kills++; this.combo++; this.comboT = 3; if (this.comboT > 0 && this.combo % 6 === 0) { const k = h.flask[0] <= h.flask[1] ? 0 : 1; if (h.flask[k] < FLASKS) h.flask[k]++; }
    if (this.sheet.s.onKill) this.pl.hp = Math.min(this.pl.max, this.pl.hp + this.sheet.s.onKill); if (this.has('shatter') && fz && c) this.boom(f, .3, 3.2, 'crystal', c); if (!c?.depth) this.proc('kill', f, c);
    if (f.elite.includes('nova')) this.tele({ k: 'circle', x: f.x, y: f.y, r: 3.2, dur: .9, v: 'fire', e: 'fire', dmg: f.dmg * 1.3, src: 0 });
    const over = clamp(1 - (h.lvl - f.lvl - 3) * .15, .1, 1); const up = gainXp(h, Math.round(f.def!.xp * xpUnit(f.lvl) * D.xp * over * (f.elite.length ? 4 : 1) * (1 + (this.sheet.s.xpPct ?? 0) / 100))); if (up) { this.refresh(); this.pl.hp = this.pl.max; this.mana = this.manaMax(); h.flask = [FLASKS, FLASKS]; this.emit({ t: 'level', x: this.pl.x, y: this.pl.y, lvl: h.lvl }); }
    this.loot(f); const p = f.pack; if (p >= 0 && h.run && !this.foes.some((q) => !q.dead && q.pack === p) && !this.sched.length) h.run.dead.push(p);
    if (f === this.boss) { this.slowmo = .55; this.bossOn = false; this.bossDead = true; this.hazard = 0; const Z = ZONES[this.L.zone]; if (!h.bosses.includes(Z.id)) { h.bosses.push(Z.id); h.pp += 2; h.sp += 2; h.ap++; h.gems += 2; } h.unlocked = Math.max(h.unlocked, Math.min(ZONES.length - 1, this.L.zone + 1)); if (h.run) h.run.boss = true; for (const q of this.foes) if (!q.dead && q !== f) this.kill(q, 'phys', 0, false); this.shots = []; this.teles = []; this.emit({ t: 'bossDead', x: f.x, y: f.y, name: f.def!.name }); this.later(1.6, () => this.openPortals()); }
  }
  proc(on: Proc['on'], f: Unit | null, c?: Ctx) { for (const p of this.sheet.procs) { if (p.on !== on || (this.procCd.get(p) ?? 0) > 0 || !this.rng.chance(p.p / 100)) continue; this.procCd.set(p, p.icd); this.runProc(p, f, c); } }
  runProc(p: Proc, f: Unit | null, c?: Ctx) { const sk = { ...SKILLS[0], id: 'proc', elem: p.elem, dmg: p.dmg, parts: [p.part] }, base = this.sheet.wdmg * p.dmg * (1 + .05 * (this.hero.lvl - 1)); const i: Inst = { sk, lv: 1, s: this.sheet.s, flags: this.sheet.flags, base, mana: 0, cd: 0, cast: .3, contact: .1, heavy: false }; const u = this.pl; runPart(this, p.part, { i, src: u, x: u.x, y: u.y, a: u.a, cx: c?.cx ?? u.x, cy: c?.cy ?? u.y, hx: f?.x ?? c?.cx ?? u.x, hy: f?.y ?? c?.cy ?? u.y, mul: 1, depth: 1, hero: true }); }
  hurt(d: number, e: Elem, src: Unit | null, opt: { slow?: number; dir?: number; kb?: number } = {}) { // người chơi trúng đòn
    const u = this.pl; if (u.dead || this.iframe > 0 || u.jump?.h) { if (this.iframe > 0 && !u.dead) this.emit({ t: 'evade', x: u.x, y: u.y }); return; } const S = this.sheet; if (this.rng.chance(S.dodge / 100)) { this.emit({ t: 'text', x: u.x, y: u.y, s: 'Né' }); return; }
    if (src) { let w = 0; for (const q of src.curses) w += q.mods.weak ?? 0; d *= 1 - Math.min(.6, w / 100); } d *= 1 - S.dr; if (e !== 'phys') d *= 1 - clamp(S.s.resAll ?? 0, 0, 75) / 100; if (this.test) d = 0; this.hurtAt = this.time; this.combat = 4; if (u.sh > 0) { const a = Math.min(u.sh, d); u.sh -= a; d -= a; if (u.sh <= 0) { u.shT = 0; this.shieldEnd(); } }
    u.hp -= d; u.flash = .1; if (opt.dir !== undefined) u.hitA = opt.dir; if (opt.slow) { u.slowT = 1.6; u.slow = opt.slow; } if (opt.kb && !this.has('rooted') && !S.s.ccImmune) { u.kx += Math.cos(opt.dir ?? 0) * opt.kb; u.ky += Math.sin(opt.dir ?? 0) * opt.kb; } this.emit({ t: 'hurt', d, x: u.x, y: u.y, e, big: d > u.max * .16, a: opt.dir ?? 0 }); if (src?.elite.includes('vamp')) src.hp = Math.min(src.max, src.hp + src.max * .06);
    if (S.s.thorns && src && !src.dead && src !== this.boss) this.rawHit(src, S.wdmg * S.s.thorns, 'phys', false, false, false, Math.atan2(src.y - u.y, src.x - u.x)); this.proc('hurt', src);
    if (u.hp <= 0) { if (this.has('cheatDeath') && this.cheatCd <= 0) { u.hp = u.max * .3; this.cheatCd = 60; this.iframe = 1.2; this.emit({ t: 'cheat', x: u.x, y: u.y }); return; } u.hp = 0; u.dead = true; u.dt = 0; this.cast = null; this.hero.deaths++; this.hero.gold = Math.floor(this.hero.gold * .94); this.dieT = 0; this.play(u, 'death', 2, 1); this.emit({ t: 'heroDie', x: u.x, y: u.y }); }
  }
  shieldCtx: { sub: Part[]; ctx: Ctx } | null = null;
  shieldEnd() { const s = this.shieldCtx; this.shieldCtx = null; this.emit({ t: 'shieldBreak', x: this.pl.x, y: this.pl.y }); if (s) for (const p of s.sub) runPart(this, p, { ...s.ctx, x: this.pl.x, y: this.pl.y, depth: 1 }); }
  hurtAlly(u: Unit, d: number) { if (u.dead) return; u.hp -= d; u.flash = .08; if (u.hp <= 0) this.killAlly(u); }
  killAlly(u: Unit) { u.dead = true; u.dt = 0; this.emit({ t: 'allyDie', x: u.x, y: u.y, u: u.id }); }
  revive() { // về lại đầu phòng đang đánh, trùm hồi đầy
    const u = this.pl; let bx = this.L.start[0], by = this.L.start[1], bd = 1e9; for (const r of this.L.rooms) { if (r.kind === 'boss' || r.kind === 'side') continue; const d = Math.hypot(r.x - u.x, r.y - u.y); const live = this.foes.some((f) => !f.dead && Math.hypot(f.x - r.x, f.y - r.y) < r.r + 6); if (!live && d < bd) { bd = d; bx = r.x; by = r.y; } } u.x = bx; u.y = by; u.dead = false; u.hp = u.max; this.mana = this.manaMax(); this.hero.flask = [FLASKS, FLASKS]; this.flaskRg = null; u.kx = u.ky = u.stun = u.slowT = u.chillT = 0; u.jump = null; u.z = 0; u.anim.k = ''; this.iframe = 2; this.hero.flask = [FLASKS, FLASKS]; this.shots = []; this.teles = []; if (this.boss && !this.bossDead) { this.foes = this.foes.filter((f) => f !== this.boss && Math.hypot(f.x - this.L.arena!.x, f.y - this.L.arena!.y) > 20); this.bossOn = false; this.hazard = 0; this.spawnBoss(); } this.move(u, 0, 0); this.emit({ t: 'revive', x: u.x, y: u.y });
  }
  alert(f: Unit) { for (const q of this.foes) if (!q.aggro && !q.dead && q !== this.boss && (q === f || (q.pack === f.pack && f.pack >= 0) || Math.hypot(q.x - f.x, q.y - f.y) < 5)) { q.aggro = true; if (q.st === 'idle') { q.st = 'chase'; q.sT = 0; } } }
  // ---- báo đòn ----
  tele(o: Partial<Tele> & Pick<Tele, 'k' | 'x' | 'y' | 'dur' | 'dmg'>): Tele { const t: Tele = { id: UID++, r: 1, r2: 0, a: 0, ang: 60, len: 0, w: 0, t: 0, v: '', e: 'phys', src: 0, quiet: false, slow: 0, ...o }; this.teles.push(t); return t; }
  inTele(q: Tele, x: number, y: number, r: number) { const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy); switch (q.k) { case 'circle': return d < q.r + r * .4; case 'ring': return d < q.r + r * .4 && d > q.r2 - r * .4; case 'cone': return d < q.r + r * .4 && (Math.abs(angDiff(Math.atan2(dy, dx), q.a)) < rad(q.ang) / 2 + .06 || d < r); default: { const c = Math.cos(q.a), s = Math.sin(q.a), l = dx * c + dy * s, w = -dx * s + dy * c; return l > -r * .4 && l < q.len + r * .4 && Math.abs(w) < q.w / 2 + r * .4; } } }
  teleStep(dt: number) { if (!this.teles.length) return; const done: Tele[] = []; for (const q of this.teles) { q.t += dt; if (q.t >= q.dur) done.push(q); } if (!done.length) return; this.teles = this.teles.filter((q) => q.t < q.dur); for (const q of done) { this.emit({ t: 'telehit', k: q.k, x: q.x, y: q.y, r: q.r, r2: q.r2, a: q.a, ang: q.ang, len: q.len, w: q.w, v: q.v, e: q.e, quiet: q.quiet }); const s = this.foes.find((u) => u.id === q.src) ?? null; if (q.dmg > 0) { if (this.inTele(q, this.pl.x, this.pl.y, this.pl.r)) this.hurt(q.dmg, q.e, s, { slow: q.slow || (s?.elite.includes('frost') ? .35 : 0), dir: q.k === 'rect' || q.k === 'cone' ? q.a : Math.atan2(this.pl.y - q.y, this.pl.x - q.x), kb: q.quiet ? 1.5 : 5 }); for (const m of this.allies) if (!m.dead && this.inTele(q, m.x, m.y, m.r)) this.hurtAlly(m, q.dmg); } q.fn?.(); } }
  // ---- đạn ----
  shotStep(dt: number) {
    if (!this.shots.length) return; const L = this.L; for (const s of this.shots) { s.age += dt; s.life -= dt;
      if (s.lob) { const p = Math.min(1, s.age / s.lob.dur); s.x = lerp(s.lob.x0, s.lob.x1, p); s.y = lerp(s.lob.y0, s.lob.y1, p); s.z = Math.sin(p * Math.PI) * 3 + (1 - p); if (p >= 1) { s.life = -1; this.shotEnd(s, null); } continue; }
      if (s.home) { let b: Unit | null = null, bd = 9; if (s.foe) b = this.pl; else for (const f of this.foes) if (!f.dead && !f.born && (s.hit.get(f.id) ?? 0) < this.time) { const d = Math.hypot(f.x - s.x, f.y - s.y); if (d < bd) { bd = d; b = f; } } if (b) { const v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), t = Math.atan2(b.y - s.y, b.x - s.x), n = a + clamp(angDiff(t, a), -s.home * dt, s.home * dt); s.vx = Math.cos(n) * v; s.vy = Math.sin(n) * v; } }
      if (s.ret) { const d = Math.hypot(this.pl.x - s.x, this.pl.y - s.y), v = Math.max(14, Math.hypot(s.vx, s.vy)); s.vx = (this.pl.x - s.x) / d * v; s.vy = (this.pl.y - s.y) / d * v; if (d < .8) s.life = -1; }
      let vx = s.vx, vy = s.vy; if (s.wave) { const w = Math.cos(s.age * 9) * s.wave * 5, l = Math.hypot(vx, vy); vx += -s.vy / l * w; vy += s.vx / l * w; } s.x += vx * dt; s.y += vy * dt;
      if (sdfAt(L, s.x, s.y) < -.6 && !s.ret) { if (s.back && !s.foe) { s.ret = true; s.hit.clear(); s.life = 3; } else if (s.bounce > 0 && !s.foe) { s.bounce--; const g = sdfGrad(L, s.x, s.y), k = s.vx * g[0] + s.vy * g[1]; if (k < 0) { s.vx -= 2 * k * g[0]; s.vy -= 2 * k * g[1]; } } else { s.life = -1; this.shotEnd(s, null); continue; } }
      if (s.foe) { if (Math.hypot(this.pl.x - s.x, this.pl.y - s.y) < s.r + this.pl.r * .8 && !this.pl.dead && this.time >= this.shotHot) { if (this.iframe <= 0 && s.src === this.boss?.id) this.shotHot = this.time + .45; /* một loạt đạn của trùm không trúng dồn */ if (this.iframe <= 0) s.life = -1; this.hurt(s.dmg, s.e, this.foes.find((u) => u.id === s.src) ?? null, { dir: Math.atan2(s.vy, s.vx), kb: 1.5 }); if (s.life < 0) this.emit({ t: 'shotHit', x: s.x, y: s.y, v: s.v, e: s.e, r: s.r }); } else { for (const m of this.allies) if (!m.dead && Math.hypot(m.x - s.x, m.y - s.y) < s.r + m.r) { this.hurtAlly(m, s.dmg); s.life = -1; break; } if (this.grounds.some((g) => g.k === 'wall' && g.p.block && Math.abs(-(s.x - g.x) * Math.sin(g.a) + (s.y - g.y) * Math.cos(g.a)) < .7 && Math.hypot(s.x - g.x, s.y - g.y) < g.len / 2)) s.life = -1; } continue; }
      const p = s.p!, tk = p.tick ?? 0; for (const f of this.foes) { if (f.dead || f.born > .3 || Math.abs(f.x - s.x) > 4 || (s.hit.get(f.id) ?? 0) > this.time) continue; if (Math.hypot(f.x - s.x, f.y - s.y) > s.r + f.r) continue; s.hit.set(f.id, tk ? this.time + tk : 1e9); if (p.boom) { s.life = -1; this.shotEnd(s, f); break; } this.hit(f, s.ctx!, p, p.m ?? 1, { dir: Math.atan2(s.vy, s.vx) }); this.emit({ t: 'shotHit', x: s.x, y: s.y, v: s.v, e: s.e, r: s.r }); if (s.ctx!.i.flags.has('projBoom') && !s.ctx!.depth) { this.emit({ t: 'fx', k: 'nova', x: s.x, y: s.y, r: 1.8, v: 'fire', e: s.e }); for (const q of this.foes) if (!q.dead && q !== f && Math.hypot(q.x - s.x, q.y - s.y) < 1.8 + q.r) this.hit(q, { ...s.ctx!, depth: 1 }, { k: 'nova' }, (p.m ?? 1) * .45); }
        if (s.split > 0) { for (let i = 0; i < s.split; i++) { const a = Math.atan2(s.vy, s.vx) + (i - (s.split - 1) / 2) * .7 + (s.split === 1 ? .4 : 0), v = Math.hypot(s.vx, s.vy); this.shots.push({ ...s, id: UID++, split: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hit: new Map([[f.id, 1e9]]), life: Math.min(s.life, .6), pierce: 0, bounce: 0, back: false }); } s.split = 0; }
        if (s.bounce > 0) { let b: Unit | null = null, bd = 9; for (const q of this.foes) if (!q.dead && q !== f && (s.hit.get(q.id) ?? 0) < this.time) { const d = Math.hypot(q.x - s.x, q.y - s.y); if (d < bd) { bd = d; b = q; } } s.bounce--; if (b) { const v = Math.hypot(s.vx, s.vy), a = Math.atan2(b.y - s.y, b.x - s.x); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; s.life = Math.max(s.life, .6); break; } }
        if (s.pierce-- <= 0) { if (s.back && !s.ret) { s.ret = true; s.pierce = 99; s.hit.clear(); s.life = 3; } else { s.life = -1; this.shotEnd(s, f); } break; } }
      if (s.life <= 0 && s.life > -1) { if (s.back && !s.ret) { s.ret = true; s.pierce = 99; s.hit.clear(); s.life = 3; } else { s.life = -1; this.shotEnd(s, null); } }
    } this.shots = this.shots.filter((s) => s.life > 0);
  }
  shotEnd(s: Shot, f: Unit | null) { if (s.foe || !s.p) { this.emit({ t: 'shotHit', x: s.x, y: s.y, v: s.v, e: s.e, r: s.r }); return; } const p = s.p, c = s.ctx!; if (p.boom) { const r = p.boom * this.aoe(c.i); this.emit({ t: 'fx', k: 'boom', x: s.x, y: s.y, r, v: s.v, e: s.e }); for (const q of this.foes) if (!q.dead && !(q.born > .3) && Math.hypot(q.x - s.x, q.y - s.y) < r + q.r) this.hit(q, c, p, p.m ?? 1, { dir: Math.atan2(q.y - s.y, q.x - s.x) }); } else if (!f) this.emit({ t: 'shotHit', x: s.x, y: s.y, v: s.v, e: s.e, r: s.r }); if (p.sub) for (const q of p.sub) runPart(this, q, { ...c, x: s.x, y: s.y, hx: s.x, hy: s.y, cx: s.x, cy: s.y, sub: true }); }
  // ---- vùng, xoay, tia, bẫy ----
  groundStep(dt: number) {
    if (!this.grounds.length) return; const T = this.time; for (const g of this.grounds) { g.t += dt; const c = g.ctx, p = g.p; if (g.follow) { g.x = c.src.x; g.y = c.src.y; }
      if (g.k === 'orbit') { const w = 2.6, rr = .75; for (let k = 0; k < g.n; k++) { const a = g.t * w + k / g.n * TAU, x = g.x + Math.cos(a) * g.r, y = g.y + Math.sin(a) * g.r; for (const f of this.foes) if (!f.dead && (g.hit.get(f.id) ?? 0) < T && Math.hypot(f.x - x, f.y - y) < rr + f.r) { g.hit.set(f.id, T + .45); this.hit(f, c, p, p.m ?? 1, { dir: Math.atan2(f.y - g.y, f.x - g.x) }); } } }
      else if (g.k === 'trap') { if (g.t > g.arm && !g.dead) { const f = this.foes.find((q) => !q.dead && !q.born && Math.hypot(q.x - g.x, q.y - g.y) < g.r + q.r); if (f || g.t >= g.dur) { g.dead = true; if (f) { this.emit({ t: 'fx', k: 'trapgo', x: g.x, y: g.y, r: g.r, v: '', e: g.e }); for (const q of p.sub ?? []) runPart(this, q, { ...c, x: g.x, y: g.y, cx: f.x, cy: f.y, hx: f.x, hy: f.y, a: Math.atan2(f.y - g.y, f.x - g.x), trap: true, sub: true }); } } } }
      else { if (p.pull && g.k === 'zone') for (const f of this.foes) if (!f.dead && f !== this.boss) { const dx = g.x - f.x, dy = g.y - f.y, d = Math.hypot(dx, dy); if (d < g.r * 1.25 && d > .4) this.move(f, dx / d * p.pull * dt, dy / d * p.pull * dt); }
        if (g.k === 'beam') { if (c.src === this.pl) g.a = this.pl.a; if (p.sweep) g.a += Math.sin(g.t * 3) * .0; } g.next -= dt; if (g.next <= 0) { g.next += g.tick; this.tickGround(g); } }
      if (g.t >= g.dur) { g.dead = true; if (g.k !== 'trap' && p.sub && g.k !== 'orbit') for (const q of p.sub) runPart(this, q, { ...c, x: g.x, y: g.y, hx: g.x, hy: g.y, cx: g.x, cy: g.y, sub: true }); }
    } this.grounds = this.grounds.filter((g) => !g.dead);
  }
  tickGround(g: Ground) { const p = g.p, c = g.ctx, m = p.m ?? 1; if (g.k === 'zone' && p.mods && p.v === 'banner') { if (Math.hypot(this.pl.x - g.x, this.pl.y - g.y) < g.r) this.addBuff({ id: 'banner', mods: p.mods, t: .8, dur: .8, v: '', name: 'Cờ' }); }
    for (const f of this.foes) { if (f.dead || f.born > .3) continue; const dx = f.x - g.x, dy = f.y - g.y; let ins = false; if (g.k === 'zone' || g.k === 'spin') ins = Math.hypot(dx, dy) < g.r + f.r * .7; else { const cs = Math.cos(g.a), sn = Math.sin(g.a), l = dx * cs + dy * sn, w = -dx * sn + dy * cs; ins = g.k === 'beam' ? l > -f.r && l < g.len + f.r && Math.abs(w) < g.w / 2 + f.r : Math.abs(l) < g.len / 2 + f.r && Math.abs(w) < .9 + f.r; } if (!ins) continue;
      if (p.mods && p.v !== 'banner') f.curses.push({ mods: p.mods, t: (p.tick ?? .5) + .1 }); this.hit(f, c, p, m, { zone: g.k === 'zone' || g.k === 'wall', dir: g.k === 'beam' ? g.a : Math.atan2(dy, dx) }); } if (g.k === 'spin') this.emit({ t: 'spin', x: g.x, y: g.y, r: g.r, v: g.v, e: g.e }); }
  // ---- đồ rơi ----
  dropAt(o: Partial<Drop> & Pick<Drop, 'k'>, x: number, y: number) { const a = this.rng.range(0, TAU), v = this.rng.range(1.5, 4); const d: Drop = { id: UID++, x, y, t: 0, n: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hide: false, rar: 0, ...o }; if (d.item) { d.rar = d.item.rar; d.hide = !passFilter(this.hero.filter, d.item, this.hero.cls); } this.drops.push(d); this.emit({ t: 'drop', k: d.k, rar: d.rar, x, y, hide: d.hide }); return d; }
  loot(f: Unit) {
    const R = this.rng, D = this.diff(), h = this.hero, mf = (this.sheet.s.magicFind ?? 0), el = f.elite.length, boss = f === this.boss, th = f.def!.id === 'thief'; const it = (o: any = {}) => this.dropAt({ k: 'item', item: genItem(R, clamp(f.lvl + R.int(-1, 1), 1, 40), h.cls, { mf, rare: D.rare, ...o }) }, f.x, f.y), gold = (n: number) => this.dropAt({ k: 'gold', n: Math.max(1, Math.round(n * R.range(.7, 1.4) * D.gold * (1 + (this.sheet.s.goldPct ?? 0) / 100))) }, f.x, f.y);
    if (boss) { for (let i = 0; i < 5; i++) it({ rare: D.rare * 4 }); it({ force: 2 }); if (R.chance(.4) || !h.bosses.includes(ZONES[this.L.zone].id)) it({ force: 3 }); for (let i = 0; i < 6; i++) gold(10 + f.lvl * 5); this.dropAt({ k: 'gem', n: 1 }, f.x, f.y); this.dropAt({ k: 'ember', n: 3 }, f.x, f.y); this.dropAt({ k: 'dust', n: 8 }, f.x, f.y); this.dropAt({ k: 'sup', n: R.int(0, SUPPORTS.length - 1) }, f.x, f.y); return; }
    if (f.def!.xp <= .5) { if (R.chance(.06)) gold(2 + f.lvl); return; } if (R.chance(.34)) gold(3 + f.lvl * 1.6); if (R.chance(.13 * D.drop)) it(); if (R.chance(.07)) this.dropAt({ k: 'dust', n: 1 + Math.floor(f.lvl / 6) }, f.x, f.y); if (R.chance(.035)) this.dropAt({ k: 'gem', n: 1 }, f.x, f.y); if (R.chance(.022)) this.dropAt({ k: 'sup', n: R.int(0, SUPPORTS.length - 1) }, f.x, f.y); if (R.chance(.05)) this.dropAt({ k: 'life', n: 1 }, f.x, f.y);
    if (el) { it({ rare: D.rare * 3, force: R.chance(.35) ? 2 : undefined }); it(); gold(8 + f.lvl * 3); if (R.chance(.35)) this.dropAt({ k: 'sup', n: R.int(0, SUPPORTS.length - 1) }, f.x, f.y); if (R.chance(.3)) this.dropAt({ k: 'gem', n: 1 }, f.x, f.y); } if (th) { for (let i = 0; i < 8; i++) gold(8 + f.lvl * 4); it({ force: 2 }); }
  }
  dropStep(dt: number) { const u = this.pl; let rm = false; for (const d of this.drops) { d.t += dt; if (d.t < .5) { const k = 1 - d.t / .5; const nx = d.x + d.vx * dt * k, ny = d.y + d.vy * dt * k; if (sdfAt(this.L, nx, ny) > .4) { d.x = nx; d.y = ny; } continue; } if (u.dead) continue; const dd = Math.hypot(d.x - u.x, d.y - u.y); if (d.k !== 'item') { if (d.k === 'life' && u.hp >= u.max * .97) continue; if (dd < 3.4) { const v = 11 * dt / Math.max(dd, .1); d.x += (u.x - d.x) * v; d.y += (u.y - d.y) * v; } if (dd < .9) { this.pick(d); rm = true; } } else if (dd < 1.35 && (!d.hide || this.hero.filter.auto > d.rar)) { if (this.pick(d)) rm = true; } } if (rm) this.drops = this.drops.filter((d) => d.t >= 0); if (this.drops.length > 220) this.drops.splice(0, 20); }
  pick(d: Drop) { const h = this.hero; if (d.k === 'item') { const it = d.item!; if (it.rar < h.filter.auto && it.rar < 3) { const y = salvageYield(it); h.dust += y.dust; h.ember += y.ember; this.emit({ t: 'pick', k: 'salv', x: d.x, y: d.y, n: y.dust }); } else { if (h.bag.length >= BAG) { if (d.t > 1 && Math.floor(d.t) !== Math.floor(d.t - .02)) this.emit({ t: 'full' }); return false; } h.bag.push(it); this.emit({ t: 'pick', k: 'item', x: d.x, y: d.y, item: it }); } } else { if (d.k === 'gold') h.gold += d.n; else if (d.k === 'gem') h.gems += d.n; else if (d.k === 'sup') h.sup[d.n]++; else if (d.k === 'dust') h.dust += d.n; else if (d.k === 'ember') h.ember += d.n; else this.pl.hp = Math.min(this.pl.max, this.pl.hp + this.pl.max * .18); this.emit({ t: 'pick', k: d.k, x: d.x, y: d.y, n: d.n }); } d.t = -1; return true; }
  // ---- sự kiện dọc đường ----
  eventStep(dt: number) {
    this.near = null; let bd = 2.8; for (const e of this.evs) { const d = Math.hypot(e.def.x - this.pl.x, e.def.y - this.pl.y); if (e.st === 0 && e.def.kind === 'thief') { if (d < 13) { e.st = 2; this.use(e); const t = this.spawn('thief', e.def.x, e.def.y, this.L.rooms[e.def.room].lvl); t.aggro = true; t.st = 'flee'; t.life = 16; this.emit({ t: 'msg', s: 'Kẻ Trộm Mộ! Đừng để nó thoát', c: '#ffd54a' }); } continue; } if (e.st === 0 && d < bd) { bd = d; this.near = e; }
      if (e.st === 1) { e.t -= dt; const alive = this.foes.filter((f) => !f.dead && f.pack === 5000 + e.def.id).length; if (e.def.kind === 'bell') { if (e.n < 3 && (e.t <= 0 || (alive === 0 && e.t < 6))) { e.n++; e.t = 9; this.wave(e, 7 + e.n * 2, e.n === 3 ? 1 : 0); this.emit({ t: 'bell', x: e.def.x, y: e.def.y, n: e.n }); } else if (e.n >= 3 && alive === 0 && e.t < 8) { e.st = 2; this.reward(e, 3); } } else if (e.def.kind === 'rift') { e.n -= dt; if (e.n <= 0 && e.t > 0) { e.n = 1.5; this.wave(e, 4, 0); } if (e.t <= 0 && (alive === 0 || e.t < -14)) { e.st = 2; this.reward(e, 4); } } } }
  }
  wave(e: EvState, n: number, elite: number) { const Z = ZONES[this.L.zone], lv = this.L.rooms[e.def.room].lvl; for (let i = 0; i < n; i++) { const a = this.rng.range(0, TAU), d = this.rng.range(4, 8), x = e.def.x + Math.cos(a) * d, y = e.def.y + Math.sin(a) * d; if (sdfAt(this.L, x, y) > .7) this.spawn(this.rng.weighted(Z.foes, (k) => ENEMIES[k].w ?? 1), x, y, lv, { pack: 5000 + e.def.id, rise: .8, elite: i === 0 ? elite : 0 }); } }
  use(e: EvState) { this.hero.run?.used.push(e.def.id); }
  reward(e: EvState, n: number) { const R = this.rng, lv = this.L.rooms[e.def.room].lvl, D = this.diff(); this.use(e); this.emit({ t: 'chest', x: e.def.x, y: e.def.y }); for (let i = 0; i < n; i++) this.dropAt({ k: 'item', item: genItem(R, lv, this.hero.cls, { mf: this.sheet.s.magicFind, rare: D.rare * 3.5, force: i === 0 ? 2 : undefined }) }, e.def.x, e.def.y); for (let i = 0; i < 4; i++) this.dropAt({ k: 'gold', n: Math.round(R.range(6, 12) * (1 + lv * .5)) }, e.def.x, e.def.y); this.dropAt({ k: 'gem', n: 1 }, e.def.x, e.def.y); if (R.chance(.6)) this.dropAt({ k: 'sup', n: R.int(0, SUPPORTS.length - 1) }, e.def.x, e.def.y); }
  interact(e: EvState) { const d = e.def; switch (d.kind) {
    case 'shrine': { const s = SHRINES[d.sub]; e.st = 2; this.use(e); this.addBuff({ id: 'shrine' + d.sub, mods: s.mods, t: 45, dur: 45, v: 'shrine', name: s.name }); this.emit({ t: 'shrine', x: d.x, y: d.y, c: s.color, s: s.name, d: s.desc }); break; }
    case 'chest': e.st = 2; this.reward(e, 2); break; case 'bell': e.st = 1; e.t = 0; e.n = 0; this.emit({ t: 'msg', s: 'Chuông đã rung. Ba đợt.', c: '#ffb07a' }); break; case 'rift': e.st = 1; e.t = 20; e.n = 0; this.emit({ t: 'msg', s: 'Khe nứt mở. Trụ 20 giây.', c: '#c99bff' }); this.emit({ t: 'rift', x: d.x, y: d.y }); break;
    case 'npc': this.emit({ t: 'ui', k: ['keeper', 'smith', 'seer'][d.sub] }); break; case 'waystone': this.emit({ t: 'ui', k: 'map' }); break; case 'portal': this.emit({ t: 'travel', zone: d.sub }); break; } }
  // ---- trùm ----
  bossStep(dt: number) {
    const b = this.boss, A = this.L.arena; if (!b || !A || b.dead) return; if (!this.bossOn) { if (!this.pl.dead && Math.hypot(this.pl.x - A.x, this.pl.y - A.y) < A.r - 2.5) { this.bossOn = true; b.st = 'intro'; b.sT = 2.8; b.aggro = true; const Z = ZONES[this.L.zone]; this.emit({ t: 'bossIntro', name: b.def!.name, line: Z.bossLine, x: b.x, y: b.y }); for (const f of this.foes) if (f !== b && !f.dead && Math.hypot(f.x - A.x, f.y - A.y) > A.r) f.aggro = false; } return; }
    const ph = b.hp < b.max * .25 ? 2 : b.hp < b.max * .55 ? 1 : 0; if (ph > b.phase) { b.phase = ph; this.emit({ t: 'bossPhase', p: ph, x: b.x, y: b.y }); for (let i = 0; i < 2; i++) this.hero.flask[i] = Math.min(FLASKS, this.hero.flask[i] + 1); b.cds = b.cds.map((c, i) => (b.def!.atk[i].phase === ph ? 0 : c * .5)); if (ph === 1) { this.tele({ k: 'ring', x: A.x, y: A.y, r: A.r + 1, r2: A.r - 3.4, dur: 2, v: 'rim', e: b.def!.elem, dmg: b.dmg, src: 0, fn: () => { if (!this.bossDead) this.hazard = 3.4; } }); } }
    if (this.hazard && !this.pl.dead && Math.hypot(this.pl.x - A.x, this.pl.y - A.y) > A.r - this.hazard + .3) { this.pl.aTick -= dt; if (this.pl.aTick <= 0) { this.pl.aTick = .5; this.hurt(b.dmg * .35, b.def!.elem, null, { slow: .3, dir: Math.atan2(A.y - this.pl.y, A.x - this.pl.x), kb: 5 }); } }
  }
  /** Lưu vị trí an toàn cho lần mở lại. */
  checkpoint() { const r = this.hero.run; if (r && !this.bossOn && !this.pl.dead) { r.x = this.pl.x; r.y = this.pl.y; } }
}
export type { AnimKey, Layout };
export { clearLine, MINIONS };
