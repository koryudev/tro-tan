// Bộ não bot dùng chung: chạy trong node (đo cân bằng) và ngay trong trang (kiểm thử qua trình duyệt).
import { gainXp, xpNeed, newHero, equip, compare, learn, levelSkill, learnNode, setSupport, supportFits } from '../src/sim/hero.ts';
import { Rng } from '../src/sim/util.ts'; import { genItem } from '../src/sim/items.ts';
import type { World } from '../src/sim/world.ts';
import { SKILLS, SKILL_BY_ID, TIER_LEVEL } from '../src/data/skills.ts';
import { BRANCH_TIP, pathTo } from '../src/data/passives.ts';
import { SOCKET_LEVEL } from '../src/data/content.ts';
import { sdfAt } from '../src/sim/map.ts';
export function manage(w: World) {
  const h = w.hero, cls = h.cls;
  for (const it of [...h.bag]) { if (it.type === 'weapon' && it.cls !== cls) continue; const c = compare(h, it), d = c.dmg * 3 + c.life + c.armor * .3; if (d > 0) equip(h, it); } h.bag = h.bag.slice(-10); const av = SKILLS.filter((s) => s.cls === cls && !h.skills[s.id] && h.lvl >= TIER_LEVEL[s.tier] && s.dmg > 0).sort((a, b) => b.tier - a.tier); if (av.length && h.gems > 0) { const s = av[0]; learn(h, s.id); if (!h.bar.includes(s.id)) { let lo = 1; for (let i = 1; i < 6; i++) if (!h.bar[i] || +h.bar[i]!.split('s')[1] < +(h.bar[lo] ?? 'c0s99').split('s')[1]) lo = i; h.bar[lo] = s.id; } } while (h.sp > 0) { const b = h.bar.filter(Boolean).sort((a, c) => h.skills[a!].lv - h.skills[c!].lv)[0]!; if (!levelSkill(h, b)) break; } while (h.pp > 0) { const tip = [0, 1, 2].map((i) => BRANCH_TIP[cls * 3 + i]).find((t) => !h.passive.includes(t)); if (tip === undefined || !learnNode(h, pathTo(new Set(h.passive), tip)[0])) break; } for (const id of h.bar) if (id) SOCKET_LEVEL.forEach((lv, i) => { const s = h.skills[id]; if (s.lv >= lv && s.sup[i] < 0) { const k = h.sup.findIndex((n, j) => n > 0 && supportFits(SKILL_BY_ID[id], j) && !s.sup.includes(j)); if (k >= 0) setSupport(h, id, i, k); } }); w.refresh();
}
export class Brain {
  t = 0; pi = 0; wp = 0; last = -9; route: [number, number][] = []; path: number[] = []; stuck = 0; lx = 0; ly = 0; lk = 0; aim: [number, number] = [0, 0];
  w: World; skipSide: boolean;
  constructor(w: World, skipSide = false) { this.w = w; this.skipSide = skipSide; for (let i = 0; i < w.L.rooms.length; i++) if (w.L.rooms[i].kind !== 'side') { this.path.push(i); if (!skipSide) for (const l of w.L.links) if (l.a === i && w.L.rooms[l.b].kind === 'side') this.path.push(l.b, i); } }
  revived() { const p = this.w.pl; this.pi = Math.max(0, this.path.findIndex((i) => Math.hypot(this.w.L.rooms[i].x - p.x, this.w.L.rooms[i].y - p.y) < 3)); this.route = []; }
  /** Đặt phím cho khung kế tiếp. */
  step(dt: number) {
    const w = this.w, h = w.hero, p = w.pl, I = w.input, path = this.path; this.t += dt; const t = this.t; I.held.fill(false); I.mx = I.my = 0; if (p.dead) return; if (t - this.last > 2) { this.last = t; if (!w.test) manage(w); }
    const live = w.foes.filter((f) => !f.dead && f.st !== 'sleep' && f.born <= 0 && Math.hypot(f.x - p.x, f.y - p.y) < 16); const f = live.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; const far = h.cls === 1 || h.cls === 4 || h.cls === 5; const D: [number, number] = [0, 0];
    if (t - this.lk > 1.2) { this.stuck = Math.hypot(p.x - this.lx, p.y - this.ly) < .5 ? this.stuck + 1 : 0; this.lx = p.x; this.ly = p.y; this.lk = t; }
    if (f && !(this.stuck > 6 && f !== w.boss && Math.hypot(f.x - p.x, f.y - p.y) > 9)) { I.ax = f.x; I.ay = f.y; const d = Math.hypot(f.x - p.x, f.y - p.y); I.held[Math.floor(t * 1.4) % 6] = true; I.held[0] = d < (far ? 11 : 3.2 + f.r); const dn = w.teles.find((q) => q.dmg > 0 && q.dur - q.t < .55 && w.inTele(q, p.x, p.y, p.r + .3)); if (dn && Math.random() < 5 * dt) { const a = Math.atan2(p.y - dn.y, p.x - dn.x) + (dn.k === 'rect' ? (Math.random() < .5 ? 1 : -1) * 1.57 : 0); I.mx = Math.cos(a); I.my = Math.sin(a); I.dodge = .15; } else if (far ? d > 9 : d > 2.2 + f.r) { I.mx = f.x - p.x; I.my = f.y - p.y; if (sdfAt(w.L, p.x, p.y) < .8 && this.stuck) { I.mx += Math.sin(t * 2) * 9; I.my += Math.cos(t * 1.7) * 9; } } else if (far && d < 5) { I.mx = p.x - f.x; I.my = p.y - f.y; } }
    else { if (!this.route.length) { const cur = w.L.rooms[path[this.pi]]; if (Math.hypot(cur.x - p.x, cur.y - p.y) > 2.5) this.route = [[cur.x, cur.y]]; else { const nx = path[Math.min(this.pi + 1, path.length - 1)], l = w.L.links.find((q) => (q.a === path[this.pi] && q.b === nx) || (q.b === path[this.pi] && q.a === nx)); this.route = l ? (l.a === path[this.pi] ? [...l.pts] : [...l.pts].reverse()) : []; this.pi = Math.min(this.pi + 1, path.length - 1); } } const q = this.route[0]; if (q) { I.mx = q[0] - p.x; I.my = q[1] - p.y; I.ax = p.x + I.mx; I.ay = p.y + I.my; if (sdfAt(w.L, p.x, p.y) < .75) { I.mx += Math.random() * 4 - 2; I.my += Math.random() * 4 - 2; } if (this.stuck > 1) { const a = Math.floor(t / 1.2) * 2.4; I.mx = Math.cos(a); I.my = Math.sin(a); } if (Math.hypot(q[0] - p.x, q[1] - p.y) < 1.5) this.route.shift(); } this.wp++; if (w.near && w.near.def.kind !== 'portal' && w.near.def.kind !== 'waystone' && w.near.def.kind !== 'npc') I.interact = true; }
    const l = Math.hypot(I.mx, I.my); if (l > 1) { I.mx /= l; I.my /= l; } if (p.hp < p.max * .45) I.flask[0] = true; if (w.mana < 20) I.flask[1] = true; void D;
  }
}

/** Nhân vật dựng sẵn cho quay phim và kiểm thử: đủ cấp, đồ, kỹ năng. */
export function veteran(cls: number, lvl: number, school = 0, diff = 1, seed = 7) {
  const h = newHero(cls, school, diff, 'Tàn Đăng', seed), R = new Rng(seed); let g = 0; while (h.lvl < lvl && g++ < 200) gainXp(h, xpNeed(h.lvl) - h.xp); h.gems += Math.floor(lvl / 3); h.sup = h.sup.map((_, i) => (i * 7 + seed) % 3 ? 1 : 2);
  if (lvl > 3) for (const type of ['weapon', 'helm', 'chest', 'gloves', 'boots', 'belt', 'ring', 'ring', 'amulet'] as any[]) { const it = genItem(R, lvl, cls, { type, force: 2 }); h.bag.push(it); equip(h, it); } h.bag = h.bag.filter((i) => i.lvl >= lvl); return h;
}
