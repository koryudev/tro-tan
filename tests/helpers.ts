import { newHero, type Hero } from '../src/sim/hero.ts';
import { World } from '../src/sim/world.ts';
import { makeArena } from '../src/sim/map.ts';
import { SKILLS } from '../src/data/skills.ts';
export function arena(cls: number, opt: { lvl?: number; foes?: number; def?: string } = {}) {
  const h = newHero(cls, 0, 1, 'Thử', 7); h.lvl = opt.lvl ?? 30; const w = new World(h, 1, makeArena(20), 5); w.test = true;
  for (let i = 0; i < (opt.foes ?? 10); i++) { const a = i / 10 * 6.28, r = 2.6 + (i % 3) * 1.1; const f = w.spawn(opt.def ?? 'f_skel', 4.5 + Math.cos(a) * r * .8, Math.sin(a) * r * .8, 20); f.max = f.hp = 1e5; f.aggro = true; f.st = 'chase'; }
  return w;
}
export const steps = (w: World, sec: number, fn?: (t: number) => void) => { for (let t = 0; t < sec; t += 1 / 60) { fn?.(t); w.step(1 / 60); } };
/** Ra một kỹ năng rồi thu các dấu hiệu tác dụng thật. */
export function castOnce(id: string, sec = 4) {
  const sk = SKILLS.find((s) => s.id === id)!, w = arena(sk.cls); const h: Hero = w.hero; h.skills[id] = { lv: 5, sup: [-1, -1, -1, -1, -1, -1] }; h.bar[0] = id; w.refresh(); w.mana = 1e4; w.sheet.mana = 1e4;
  if (/corpse/.test(JSON.stringify(sk.parts))) for (let i = 0; i < 5; i++) w.corpses.push({ x: 4 + i * .6, y: 0, max: 100, t: 9, id: -i }); for (const f of w.foes) if (/"what":"(poison)"/.test(JSON.stringify(sk.parts))) { f.poiN = 5; f.poiT = 5; f.poiD = 2; } if (/minions/.test(JSON.stringify(sk.parts))) { h.skills.c5s1 = { lv: 1, sup: [] }; }
  w.pl.hp = w.pl.max * .5; const hp0 = w.pl.hp, b0 = w.buffs.length; const kinds = new Set<string>(); let allies = 0, buffs = 0, sh = 0, curse = 0, moved = 0; const x0 = w.pl.x, y0 = w.pl.y;
  w.input.ax = 4.5; w.input.ay = 0; w.input.tap[0] = .3; steps(w, sec, () => { for (const e of w.ev) if (e.t === 'fx') kinds.add(e.k + ':' + e.v); else if (e.t === 'spin') kinds.add('spin:' + e.v); w.ev = []; allies = Math.max(allies, w.allies.length); buffs = Math.max(buffs, w.buffs.length - b0); sh = Math.max(sh, w.pl.sh); for (const f of w.foes) curse = Math.max(curse, f.curses.length); moved = Math.max(moved, Math.hypot(w.pl.x - x0, w.pl.y - y0)); });
  return { sk, w, dmg: w.dmgLog, allies, buffs, sh, curse, moved, heal: w.pl.hp - hp0, kinds: [...kinds] };
}
