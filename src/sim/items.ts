// Sinh đồ, cường hóa, lọc đồ, rã đồ.
import type { StatMods } from '../data/skills.ts';
import { AFFIXES, ARMOR_BASE, UNIQUES, UNIQUE_BY_ID, WEAPON_BASE, type AffixDef, type Slot } from '../data/items.ts';
import { Rng, lerp } from './util.ts';

export type ItemType = 'weapon' | 'helm' | 'chest' | 'gloves' | 'boots' | 'belt' | 'amulet' | 'ring';
export interface Affix { k: string; v: number; lo: number; hi: number }
export interface Item { id: number; type: ItemType; rar: 0 | 1 | 2 | 3; lvl: number; name: string; ico: number; base: StatMods; aff: Affix[]; plus: number; cls?: number; uid?: string; fav?: boolean }
export const TYPES: ItemType[] = ['weapon', 'helm', 'chest', 'gloves', 'boots', 'belt', 'amulet', 'ring'];
export const typeOf = (s: Slot): ItemType => (s === 'ring1' || s === 'ring2' ? 'ring' : s);
export const slotsFor = (t: ItemType): Slot[] => (t === 'ring' ? ['ring1', 'ring2'] : [t]);
export const MAX_PLUS = 10;
export const weaponBase = (lvl: number) => 9 * Math.pow(1.105, lvl - 1);

const r1 = (v: number) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
function rollAffix(rng: Rng, d: AffixDef, lvl: number): Affix {
  const t = Math.min(1.15, (lvl - 1) / 29), lo = lerp(d.a[0], d.b[0], t), hi = lerp(d.a[1], d.b[1], t);
  return { k: d.k, v: r1(rng.range(lo, hi)), lo: r1(lo), hi: r1(hi) };
}
export function baseStats(type: ItemType, lvl: number, ico: number, rng: Rng): StatMods {
  const q = rng.range(.92, 1.08);
  if (type === 'weapon') return { wdmg: Math.round(weaponBase(lvl) * q * 10) / 10 };
  const ar = { helm: 7, chest: 14, gloves: 5, boots: 5, belt: 0, amulet: 0, ring: 0 }[type];
  if (ar) return { armor: Math.round(ar * (1 + lvl * .42) * q) };
  if (type === 'belt') return { life: Math.round((10 + lvl * 3.2) * q) };
  if (type === 'amulet') return ico % 2 ? { dmgPct: Math.round((4 + lvl * .4) * q) } : { mana: Math.round((8 + lvl * 1.4) * q) };
  return ico % 2 ? { flat: Math.round((1 + lvl * .5) * q) } : { resAll: Math.round((3 + lvl * .25) * q) };
}
/** mf: tỉ lệ đồ hiếm cộng thêm (%), force: ép độ hiếm */
export function genItem(rng: Rng, lvl: number, cls: number, opt: { mf?: number; force?: number; type?: ItemType; rare?: number } = {}): Item {
  const k = (1 + (opt.mf ?? 0) / 100) * (opt.rare ?? 1); const x = rng.next();
  const rar = (opt.force ?? (x < .012 * k ? 3 : x < .012 * k + .085 * k ? 2 : x < .012 * k + .085 * k + .42 ? 1 : 0)) as Item['rar'];
  const type = opt.type ?? rng.weighted(TYPES, (t) => (t === 'weapon' ? 1.6 : t === 'ring' ? 1.4 : 1));
  const id = Math.floor(rng.next() * 2 ** 31);
  if (rar === 3) {
    const pool = UNIQUES.filter((u) => (u.cls === undefined || u.cls === cls) && (!opt.type || typeOf(u.slot) === opt.type));
    if (pool.length) {
      const u = rng.pick(pool), t = typeOf(u.slot), s = .45 + .55 * Math.min(1, lvl / 30);
      const aff = Object.entries(u.mods).map(([kk, v]) => { const n = /N$|pierce|bounce/.test(kk); const vv = n ? v! : r1(v! * s * rng.range(.9, 1.1)); return { k: kk, v: vv, lo: n ? v! : r1(v! * s * .9), hi: n ? v! : r1(v! * s * 1.1) }; });
      return { id, type: t, rar, lvl, name: u.name, ico: u.ico, base: baseStats(t, lvl + 2, u.ico, rng), aff, plus: 0, uid: u.id, ...(u.cls !== undefined ? { cls: u.cls } : {}) };
    }
  }
  const nAff = [0, rng.int(1, 2), rng.int(3, 5), 5][rar]; const aff: Affix[] = []; const used = new Set<string>();
  const el = ['physPct', 'firePct', 'coldPct', 'lightPct', 'physPct', 'poisonPct'][cls];
  for (let i = 0; i < nAff; i++) {
    const pool = AFFIXES.filter((a) => a.slots.split(' ').includes(type) && !used.has(a.k));
    if (!pool.length) break; const d = rng.weighted(pool, (a) => a.w * (a.k === el ? 2.4 : /(phys|fire|cold|light|poison|shadow)Pct/.test(a.k) ? .5 : 1)); used.add(d.k); aff.push(rollAffix(rng, d, lvl));
  }
  let name: string, ico: number;
  if (type === 'weapon') { name = WEAPON_BASE[cls][Math.min(2, Math.floor((lvl - 1) / 11))]; ico = rar >= 2 ? 6 + cls : cls; }
  else { const b = ARMOR_BASE[type], i = type === 'helm' || type === 'chest' ? (rng.chance(.6) ? cls : rng.int(0, b.n.length - 1)) : rng.int(0, b.n.length - 1); name = b.n[i]; ico = b.ico[i]; }
  if (rar && aff.length) name += ' ' + AFFIXES.find((a) => a.k === aff[0].k)!.pre;
  return { id, type, rar, lvl, name, ico, base: baseStats(type, lvl, ico, rng), aff, plus: 0, ...(type === 'weapon' ? { cls } : {}) };
}
/** Tổng chỉ số của món đồ, tính cả cường hóa: gốc +9% mỗi bậc, dòng phụ +10% ở +3, +6, +9. */
export function itemMods(it: Item): StatMods {
  const o: StatMods = {}, b = 1 + it.plus * .09, a = 1 + Math.floor(it.plus / 3) * .1;
  for (const k in it.base) o[k] = (o[k] ?? 0) + it.base[k]! * b;
  for (const f of it.aff) o[f.k] = (o[f.k] ?? 0) + (/N$|pierce|bounce/.test(f.k) ? f.v : f.v * a);
  return o;
}
export const itemUnique = (it: Item) => (it.uid ? UNIQUE_BY_ID[it.uid] : undefined);
export const enhanceCost = (it: Item) => ({ gold: Math.round((12 + it.lvl * 5) * (1 + it.plus) ** 1.35 * (1 + it.rar * .3)), dust: 2 + it.plus * 2 + it.rar, ember: it.plus >= 5 ? it.plus - 4 : 0 });
export const enhanceChance = (it: Item) => (it.plus < 6 ? 1 : [.75, .6, .45, .35][it.plus - 6] ?? .35);
export const salvageYield = (it: Item) => ({ dust: [1, 2, 5, 8][it.rar] + Math.floor(it.lvl / 8), ember: [0, 0, 1, 3][it.rar] });
export const sellPrice = (it: Item) => Math.round((3 + it.lvl * 1.6) * [1, 2.2, 5, 12][it.rar] * (1 + it.plus * .2));
export interface Filter { min: number; auto: number; mine: boolean }
/** Đồ có hiện nhãn và được nhặt không. */
export const passFilter = (f: Filter, it: Item, cls: number) => it.rar >= f.min && (!f.mine || it.type !== 'weapon' || it.cls === cls || it.rar === 3);
