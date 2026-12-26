// Lưu nhiều nhân vật trong localStorage; đọc lại có kiểm tra để file hỏng không làm sập game.
import { NODES } from '../data/passives.ts';
import { SKILL_BY_ID } from '../data/skills.ts';
import { SUPPORTS } from '../data/content.ts';
import { SLOTS } from '../data/items.ts';
import type { Hero } from './hero.ts';
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const KEY = 'tro-tan:heroes';
export function parseHero(o: any): Hero | null {
  if (!o || o.v !== 1 || !(o.cls >= 0 && o.cls < 6) || typeof o.lvl !== 'number' || !o.skills || !o.eq || !Array.isArray(o.bag)) return null;
  const h = o as Hero; const num = (k: keyof Hero, d: number) => { if (typeof h[k] !== 'number' || !isFinite(h[k] as number)) (h as any)[k] = d; };
  (['xp', 'sp', 'pp', 'ap', 'gems', 'gold', 'dust', 'ember', 'kills', 'deaths', 'time', 'school', 'diff'] as const).forEach((k) => num(k, 0)); num('unlocked', 1); num('nextSeed', 1);
  for (const id of Object.keys(h.skills)) if (!SKILL_BY_ID[id]) delete h.skills[id];
  h.bar = Array.from({ length: 6 }, (_, i) => (h.bar?.[i] && h.skills[h.bar[i]!] ? h.bar[i] : null)); h.passive = (h.passive ?? []).filter((i) => NODES[i]); h.fuse ??= []; h.asc ??= []; h.seen ??= []; h.bosses ??= [];
  h.sup = SUPPORTS.map((_, i) => h.sup?.[i] ?? 0); for (const s of SLOTS) h.eq[s] ??= null; h.filter ??= { min: 0, auto: 0, mine: false }; h.flask ??= [4, 4]; h.run ??= null;
  return h;
}
export function loadHeroes(st: Store): Hero[] { try { const a = JSON.parse(st.getItem(KEY) ?? '[]'); return Array.isArray(a) ? (a.map(parseHero).filter(Boolean) as Hero[]) : []; } catch { return []; } }
export function saveHero(st: Store, h: Hero) { const a = loadHeroes(st), i = a.findIndex((x) => x.id === h.id); if (i >= 0) a[i] = h; else a.push(h); st.setItem(KEY, JSON.stringify(a)); }
export function deleteHero(st: Store, id: string) { st.setItem(KEY, JSON.stringify(loadHeroes(st).filter((x) => x.id !== id))); }
