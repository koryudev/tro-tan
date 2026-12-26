import { describe, expect, it } from 'vitest';
import { SKILLS, SKILL_BY_ID } from '../src/data/skills.ts';
import { SUPPORTS, SCHOOLS, ZONES, DIFFS, ENEMIES } from '../src/data/content.ts';
import { NODES, BRANCH_TIP, BRANCH_KEY, canLearn, canRefund, pathTo } from '../src/data/passives.ts';
import { ascend, compare, computeSheet, enhance, equip, estimate, fuse, gainXp, learn, learnNode, levelSkill, newHero, refundNode, resolve, salvage, setSupport, supportFits, xpNeed } from '../src/sim/hero.ts';
import { genItem, itemMods, passFilter } from '../src/sim/items.ts';
import { loadHeroes, parseHero, saveHero, type Store } from '../src/sim/save.ts';
import { makeLayout, sdfAt } from '../src/sim/map.ts';
import { World } from '../src/sim/world.ts';
import { Rng } from '../src/sim/util.ts';
import { arena, castOnce, steps } from './helpers.ts';

describe('dữ liệu', () => {
  it('đủ 6 lớp x 30 kỹ năng, 18 hệ phái, 4 độ khó, 5 khu có trùm', () => {
    expect(SKILLS.length).toBe(180); expect(new Set(SKILLS.map((s) => s.name)).size).toBe(180); expect(SCHOOLS.length).toBe(18); expect(DIFFS.length).toBe(4); expect(ZONES.filter((z) => z.boss && ENEMIES[z.boss]).length).toBe(5);
    for (let c = 0; c < 6; c++) expect(SKILLS.filter((s) => s.cls === c).length).toBe(30);
  });
  it('không kỹ năng nào trùng cấu trúc với kỹ năng khác trong cùng lớp', () => { for (let c = 0; c < 6; c++) { const k = SKILLS.filter((s) => s.cls === c).map((s) => JSON.stringify(s.parts)); expect(new Set(k).size).toBe(30); } });
});
describe('sát thương', () => {
  it('cấp kỹ năng, % tăng và vũ khí đều nhân đúng', () => {
    const h = newHero(0, 0, 1, 'A', 3), id = 'c0s0', a = resolve(h, computeSheet(h), id).base; h.skills[id].lv = 6; expect(resolve(h, computeSheet(h), id).base / a).toBeCloseTo(1.6, 5);
    const e1 = estimate(h, computeSheet(h), id).hit, e2 = estimate(h, computeSheet(h, [{ dmgPct: 100 }]), id).hit; expect(e2).toBeGreaterThan(e1 * 1.5); expect(e2).toBeLessThan(e1 * 2.01);
    h.eq.weapon!.base.wdmg! *= 2; expect(resolve(h, computeSheet(h), id).base).toBeGreaterThan(a * 1.6 * 1.8);
  });
  it('đòn chém trúng đúng góc và tầm', () => {
    const w = arena(0, { foes: 0 }); w.sheet.s.critChance = 0; const f = w.spawn('f_skel', 2, 0, 1), g = w.spawn('f_skel', -2.2, 0, 1), far = w.spawn('f_skel', 9, 0, 1); for (const q of [f, g, far]) { q.max = q.hp = 1e5; q.frz = 9; q.spd = 0; } w.input.ax = 5; w.input.ay = 0; w.input.tap[0] = .3; steps(w, .6);
    expect(f.hp).toBeLessThan(1e5); expect(g.hp).toBe(1e5); expect(far.hp).toBe(1e5);
  });
  it('giáp và kháng giảm sát thương nhận; lướt thì miễn nhiễm', () => { const w = arena(0, { foes: 0 }); w.test = false; const h0 = w.pl.hp; w.sheet.dodge = 0; w.sheet.dr = 0; w.hurt(20, 'phys', null); const d1 = h0 - w.pl.hp; w.sheet.dr = .5; w.hurt(20, 'phys', null); const d2 = h0 - d1 - w.pl.hp; expect(d2).toBeCloseTo(d1 / 2, 3); w.iframe = 1; const h = w.pl.hp; w.hurt(50, 'phys', null); expect(w.pl.hp).toBe(h); });
  it('vùng báo đòn trúng đúng hình: tròn, vành, dải, quạt', () => { const w = arena(0, { foes: 0 }), t = (o: any) => ({ dmg: 1, dur: 1, x: 0, y: 0, r: 4, r2: 0, a: 0, ang: 60, len: 8, w: 2, ...o }) as any; expect(w.inTele(t({ k: 'circle' }), 3, 0, .5)).toBe(true); expect(w.inTele(t({ k: 'circle' }), 5, 0, .5)).toBe(false); expect(w.inTele(t({ k: 'ring', r2: 2 }), .5, 0, .5)).toBe(false); expect(w.inTele(t({ k: 'rect' }), 6, .8, .5)).toBe(true); expect(w.inTele(t({ k: 'rect' }), 6, 2.5, .5)).toBe(false); expect(w.inTele(t({ k: 'cone' }), -3, 0, .5)).toBe(false); });
});
describe('180 kỹ năng', () => { for (const s of SKILLS) it(`${s.id} ${s.name}`, () => { const r = castOnce(s.id); const ok = r.dmg > 0 || r.allies > 0 || r.buffs > 0 || r.sh > 0 || r.curse > 0 || r.moved > 2 || r.heal > 5; expect(ok, JSON.stringify(r.kinds)).toBe(true); if (s.dmg > 0 && !s.parts.every((p) => ['aura', 'buff', 'summon', 'shield', 'clone', 'trap', 'curse'].includes(p.k))) expect(r.dmg).toBeGreaterThan(0); }); });
describe('gem hỗ trợ', () => {
  it('đổi cách hoạt động: thêm đạn, lặp lại, hóa tượng, hóa bẫy', () => {
    const run = (sup: number) => { const w = arena(1, { foes: 0 }); const f = w.spawn('f_skel', 7, 0, 1); f.max = f.hp = 1e5; f.spd = 0; w.hero.skills.c1s0 = { lv: 10, sup: [sup, -1, -1, -1, -1, -1] }; w.hero.bar[0] = 'c1s0'; w.refresh(); w.input.ax = 5; w.input.tap[0] = .3; let shots = 0, traps = 0, tot = 0; const seen = new Set<number>(); steps(w, 1.2, () => { for (const s of w.shots) if (!s.foe && !seen.has(s.id)) { seen.add(s.id); shots++; } traps = Math.max(traps, w.grounds.filter((g) => g.k === 'trap').length); tot = Math.max(tot, w.allies.length); }); return { shots, traps, tot, ev: w.ev.filter((e) => e.t === 'echo').length }; };
    const base = run(-1); expect(base.shots).toBe(1); expect(run(0).shots).toBe(3); expect(run(4).ev).toBe(1); expect(run(14).tot).toBe(1); expect(run(15).ev).toBe(0);
  });
  it('chỉ lắp được vào kỹ năng hợp và ô đã mở', () => { const h = newHero(0, 0, 1, 'A', 3); h.sup = h.sup.map(() => 3); expect(supportFits(SKILL_BY_ID.c0s0, 0)).toBe(false); expect(setSupport(h, 'c0s0', 0, 0)).toBe(false); expect(setSupport(h, 'c0s0', 0, 8)).toBe(true); expect(h.sup[8]).toBe(2); expect(setSupport(h, 'c0s0', 1, 4)).toBe(false); expect(setSupport(h, 'c0s0', 0, -1)).toBe(true); expect(h.sup[8]).toBe(3); expect(SUPPORTS.length).toBe(24); });
});
describe('đồ', () => {
  it('độ hiếm đúng tỉ lệ, đồ tốt hơn theo cấp, dòng trong khoảng', () => { const r = new Rng(1), n = [0, 0, 0, 0]; for (let i = 0; i < 6000; i++) { const it = genItem(r, 10, 0); n[it.rar]++; for (const a of it.aff) { expect(a.v).toBeGreaterThanOrEqual(a.lo - .06); expect(a.v).toBeLessThanOrEqual(a.hi + .06); } } expect(n[0]).toBeGreaterThan(n[2]); expect(n[2]).toBeGreaterThan(n[3]); expect(n[3]).toBeGreaterThan(20); expect(genItem(r, 30, 0, { type: 'weapon', force: 0 }).base.wdmg!).toBeGreaterThan(genItem(r, 1, 0, { type: 'weapon', force: 0 }).base.wdmg! * 8); });
  it('mặc, so sánh, cường hóa, rã, lọc', () => {
    const h = newHero(0, 0, 1, 'A', 3), r = new Rng(9), it = genItem(r, 12, 0, { type: 'weapon', force: 2 }); h.bag.push(it); expect(compare(h, it).dmg).toBeGreaterThan(0); expect(equip(h, it)).toBe(true); expect(h.eq.weapon!.id).toBe(it.id); expect(h.bag.length).toBe(1);
    const b = itemMods(it).wdmg!; h.gold = 1e6; h.dust = 1e3; h.ember = 99; for (let i = 0; i < 6; i++) expect(enhance(h, it, .99)).toBe('ok'); expect(itemMods(it).wdmg!).toBeCloseTo(b * 1.54, 4); expect(enhance(h, it, .99)).toBe('fail'); expect(it.plus).toBe(6); expect(enhance(h, it, .1)).toBe('ok');
    const d = h.dust; expect(salvage(h, h.bag[0].id)).not.toBeNull(); expect(h.dust).toBeGreaterThan(d); expect(passFilter({ min: 2, auto: 0, mine: false }, genItem(r, 1, 0, { force: 1 }), 0)).toBe(false); expect(equip(h, genItem(r, 1, 3, { type: 'weapon' }))).toBe(false);
  });
});
describe('cây nội tại', () => {
  it('mọi nút tới được từ tim lửa, học theo đường nối, hoàn không làm đứt', () => { for (const n of NODES) if (n.id) expect(pathTo(new Set(), n.id).length).toBeGreaterThan(0); const h = newHero(0, 0, 1, 'A', 3); h.pp = 99; h.gold = 1e6; expect(learnNode(h, BRANCH_TIP[0])).toBe(false); for (const id of pathTo(new Set(), BRANCH_TIP[0])) expect(learnNode(h, id)).toBe(true); expect(canRefund(new Set(h.passive), h.passive[0])).toBe(false); expect(refundNode(h, BRANCH_TIP[0])).toBe(true); expect(canLearn(new Set(h.passive), BRANCH_TIP[0])).toBe(true); });
  it('nút luật đổi luật chơi: trả bằng máu', () => { const w = arena(0, { foes: 1 }); const h = w.hero; h.passive = pathTo(new Set(), BRANCH_KEY[0]); h.skills.c0s1 = { lv: 1, sup: [] }; h.bar[1] = 'c0s1'; w.refresh(); expect(w.sheet.flags.has('bloodMagic')).toBe(true); const hp = w.pl.hp, m = w.mana; w.input.tap[1] = .3; w.step(1 / 60); expect(w.pl.hp).toBeLessThan(hp); expect(w.mana).toBeGreaterThanOrEqual(m); });
  it('nối hai ngọn nhánh cho hiệu ứng, thăng hoa theo thứ tự', () => { const h = newHero(0, 0, 1, 'A', 3); expect(fuse(h, 0, 5)).toBe(false); h.passive = [...new Set([...pathTo(new Set(), BRANCH_TIP[0]), ...pathTo(new Set(), BRANCH_TIP[5])])]; const a = computeSheet(h); expect(fuse(h, 0, 5)).toBe(true); expect(computeSheet(h).s.firePct).toBeGreaterThan(a.s.firePct); h.ap = 2; expect(ascend(h, 1)).toBe(false); expect(ascend(h, 0)).toBe(true); expect(ascend(h, 1)).toBe(true); expect(ascend(h, 2)).toBe(false); });
});
describe('tiến trình và lưu', () => {
  it('lên cấp cho điểm, học kỹ năng tốn gem', () => { const h = newHero(1, 0, 1, 'A', 3); expect(gainXp(h, xpNeed(1) + xpNeed(2))).toBe(2); expect(h.lvl).toBe(3); expect(h.pp).toBe(3); const g = h.gems; expect(learn(h, 'c1s1')).toBe(true); expect(h.gems).toBe(g - 1); expect(learn(h, 'c1s29')).toBe(false); expect(levelSkill(h, 'c1s1')).toBe(true); });
  it('lưu rồi đọc lại y nguyên, file hỏng không sập', () => { const m = new Map<string, string>(), st: Store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; const h = newHero(4, 2, 3, 'Đêm', 5); h.bag.push(genItem(new Rng(2), 9, 4, { force: 3 })); h.passive = [1]; saveHero(st, h); expect(loadHeroes(st)[0]).toEqual(JSON.parse(JSON.stringify(h))); m.set('tro-tan:heroes', '{hỏng'); expect(loadHeroes(st)).toEqual([]); expect(parseHero({ v: 1, cls: 9 })).toBeNull(); });
  it('mở lại khu: vị trí, bầy đã diệt và sự kiện đã dùng được giữ', () => { const h = newHero(0, 0, 1, 'A', 3), w = new World(h, 1); const p = w.packs[2]; h.run!.dead.push(p.id); h.run!.used.push(w.evs[0].def.id); w.pl.x = 3; w.pl.y = 1; w.checkpoint(); const w2 = new World(JSON.parse(JSON.stringify(h)), 1); expect(w2.pl.x).toBe(3); expect(w2.packs.some((q) => q.id === p.id)).toBe(false); expect(w2.evs[0].st).toBe(2); });
  it('bản đồ nào cũng đi thông từ điểm vào tới sân trùm', () => { for (let z = 1; z < 6; z++) for (let s = 1; s < 7; s++) { const L = makeLayout(z, s * 131), seen = new Uint8Array(L.gw * L.gh), q = [Math.floor(-L.oy / .5) * L.gw + Math.floor(-L.ox / .5)]; seen[q[0]] = 1; while (q.length) { const c = q.pop()!; for (const d of [1, -1, L.gw, -L.gw]) if (!seen[c + d] && L.walk[c + d] && L.sdf[c + d] > .5) { seen[c + d] = 1; q.push(c + d); } } const A = L.arena!; expect(seen[Math.floor((A.y - L.oy) / .5) * L.gw + Math.floor((A.x - L.ox) / .5)], `khu ${z} hạt ${s}`).toBe(1); expect(sdfAt(L, 0, 0)).toBeGreaterThan(1); } });
});
