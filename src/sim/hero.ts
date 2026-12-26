// Trạng thái người chơi lưu được + tính chỉ số.
import { SKILL_BY_ID, SKILLS, TIER_LEVEL, type Elem, type Skill, type StatMods } from '../data/skills.ts';
import { CLASSES, SOCKET_LEVEL, SUPPORTS, type Proc } from '../data/content.ts';
import { ASCEND, BRANCH_TIP, MAX_FUSION, NODES, ascCost, canLearn, canRefund, fusionOf } from '../data/passives.ts';
import { SLOTS, type Slot } from '../data/items.ts';
import { genItem, itemMods, itemUnique, enhanceChance, enhanceCost, MAX_PLUS, salvageYield, sellPrice, slotsFor, type Filter, type Item } from './items.ts';
import { Rng, clamp } from './util.ts';

export interface SkillState { lv: number; sup: number[] }
export interface Run { zone: number; seed: number; dead: number[]; used: number[]; x: number; y: number; boss: boolean }
export interface Hero {
  v: 1; id: string; name: string; cls: number; school: number; diff: number; lvl: number; xp: number; sp: number; pp: number; ap: number; gems: number; gold: number; dust: number; ember: number;
  skills: Record<string, SkillState>; bar: (string | null)[]; sup: number[]; passive: number[]; fuse: [number, number][]; asc: number[];
  bag: Item[]; eq: Record<Slot, Item | null>; unlocked: number; bosses: string[]; flask: [number, number]; filter: Filter; kills: number; deaths: number; time: number; run: Run | null; seen: string[]; nextSeed: number;
}
export const BAG = 48, MAX_LVL = 40, MAX_SKILL = 20, FLASKS = 4;
export const xpNeed = (l: number) => Math.round((13 + 3.6 * Math.min(l, 6)) * (4 + l) * 1.32);
export const xpUnit = (l: number) => 4 + l;

export function newHero(cls: number, school: number, diff: number, name: string, seed = Date.now()): Hero {
  const rng = new Rng(seed); const st = (i: number) => `c${cls}s${i}`;
  const h: Hero = {
    v: 1, id: 'h' + Math.floor(rng.next() * 1e9).toString(36), name: name.trim() || CLASSES[cls].name, cls, school, diff, lvl: 1, xp: 0, sp: 0, pp: 1, ap: 0, gems: 2, gold: 40, dust: 4, ember: 0,
    skills: {}, bar: [null, null, null, null, null, null], sup: SUPPORTS.map(() => 0), passive: [], fuse: [], asc: [], bag: [], eq: Object.fromEntries(SLOTS.map((s) => [s, null])) as Hero['eq'],
    unlocked: 1, bosses: [], flask: [FLASKS, FLASKS], filter: { min: 0, auto: 0, mine: false }, kills: 0, deaths: 0, time: 0, run: null, seen: [], nextSeed: Math.floor(rng.next() * 1e9),
  };
  // Khởi đầu: đòn cơ bản và ba kỹ năng của hệ phái đã chọn (bậc I-III không cần cấp)
  const start = [0, school === 0 ? 3 : school, school === 0 ? 6 : 3 + school].filter((x, i, a) => a.indexOf(x) === i);
  for (const i of start) h.skills[st(i)] = { lv: 1, sup: [-1, -1, -1, -1, -1, -1] };
  start.forEach((i, k) => (h.bar[k] = st(i)));
  h.eq.weapon = genItem(rng, 1, cls, { force: 1, type: 'weapon' }); h.eq.chest = genItem(rng, 1, cls, { force: 0, type: 'chest' });
  h.sup[[8, 0, 21, 1, 2, 12][cls]] = 1;
  return h;
}

export type Stats = Record<string, number>;
export interface Sheet { s: Stats; flags: Set<string>; procs: Proc[]; life: number; mana: number; wdmg: number; move: number; dr: number; dodge: number }
const add = (o: Stats, m: StatMods | undefined, k = 1) => { if (m) for (const i in m) o[i] = (o[i] ?? 0) + m[i]! * k; };
const EL: Record<Elem, string> = { phys: 'physPct', fire: 'firePct', cold: 'coldPct', light: 'lightPct', poison: 'poisonPct', shadow: 'shadowPct' };
export const elemKey = (e: Elem) => EL[e];

export function computeSheet(h: Hero, temp: StatMods[] = []): Sheet {
  const s: Stats = { critChance: 5, critMult: 50, manaRegen: 2.4 }, flags = new Set<string>(), procs: Proc[] = [];
  let more = 1; const mm = (m?: StatMods) => { if (!m) return; const { more: x, ...r } = m as Stats; if (x) more *= 1 + x / 100; add(s, r); };
  mm(CLASSES[h.cls].base);
  for (const sl of SLOTS) { const it = h.eq[sl]; if (!it) continue; mm(itemMods(it)); const u = itemUnique(it); if (u?.flag) flags.add(u.flag); if (u?.proc) procs.push(u.proc); }
  for (const id of h.passive) { const n = NODES[id]; if (!n) continue; mm(n.mods); if (n.flag) flags.add(n.flag); if (n.proc) procs.push(n.proc); }
  for (const [a, b] of h.fuse) { const f = fusionOf(a, b); mm(f.mods); if (f.proc) procs.push(f.proc); }
  h.asc.forEach((i) => { const n = ASCEND[h.cls * 3 + h.school][i]; mm(n.mods); if (n.proc) procs.push(n.proc); });
  for (const t of temp) mm(t);
  if (flags.has('wall')) { s.dodge = 0; s.dmgPct = (s.dmgPct ?? 0) + (s.armor ?? 0) * (1 + (s.armorPct ?? 0) / 100) * .01; }
  s.more = (more - 1) * 100;
  const g = (k: string) => s[k] ?? 0;
  s.physPct = g('physPct') + g('str') * .4; s.projPct = g('projPct') + g('dex') * .35; s.castPct = g('castPct') + g('dex') * .1;
  for (const e of ['firePct', 'coldPct', 'lightPct', 'poisonPct', 'shadowPct']) s[e] = g(e) + g('int') * .4;
  const life = Math.max(20, Math.round((90 + 14 * (h.lvl - 1) + g('life') + g('str') * 2) * (1 + g('lifePct') / 100)));
  const mana = Math.round((60 + 4 * h.lvl + g('mana') + g('int') * 1.5) * (1 + g('manaPct') / 100));
  s.armorTot = g('armor') * Math.max(0, 1 + g('armorPct') / 100);
  const red = clamp(s.armorTot / (s.armorTot + 70 + 22 * h.lvl), 0, .75);
  return { s, flags, procs, life, mana, wdmg: ((s.wdmg ?? 5) * (1 + g('wpn') / 100) + g('flat')), move: 5.7 * (1 + clamp(g('movePct'), -60, 90) / 100), dr: 1 - (1 - red) * (1 - clamp(g('dr'), 0, 60) / 100), dodge: flags.has('wall') ? 0 : clamp(g('dodge'), 0, 60) };
}

export interface Inst { sk: Skill; lv: number; s: Stats; flags: Set<string>; base: number; mana: number; cd: number; cast: number; contact: number; heavy: boolean }
export const skillMult = (lv: number) => 1 + .12 * (lv - 1);
export const isProj = (s: Skill) => JSON.stringify(s.parts).includes('"proj"') || s.parts.some((p) => p.k === 'chain');
export const hasArea = (s: Skill) => s.parts.some((p) => ['nova', 'zone', 'rain', 'det', 'pull', 'leap', 'turret', 'trap', 'curse', 'arc', 'line'].includes(p.k));
export const hasDur = (s: Skill) => s.parts.some((p) => p.dur !== undefined);
export function supportFits(s: Skill, i: number) { const n = SUPPORTS[i].need; return !n || n === 'hit' || (n === 'proj' ? isProj(s) : n === 'area' ? hasArea(s) : hasDur(s)); }
/** Gộp kỹ năng + gem hỗ trợ + chỉ số nhân vật thành một bản thi triển. */
export function resolve(h: Hero, sh: Sheet, id: string): Inst {
  const sk = SKILL_BY_ID[id], st = h.skills[id] ?? { lv: 1, sup: [] }; const s: Stats = { ...sh.s }, flags = new Set(sh.flags); let more = 1 + (s.more ?? 0) / 100, mana = 1;
  st.sup.forEach((i, k) => { if (i < 0 || st.lv < SOCKET_LEVEL[k]) return; const u = SUPPORTS[i]; const { more: x, ...r } = u.mods as Stats; if (x) more *= 1 + x / 100; add(s, r); if (u.flag) flags.add(u.flag); mana *= 1 + u.mana / 100; });
  s.more = (more - 1) * 100; if (flags.has('cheap')) mana *= .8;
  const cast = Math.max(.12, sk.cast / (1 + Math.max(-60, s.castPct ?? 0) / 100)), heavy = sk.cast >= .58;
  return { sk, lv: st.lv, s, flags, base: sh.wdmg * sk.dmg * skillMult(st.lv), mana: Math.round(sk.mana * mana * (1 + .035 * (st.lv - 1))), cd: sk.cd * (1 - clamp(s.cdr ?? 0, 0, 50) / 100), cast, heavy, contact: cast * (heavy ? .46 : .34) };
}
/** Sát thương trung bình một mục tiêu, để hiện trong bảng và so sánh. */
export function estimate(h: Hero, sh: Sheet, id: string) {
  const i = resolve(h, sh, id), g = (k: string) => i.s[k] ?? 0; const crit = clamp(g('critChance'), 0, 100) / 100;
  const hit = i.base * (1 + (g('dmgPct') + g(elemKey(i.sk.elem))) / 100) * (1 + g('more') / 100) * (1 + crit * g('critMult') / 100);
  return { hit, dps: hit / Math.max(i.cast, i.cd), inst: i };
}

// ---- Thao tác tiến triển ----
export const learnable = (h: Hero, s: Skill) => s.cls === h.cls && !h.skills[s.id] && h.lvl >= TIER_LEVEL[s.tier] && h.gems > 0;
export function learn(h: Hero, id: string) { const s = SKILL_BY_ID[id]; if (!learnable(h, s)) return false; h.gems--; h.skills[id] = { lv: 1, sup: [-1, -1, -1, -1, -1, -1] }; const f = h.bar.indexOf(null); if (f >= 0) h.bar[f] = id; return true; }
export function levelSkill(h: Hero, id: string) { const s = h.skills[id]; if (!s || h.sp < 1 || s.lv >= MAX_SKILL || s.lv >= h.lvl + 2) return false; h.sp--; s.lv++; return true; }
export function setSupport(h: Hero, id: string, slot: number, sup: number) {
  const s = h.skills[id]; if (!s || s.lv < SOCKET_LEVEL[slot]) return false;
  if (sup >= 0) { if (h.sup[sup] < 1 || !supportFits(SKILL_BY_ID[id], sup) || s.sup.includes(sup)) return false; h.sup[sup]--; }
  if (s.sup[slot] >= 0) h.sup[s.sup[slot]]++; s.sup[slot] = sup; return true;
}
export function learnNode(h: Hero, id: number) { if (h.pp < 1 || !canLearn(new Set(h.passive), id)) return false; h.pp--; h.passive.push(id); return true; }
export const refundCost = (h: Hero) => 10 + h.lvl * 4;
export function refundNode(h: Hero, id: number) {
  if (!canRefund(new Set(h.passive), id) || h.gold < refundCost(h)) return false; const tip = NODES[id].kind === 'tip' ? NODES[id].branch : -1;
  h.gold -= refundCost(h); h.passive = h.passive.filter((x) => x !== id); h.pp++; h.fuse = h.fuse.filter(([a, b]) => a !== tip && b !== tip); return true;
}
export function refundAll(h: Hero) { const c = refundCost(h) * Math.ceil(h.passive.length / 3); if (!h.passive.length || h.gold < c) return false; h.gold -= c; h.pp += h.passive.length; h.passive = []; h.fuse = []; return true; }
export function fuse(h: Hero, a: number, b: number) {
  const has = (x: number) => h.passive.includes(BRANCH_TIP[x]); if (a === b || !has(a) || h.fuse.length >= MAX_FUSION || h.fuse.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return false;
  if (!has(b)) return false; h.fuse.push([a, b]); return true;
}
export function ascend(h: Hero, i: number) { const c = ascCost(i); if (h.asc.includes(i) || h.ap < c || (i > 0 && !h.asc.includes(i - 1))) return false; h.ap -= c; h.asc.push(i); return true; }
export function gainXp(h: Hero, xp: number) { let up = 0; h.xp += xp; while (h.lvl < MAX_LVL && h.xp >= xpNeed(h.lvl)) { h.xp -= xpNeed(h.lvl); h.lvl++; h.sp++; h.pp++; up++; if (h.lvl % 8 === 0) h.ap++; } if (h.lvl >= MAX_LVL) h.xp = 0; return up; }
export function equip(h: Hero, it: Item, slot?: Slot) {
  if (it.type === 'weapon' && it.cls !== h.cls) return false; const ss = slotsFor(it.type); const sl = slot && ss.includes(slot) ? slot : ss.find((x) => !h.eq[x]) ?? ss[0];
  const i = h.bag.findIndex((x) => x.id === it.id); if (i < 0) return false; const old = h.eq[sl]; h.bag.splice(i, 1, ...(old ? [old] : [])); h.eq[sl] = it; return true;
}
export function unequip(h: Hero, sl: Slot) { const it = h.eq[sl]; if (!it || h.bag.length >= BAG) return false; h.eq[sl] = null; h.bag.push(it); return true; }
export function salvage(h: Hero, id: number) { const i = h.bag.findIndex((x) => x.id === id); if (i < 0 || h.bag[i].fav) return null; const y = salvageYield(h.bag[i]); h.bag.splice(i, 1); h.dust += y.dust; h.ember += y.ember; return y; }
export function sell(h: Hero, id: number) { const i = h.bag.findIndex((x) => x.id === id); if (i < 0 || h.bag[i].fav) return 0; const p = sellPrice(h.bag[i]); h.bag.splice(i, 1); h.gold += p; return p; }
export function enhance(h: Hero, it: Item, roll: number): 'ok' | 'fail' | 'no' { const c = enhanceCost(it); if (it.plus >= MAX_PLUS || h.gold < c.gold || h.dust < c.dust || h.ember < c.ember) return 'no'; h.gold -= c.gold; h.dust -= c.dust; h.ember -= c.ember; if (roll < enhanceChance(it)) { it.plus++; return 'ok'; } return 'fail'; }
/** Chênh lệch chỉ số khi thay đồ. */
export function compare(h: Hero, it: Item, slot?: Slot) {
  const ss = slotsFor(it.type), sl = slot ?? ss.find((x) => !h.eq[x]) ?? ss[0], old = h.eq[sl], a = computeSheet(h); h.eq[sl] = it; const b = computeSheet(h); h.eq[sl] = old;
  const dmg = (sh: Sheet) => { const id = h.bar.find((x) => x && SKILL_BY_ID[x].dmg > 0) ?? SKILLS[h.cls * 30].id; return estimate(h, sh, id).hit; };
  return { slot: sl, dmg: dmg(b) - dmg(a), life: b.life - a.life, armor: (b.s.armorTot ?? 0) - (a.s.armorTot ?? 0), mana: b.mana - a.mana };
}
