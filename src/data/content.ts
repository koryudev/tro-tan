// Nội dung game: lớp, hệ phái, gem hỗ trợ, quái, trùm, khu, độ khó. Chỉ có dữ liệu.
import type { Elem, Part, StatMods } from './skills.ts';

export const ELEM_NAME: Record<Elem, string> = { phys: 'Vật Lý', fire: 'Lửa', cold: 'Băng', light: 'Sét', poison: 'Độc', shadow: 'Bóng Tối' };
export const ELEM_COLOR: Record<Elem, string> = { phys: '#e8d8b8', fire: '#ff8a3c', cold: '#8fd4ff', light: '#b9a8ff', poison: '#9be04a', shadow: '#c06bff' };

export interface Proc { on: 'hit' | 'kill' | 'crit' | 'dash' | 'cast' | 'hurt'; p: number; icd: number; dmg: number; elem: Elem; part: Part; txt: string }

export interface ClassDef {
  name: string; title: string; weapon: string; model: string; elem: Elem; lore: string; rate: [number, number, number];
  base: StatMods; schools: { name: string; desc: string }[]; color: string;
}
export const CLASSES: ClassDef[] = [
  { name: 'Thiết Tang', title: 'Đại kiếm', weapon: 'Đại kiếm', model: 'knight', elem: 'phys', color: '#c0392b', rate: [5, 4, 1],
    lore: 'Đội tang của một vương quốc đã cháy. Họ không chôn người chết, họ mặc tên người chết lên giáp rồi đi tiếp.',
    base: { str: 18, dex: 8, int: 6, life: 40, armor: 24 },
    schools: [{ name: 'Huyết Thệ', desc: 'Chảy máu và hút sinh lực' }, { name: 'Địa Chấn', desc: 'Sóng đất, choáng' }, { name: 'Thành Lũy', desc: 'Khiên, phản đòn, đẩy lùi' }] },
  { name: 'Hỏa Tế', title: 'Trượng lửa', weapon: 'Trượng', model: 'priestess', elem: 'fire', color: '#e67e22', rate: [2, 5, 4],
    lore: 'Nữ tu giữ ngọn lửa cuối cùng. Khi lửa đòi ăn, nàng cho nó ăn những gì nàng ghét trước.',
    base: { str: 6, dex: 8, int: 18, mana: 25 },
    schools: [{ name: 'Tàn Bay', desc: 'Đạn lửa và thiên thạch' }, { name: 'Dung Nham', desc: 'Biến mặt đất thành lò' }, { name: 'Thiêu Hồn', desc: 'Hồn lửa, tự đốt mình' }] },
  { name: 'Sương Kiếm', title: 'Trường kiếm', weapon: 'Trường kiếm', model: 'frost', elem: 'cold', color: '#5dade2', rate: [3, 4, 3],
    lore: 'Kiếm sĩ của hồ băng phía bắc. Ở đó người ta đo tuổi bằng số mùa đông mình đã giết.',
    base: { str: 10, dex: 14, int: 10, life: 15, armor: 10 },
    schools: [{ name: 'Băng Kết', desc: 'Tinh thể, đóng băng, vỡ vụn' }, { name: 'Vũ Kiếm', desc: 'Lướt và chém liên hoàn' }, { name: 'Bạo Tuyết', desc: 'Bão, sói, vùng giá lạnh' }] },
  { name: 'Lôi Khách', title: 'Song đao', weapon: 'Song đao', model: 'storm', elem: 'light', color: '#9b7bff', rate: [2, 5, 3],
    lore: 'Bị sét đánh ba lần. Lần thứ tư, sét đến xin học.',
    base: { str: 10, dex: 17, int: 9, movePct: 6, life: 15, critChance: 5, dmgPct: 22 },
    schools: [{ name: 'Lôi Mạch', desc: 'Sét lan và thiên lôi' }, { name: 'Phong Ảnh', desc: 'Tốc độ, lướt, ảnh phân' }, { name: 'Từ Trường', desc: 'Hút, đẩy, cầu điện' }] },
  { name: 'Dạ Liệp', title: 'Nỏ săn', weapon: 'Nỏ', model: 'hunter', elem: 'phys', color: '#48a999', rate: [2, 4, 5],
    lore: 'Thợ săn nhận tiền công bằng bóng đêm. Khách hàng trả đủ thì trời mới sáng.',
    base: { str: 8, dex: 18, int: 6, critChance: 3 },
    schools: [{ name: 'Nỏ Săn', desc: 'Tên xuyên, tên nảy, mưa tên' }, { name: 'Bẫy Ngầm', desc: 'Bẫy, mìn, nỏ máy' }, { name: 'Bóng Đêm', desc: 'Ẩn thân, quạ, ám sát' }] },
  { name: 'Dịch Sư', title: 'Hương lò', weapon: 'Lư dịch', model: 'plague', elem: 'poison', color: '#8bc34a', rate: [3, 3, 4],
    lore: 'Từng chữa bệnh cho cả một thành phố. Bây giờ thành phố đi theo ông ta, bằng xương.',
    base: { str: 8, dex: 6, int: 18, life: 10, mana: 15 },
    schools: [{ name: 'Dịch Độc', desc: 'Cộng dồn độc và lây lan' }, { name: 'Thi Đàn', desc: 'Triệu hồi và nổ xác' }, { name: 'Lời Nguyền', desc: 'Làm yếu, rút hồn' }] },
];
export const SCHOOLS = CLASSES.flatMap((c, i) => c.schools.map((s, j) => ({ ...s, cls: i, idx: i * 3 + j })));

export interface Support { name: string; desc: string; need?: 'proj' | 'area' | 'dur' | 'hit'; mods: StatMods; flag?: string; mana: number }
export const SUPPORTS: Support[] = [
  { name: 'Thêm Mũi', desc: '+2 đạn, sát thương -22%', need: 'proj', mods: { projN: 2, more: -22 }, mana: 30 },
  { name: 'Nối Xích', desc: 'Đạn nảy thêm 2 mục tiêu, sét lan thêm 2', need: 'proj', mods: { bounce: 2, chainN: 2, more: -10 }, mana: 25 },
  { name: 'Xuyên Thấu', desc: 'Đạn xuyên thêm 3 kẻ địch', need: 'proj', mods: { pierce: 3 }, mana: 20 },
  { name: 'Phân Nhánh', desc: 'Đạn trúng đích tách làm 2', need: 'proj', mods: { split: 2, more: -10 }, mana: 25 },
  { name: 'Vọng Lại', desc: 'Kỹ năng tự lặp lại một lần, mạnh 65%', mods: {}, flag: 'echo', mana: 45 },
  { name: 'Lan Rộng', desc: 'Vùng ảnh hưởng +40%', need: 'area', mods: { aoe: 40, more: -8 }, mana: 25 },
  { name: 'Kéo Dài', desc: 'Thời gian hiệu lực +50%', need: 'dur', mods: { durPct: 50 }, mana: 20 },
  { name: 'Nổ Dây Chuyền', desc: 'Kẻ chết bởi kỹ năng nổ tung, gây 22% máu tối đa của nó', mods: {}, flag: 'chainExplode', mana: 35 },
  { name: 'Hút Máu', desc: 'Hồi 4% sát thương gây ra', mods: { leechPct: 4 }, mana: 20 },
  { name: 'Thêm Lửa', desc: '+28% sát thương dạng Lửa, luôn thiêu đốt', mods: { more: 28 }, flag: 'addFire', mana: 25 },
  { name: 'Thêm Băng', desc: '+22% sát thương dạng Băng, luôn tê cóng', mods: { more: 22 }, flag: 'addCold', mana: 25 },
  { name: 'Thêm Sét', desc: '+25% sát thương dạng Sét, luôn nhiễm điện', mods: { more: 25 }, flag: 'addLight', mana: 25 },
  { name: 'Tẩm Độc', desc: 'Mỗi đòn gây thêm một tầng độc', mods: { more: 6 }, flag: 'addPoison', mana: 20 },
  { name: 'Tận Diệt', desc: '+60% sát thương lên kẻ dưới 35% máu', mods: {}, flag: 'cull', mana: 20 },
  { name: 'Hóa Tượng', desc: 'Một tượng tổ thi triển kỹ năng thay bạn trong 6 giây', mods: { more: -35 }, flag: 'totem', mana: 60 },
  { name: 'Hóa Bẫy', desc: 'Kỹ năng nằm chờ trong bẫy, +55% sát thương', mods: { more: 55 }, flag: 'trapify', mana: 25 },
  { name: 'Quay Về', desc: 'Đạn bay về tay, trúng lần nữa', need: 'proj', mods: { more: -5 }, flag: 'back', mana: 25 },
  { name: 'Truy Tìm', desc: 'Đạn tự tìm mục tiêu', need: 'proj', mods: { home: 5 }, mana: 20 },
  { name: 'Nặng Tay', desc: 'Choáng 0,4 giây và đẩy lùi mạnh', mods: { stun: .4, kb: 7 }, mana: 20 },
  { name: 'Nhẹ Tay', desc: 'Tốc độ ra đòn +25%, hồi chiêu -10%', mods: { castPct: 25, cdr: 10 }, mana: 25 },
  { name: 'Thủ Thế', desc: 'Thi triển nhận khiên bằng 6% máu', mods: {}, flag: 'guard', mana: 25 },
  { name: 'Nhãn Tử', desc: '+12% chí mạng, +40% sát thương chí mạng', mods: { critChance: 12, critMult: 40 }, mana: 25 },
  { name: 'Cô Đọng', desc: 'Vùng nhỏ lại 25%, sát thương +45%', need: 'area', mods: { aoe: -25, more: 45 }, mana: 35 },
  { name: 'Nghi Lễ', desc: 'Mỗi lần thứ ba miễn phí và mạnh gấp đôi', mods: {}, flag: 'ritual', mana: 15 },
];
/** cấp kỹ năng cần để mở từng ô gem hỗ trợ */
export const SOCKET_LEVEL = [1, 2, 4, 6, 8, 10];

export interface Attack {
  k: 'swing' | 'proj' | 'circle' | 'line' | 'charge' | 'leap' | 'lanes' | 'ring' | 'spiral' | 'summon' | 'cone' | 'burst' | 'cross' | 'chase' | 'boom';
  range: number; wind: number; cd: number; m: number; r?: number; n?: number; w?: number; len?: number; sp?: number; gap?: number; ang?: number;
  v?: string; e?: Elem; anim?: string; kind?: string; dur?: number; phase?: number; slow?: number;
}
export interface EnemyDef {
  id: string; name: string; model: string; hp: number; dmg: number; speed: number; r: number; scale: number; xp: number; elem: Elem;
  ai: 'melee' | 'ranged' | 'swarm' | 'boss' | 'flee'; atk: Attack[]; tint?: [number, number, number]; glow?: [number, number, number]; death?: string; gait?: string; pack?: number; w?: number;
}
const sw = (range: number, wind: number, cd: number, m = 1, ang = 80): Attack => ({ k: 'swing', range, wind, cd, m, ang });
const E = (d: Partial<EnemyDef> & Pick<EnemyDef, 'id' | 'name' | 'model' | 'atk'>): EnemyDef => ({ hp: 1, dmg: 1, speed: 3.2, r: .5, scale: 1, xp: 1, elem: 'phys', ai: 'melee', pack: 4, w: 1, ...d });
export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(([
  // Lũy Sương Câm
  E({ id: 'f_skel', name: 'Lính Đóng Băng', model: 'skeleton', atk: [sw(1.9, .5, 1.5)], tint: [.72, .86, 1], pack: 5, w: 3, elem: 'cold' }),
  E({ id: 'f_archer', name: 'Xạ Thủ Chân Lũy', model: 'skelarcher', hp: .7, ai: 'ranged', atk: [{ k: 'proj', range: 10, wind: .7, cd: 2.4, m: .9, sp: 13, v: 'arrow' }], tint: [.72, .86, 1], pack: 2, w: 2 }),
  E({ id: 'f_wolf', name: 'Sói Sương', model: 'werewolf', hp: 1.4, dmg: 1.2, speed: 4.6, xp: 1.5, atk: [sw(2, .35, 1.1, .9), { k: 'leap', range: 8, wind: .65, cd: 5, m: 1.4, r: 1.8 }], tint: [.75, .9, 1.15], pack: 3, w: 1.4, elem: 'cold' }),
  E({ id: 'f_knight', name: 'Giáp Sĩ Quên Tên', model: 'skelknight', hp: 2.6, dmg: 1.5, speed: 2.6, xp: 2.4, r: .6, scale: 1.12, atk: [sw(2.4, .75, 2, 1.2, 110), { k: 'line', range: 6, wind: .9, cd: 5, m: 1.6, len: 7, w: 1.6, v: 'crystal', e: 'cold' }], tint: [.7, .82, 1], pack: 1, w: 1 }),
  // Điện Nhật Trầm
  E({ id: 's_mummy', name: 'Kẻ Quấn Vải', model: 'mummy', hp: 1.25, speed: 2.3, atk: [sw(1.8, .6, 1.6, 1.1)], tint: [1.05, .9, .65], pack: 5, w: 3, gait: 'shamble' }),
  E({ id: 's_guard', name: 'Khuyển Vệ', model: 'anubis', hp: 1.9, dmg: 1.3, speed: 3.3, xp: 2, atk: [{ k: 'line', range: 3.6, wind: .6, cd: 2, m: 1.2, len: 4.4, w: 1.2, v: 'thrust' }], pack: 2, w: 1.6 }),
  E({ id: 's_medusa', name: 'Tư Tế Tóc Rắn', model: 'medusa', hp: 1.1, dmg: 1.1, ai: 'ranged', xp: 2, elem: 'poison', atk: [{ k: 'proj', range: 10, wind: .7, cd: 2.6, m: .7, n: 3, ang: 30, sp: 9, v: 'vial', e: 'poison' }, { k: 'circle', range: 11, wind: 1.1, cd: 5, m: 1.4, r: 2.2, v: 'poison', e: 'poison' }], pack: 1, w: 1.2 }),
  E({ id: 's_scarab', name: 'Bọ Lăng', model: 'spider', hp: .45, dmg: .6, speed: 5, r: .4, scale: .42, xp: .5, ai: 'swarm', atk: [sw(1.2, .25, .9)], tint: [1.5, 1.1, .4], pack: 8, w: 1.6 }),
  // Thiên Lan Vỡ
  E({ id: 'k_knight', name: 'Thệ Binh Trắng', model: 'whiteknight', hp: 1.5, dmg: 1.1, speed: 3.2, atk: [sw(2.1, .55, 1.6)], pack: 4, w: 3 }),
  E({ id: 'k_paladin', name: 'Giáo Trưởng', model: 'paladin', hp: 2.8, dmg: 1.5, speed: 2.5, xp: 2.4, r: .65, scale: 1.12, atk: [{ k: 'circle', range: 3, wind: .9, cd: 3, m: 1.6, r: 3, v: 'gold', anim: 'slam' }, sw(2.4, .7, 2, 1.1)], pack: 1, w: 1.2 }),
  E({ id: 'k_garg', name: 'Thạch Dực', model: 'gargoyle', hp: 1.6, dmg: 1.2, speed: 3.8, xp: 1.6, atk: [sw(2, .4, 1.4), { k: 'leap', range: 9, wind: .7, cd: 4.5, m: 1.5, r: 2.1 }], pack: 2, w: 1.6, death: 'stone' }),
  E({ id: 'k_seraph', name: 'Ca Sư Không Mặt', model: 'seraph', hp: 1, dmg: 1.1, ai: 'ranged', xp: 2, elem: 'light', atk: [{ k: 'proj', range: 11, wind: .65, cd: 2.4, m: .7, n: 2, ang: 18, sp: 14, v: 'feather', e: 'light' }, { k: 'line', range: 12, wind: 1, cd: 6, m: 1.7, len: 13, w: 1.3, v: 'gold', e: 'light' }], pack: 1, w: 1.2 }),
  // Mạch Thịt
  E({ id: 'm_crawl', name: 'Kẻ Bò', model: 'crawler', hp: .8, speed: 3.4, r: .5, atk: [sw(1.7, .4, 1.3)], tint: [1.12, 1, .94], pack: 6, w: 3, gait: 'crawl' }),
  E({ id: 'm_ghoul', name: 'Kẻ Lột Da', model: 'ghoul', hp: 1.5, dmg: 1.25, speed: 4.5, xp: 1.5, atk: [sw(2, .35, 1, .9), { k: 'leap', range: 7, wind: .6, cd: 5, m: 1.3, r: 1.7 }], tint: [1.15, .98, .92], pack: 3, w: 2 }),
  E({ id: 'm_mind', name: 'Mẫu Xúc Tu', model: 'tentacle', hp: 2.4, dmg: 1.3, speed: 2.2, xp: 2.6, r: .7, scale: 1.2, elem: 'shadow', ai: 'ranged', atk: [{ k: 'circle', range: 11, wind: 1, cd: 3.4, m: 1.2, n: 3, r: 1.7, v: 'flesh', e: 'shadow' }, { k: 'burst', range: 8, wind: .9, cd: 6, m: .7, n: 14, sp: 7, v: 'skull', e: 'shadow' }], tint: [1.2, .6, .6], pack: 1, w: 1 }),
  E({ id: 'm_boom', name: 'Bào Thai Nổ', model: 'zombie', hp: .9, speed: 3.9, scale: .95, elem: 'poison', atk: [{ k: 'boom', range: 1.8, wind: .75, cd: 9, m: 2, r: 2.8, v: 'poison', e: 'poison' }], tint: [.95, .95, .72], glow: [.15, .3, .02], pack: 3, w: 1.2, gait: 'shamble' }),
  // Lò Vua Cháy
  E({ id: 'o_demon', name: 'Thợ Lò', model: 'demon', hp: 1.9, dmg: 1.3, speed: 3.4, xp: 1.8, scale: 1.1, elem: 'fire', atk: [sw(2.2, .5, 1.5, 1.1), { k: 'line', range: 7, wind: .8, cd: 5, m: 1.4, len: 8, w: 1.4, v: 'lava', e: 'fire' }], pack: 3, w: 2.4 }),
  E({ id: 'o_hound', name: 'Chó Than', model: 'hound', hp: 1, dmg: 1, speed: 6, r: .55, atk: [sw(1.8, .3, 1.1, .8), { k: 'charge', range: 9, wind: .55, cd: 4.5, m: 1.4, len: 9, w: 1.4 }], pack: 4, w: 2, elem: 'fire', gait: 'quad' }),
  E({ id: 'o_imp', name: 'Tiểu Tàn', model: 'imp', hp: .6, dmg: .9, speed: 4, scale: .8, ai: 'ranged', elem: 'fire', atk: [{ k: 'proj', range: 9, wind: .5, cd: 1.9, m: .8, sp: 12, v: 'ember', e: 'fire' }], pack: 3, w: 1.6 }),
  E({ id: 'o_lich', name: 'Cận Thần Cháy', model: 'lich', hp: 2.4, dmg: 1.4, speed: 2.5, xp: 3, scale: 1.12, ai: 'ranged', elem: 'shadow', atk: [{ k: 'proj', range: 11, wind: .6, cd: 2.2, m: .8, n: 5, ang: 50, sp: 10, v: 'skull', e: 'shadow' }, { k: 'circle', range: 12, wind: 1, cd: 4, m: 1.6, n: 2, r: 2.4, v: 'fire', e: 'fire' }, { k: 'summon', range: 12, wind: .8, cd: 11, m: 0, kind: 'o_imp', n: 2 }], pack: 1, w: .8 }),
  E({ id: 'thief', name: 'Kẻ Trộm Mộ', model: 'ghoul', hp: 4, dmg: .1, speed: 6.4, xp: 4, ai: 'flee', atk: [], tint: [1.4, 1.1, .5], glow: [.25, .16, 0], pack: 1, w: 0 }),
  // Trùm
  E({ id: 'b_frost', name: 'Bàng Nham', model: 'colossus', hp: 48, dmg: 1.8, speed: 2.2, r: 1.9, scale: 3, xp: 40, elem: 'cold', ai: 'boss', death: 'ice', tint: [1.25, 1.28, 1.35], glow: [.03, .12, .22], atk: [
    { k: 'swing', range: 5.5, wind: .8, cd: 2.2, m: 1.2, ang: 120 }, { k: 'circle', range: 7, wind: 1.1, cd: 5, m: 1.7, r: 5.5, v: 'crystal', e: 'cold', anim: 'slam' },
    { k: 'lanes', range: 30, wind: 1.2, cd: 9, m: 1.5, n: 5, w: 1.9, gap: 4, len: 30, v: 'crystal', e: 'cold' }, { k: 'chase', range: 30, wind: .85, cd: 8, m: 1.3, n: 5, r: 2.6, v: 'hail', e: 'cold', phase: 1 },
    { k: 'ring', range: 30, wind: 1.5, cd: 12, m: 1.8, r: 13, w: 5, v: 'crystal', e: 'cold', phase: 1 }, { k: 'summon', range: 30, wind: 1, cd: 18, m: 0, kind: 'f_skel', n: 5, phase: 1 }, { k: 'cross', range: 30, wind: 1.1, cd: 9, m: 1.6, n: 4, w: 2.4, len: 18, v: 'crystal', e: 'cold', phase: 2 }] }),
  E({ id: 'b_sun', name: 'Hạ Nhật Khuyển Vương', model: 'anubis', hp: 62, dmg: 1.8, speed: 3.2, r: 1.7, scale: 3.5, xp: 48, elem: 'fire', ai: 'boss', glow: [.10, .06, .02], atk: [
    { k: 'line', range: 9, wind: .8, cd: 2.4, m: 1.2, len: 11, w: 2.2, v: 'thrust' }, { k: 'spiral', range: 30, wind: .7, cd: 8, m: .6, n: 36, sp: 8, dur: 2.4, v: 'ember', e: 'fire' },
    { k: 'circle', range: 30, wind: 1.2, cd: 6, m: 1.6, n: 6, r: 3, v: 'meteor', e: 'fire' }, { k: 'cross', range: 30, wind: 1.1, cd: 9, m: 1.6, n: 8, w: 1.8, len: 20, v: 'gold', e: 'fire', phase: 1 },
    { k: 'charge', range: 20, wind: .9, cd: 7, m: 1.7, len: 14, w: 3 }, { k: 'ring', range: 30, wind: 1.4, cd: 11, m: 1.9, r: 12, w: 6, v: 'fire', e: 'fire', phase: 1 }, { k: 'summon', range: 30, wind: .8, cd: 16, m: 0, kind: 's_scarab', n: 9, phase: 2 }] }),
  E({ id: 'b_sky', name: 'Lạc Vân Kim Long', model: 'dragon', hp: 72, dmg: 1.9, speed: 3, r: 2.2, scale: 4.2, xp: 60, elem: 'light', ai: 'boss', glow: [.2, .14, .03], atk: [
    { k: 'cone', range: 9, wind: .9, cd: 3.6, m: 1.4, r: 10, ang: 70, v: 'gold', e: 'light' }, { k: 'swing', range: 5.5, wind: .7, cd: 2.4, m: 1.1, ang: 150 }, { k: 'lanes', range: 30, wind: 1.1, cd: 8, m: 1.6, n: 6, w: 1.7, gap: 3.6, len: 34, v: 'gold', e: 'light' },
    { k: 'leap', range: 25, wind: 1.1, cd: 8, m: 1.9, r: 5 }, { k: 'burst', range: 30, wind: .8, cd: 6, m: .6, n: 28, sp: 9, v: 'feather', e: 'light', phase: 1 }, { k: 'chase', range: 30, wind: .75, cd: 9, m: 1.4, n: 8, r: 2.4, v: 'bolt', e: 'light', phase: 1 }, { k: 'spiral', range: 30, wind: .6, cd: 11, m: .55, n: 60, sp: 8, dur: 3, v: 'feather', e: 'light', phase: 2 }] }),
  E({ id: 'b_flesh', name: 'Tam Khẩu Mẫu', model: 'hydra', hp: 82, dmg: 1.9, speed: 1.7, r: 2.4, scale: 4.4, xp: 72, elem: 'poison', ai: 'boss', tint: [1.15, .78, .66], glow: [.05, .012, .008], atk: [
    { k: 'cone', range: 9, wind: .85, cd: 3, m: 1.2, r: 11, ang: 50, v: 'poison', e: 'poison' }, { k: 'swing', range: 6, wind: .7, cd: 2.4, m: 1.2, ang: 140 }, { k: 'circle', range: 30, wind: 1.1, cd: 5, m: 1.4, n: 6, r: 2.6, v: 'flesh', e: 'shadow' },
    { k: 'summon', range: 30, wind: 1, cd: 13, m: 0, kind: 'm_boom', n: 4 }, { k: 'burst', range: 30, wind: .8, cd: 7, m: .6, n: 24, sp: 7, v: 'vial', e: 'poison', phase: 1 }, { k: 'cross', range: 30, wind: 1, cd: 8, m: 1.6, n: 6, w: 2.4, len: 18, v: 'flesh', e: 'shadow', phase: 1 }, { k: 'chase', range: 30, wind: .7, cd: 8, m: 1.3, n: 7, r: 2.4, v: 'poison', e: 'poison', phase: 2 }] }),
  E({ id: 'b_king', name: 'Tận Viêm Đế', model: 'demonlord', hp: 92, dmg: 2.1, speed: 3.4, r: 1.7, scale: 3.1, xp: 100, elem: 'fire', ai: 'boss', glow: [.05, .02, .015], atk: [
    { k: 'swing', range: 6, wind: .6, cd: 1.9, m: 1.2, ang: 140 }, { k: 'charge', range: 20, wind: .85, cd: 7, m: 1.5, len: 16, w: 3.2 }, { k: 'lanes', range: 30, wind: 1, cd: 8, m: 1.6, n: 7, w: 1.7, gap: 3.5, len: 34, v: 'lava', e: 'fire' },
    { k: 'circle', range: 30, wind: 1, cd: 5, m: 1.6, n: 7, r: 3, v: 'meteor', e: 'fire' }, { k: 'ring', range: 30, wind: 1.3, cd: 10, m: 2, r: 13, w: 6.5, v: 'fire', e: 'fire' }, { k: 'spiral', range: 30, wind: .6, cd: 10, m: .55, n: 70, sp: 9, dur: 3, v: 'ember', e: 'fire', phase: 1 },
    { k: 'summon', range: 30, wind: .8, cd: 16, m: 0, kind: 'o_hound', n: 4, phase: 1 }, { k: 'cross', range: 30, wind: .9, cd: 7, m: 1.7, n: 8, w: 2, len: 20, v: 'lava', e: 'fire', phase: 2 }, { k: 'chase', range: 30, wind: .6, cd: 7, m: 1.4, n: 8, r: 2.6, v: 'meteor', e: 'fire', phase: 2 }] }),
] as EnemyDef[]).map((e) => [e.id, e]));

export const MINIONS: Record<string, { name: string; model: string; hp: number; dmg: number; speed: number; range: number; rate: number; scale: number; v?: string; tint: [number, number, number]; glow: [number, number, number]; ghost?: boolean }> = {
  knight: { name: 'Tang Binh', model: 'skelknight', hp: 1.6, dmg: 1, speed: 5, range: 2.2, rate: 1, scale: 1.1, tint: [.8, .5, .5], glow: [.35, .04, .03], ghost: true },
  wisp: { name: 'Hồn Cháy', model: 'seraph', hp: .4, dmg: .8, speed: 7, range: 1.8, rate: .7, scale: .7, tint: [1.5, .6, .2], glow: [1.2, .4, .05], ghost: true },
  wolf: { name: 'Sói Tuyết', model: 'hound', hp: 1.3, dmg: 1, speed: 7, range: 1.9, rate: .8, scale: 1, tint: [2.4, 2.8, 3.2], glow: [.12, .25, .4] },
  skeleton: { name: 'Xác Gọi', model: 'skeleton', hp: 1, dmg: 1, speed: 4.6, range: 1.9, rate: 1, scale: .95, tint: [.8, 1, .7], glow: [.03, .12, .02] },
  archer: { name: 'Cung Thủ Xương', model: 'skelarcher', hp: .7, dmg: 1, speed: 4, range: 11, rate: 1.3, scale: .95, v: 'bone', tint: [.8, 1, .7], glow: [.03, .12, .02] },
  golem: { name: 'Hộ Pháp Thịt', model: 'ghoul', hp: 5, dmg: 1.6, speed: 3.8, range: 2.8, rate: 1.5, scale: 1.7, tint: [1, .7, .6], glow: [.04, .1, .01] },
  clone: { name: 'Ảnh Kiếm', model: 'frost', hp: 99, dmg: .6, speed: 6, range: 2.6, rate: .7, scale: 1, tint: [.6, .9, 1.4], glow: [.1, .35, .6], ghost: true },
};

export interface ZoneDef {
  id: string; name: string; sub: string; lvl: [number, number]; boss: string; bossLine: string; foes: string[]; style: 'town' | 'frost' | 'sun' | 'sky' | 'flesh' | 'king';
  quest: string; rooms: number;
}
export const ZONES: ZoneDef[] = [
  { id: 'town', name: 'Trạm Đèn Cuối', sub: 'Nơi trú an toàn', lvl: [1, 1], boss: '', bossLine: '', foes: [], style: 'town', quest: 'Gặp Người Giữ Đèn', rooms: 0 },
  { id: 'frost', name: 'Lũy Sương Câm', sub: 'Thành đá quên tiếng người', lvl: [1, 6], boss: 'b_frost', bossLine: 'Thành đã đổ, nhưng chưa ai bảo nó thôi gác.', foes: ['f_skel', 'f_archer', 'f_wolf', 'f_knight'], style: 'frost', quest: 'Đập vỡ Bàng Nham', rooms: 6 },
  { id: 'sun', name: 'Điện Nhật Trầm', sub: 'Nơi mặt trời được chôn', lvl: [7, 12], boss: 'b_sun', bossLine: 'Nó chôn mặt trời, rồi nằm canh nấm mộ.', foes: ['s_mummy', 's_guard', 's_medusa', 's_scarab'], style: 'sun', quest: 'Hạ Khuyển Vương dưới điện', rooms: 6 },
  { id: 'sky', name: 'Thiên Lan Vỡ', sub: 'Bậc thềm cuối của bầu trời', lvl: [13, 18], boss: 'b_sky', bossLine: 'Họ gọi nó là thần, cho đến bữa nó đói.', foes: ['k_knight', 'k_paladin', 'k_garg', 'k_seraph'], style: 'sky', quest: 'Kéo Lạc Vân xuống đất', rooms: 7 },
  { id: 'flesh', name: 'Mạch Thịt', sub: 'Đất ở đây có nhịp tim', lvl: [19, 24], boss: 'b_flesh', bossLine: 'Một miệng khóc, một miệng cầu, một miệng nhai.', foes: ['m_crawl', 'm_ghoul', 'm_mind', 'm_boom'], style: 'flesh', quest: 'Bịt ba miệng của Tam Khẩu Mẫu', rooms: 7 },
  { id: 'king', name: 'Lò Vua Cháy', sub: 'Ngai đặt trên than hồng', lvl: [25, 30], boss: 'b_king', bossLine: 'Ngài đốt cả vương quốc để sưởi một mình.', foes: ['o_demon', 'o_hound', 'o_imp', 'o_lich'], style: 'king', quest: 'Dập tắt Tận Viêm Đế', rooms: 7 },
];

export const DIFFS = [
  { name: 'Tàn Ấm', desc: 'Cho lần đầu cầm đèn. Quái chậm tay hơn.', hp: .75, dmg: .6, xp: 1, drop: 1, rare: 1, gold: 1 },
  { name: 'Than Hồng', desc: 'Mức chuẩn. Đứng yên là trả giá.', hp: 1, dmg: 1, xp: 1.15, drop: 1.1, rare: 1.25, gold: 1.2 },
  { name: 'Lửa Trần', desc: 'Quái dày máu, đánh đau, đồ hiếm rơi nhiều.', hp: 1.6, dmg: 1.45, xp: 1.4, drop: 1.25, rare: 1.7, gold: 1.5 },
  { name: 'Tro Trắng', desc: 'Không dành cho người còn sống.', hp: 2.6, dmg: 2.1, xp: 1.8, drop: 1.5, rare: 2.6, gold: 2 },
];

export const ELITE_AFFIX: { id: string; name: string; desc: string }[] = [
  { id: 'swift', name: 'Lẹ', desc: 'Nhanh hơn 35%' }, { id: 'tough', name: 'Dày', desc: 'Giảm 35% sát thương nhận' }, { id: 'vamp', name: 'Khát', desc: 'Đánh trúng hồi máu' },
  { id: 'nova', name: 'Nứt', desc: 'Chết thì nổ' }, { id: 'storm', name: 'Nhiễm Lôi', desc: 'Gọi sét định kỳ' }, { id: 'frost', name: 'Rét', desc: 'Đòn làm chậm' }, { id: 'summon', name: 'Đông Con', desc: 'Gọi thêm quái' },
];

export const SHRINES: { name: string; desc: string; mods: StatMods; color: string }[] = [
  { name: 'Đền Vọng', desc: '50% kỹ năng tự lặp lại', mods: { echo: 50 }, color: '#b388ff' },
  { name: 'Đền Gió', desc: '+30% tốc chạy, +20% tốc đánh', mods: { movePct: 30, castPct: 20 }, color: '#7fd8ff' },
  { name: 'Đền Than', desc: '+50% sát thương', mods: { dmgPct: 50 }, color: '#ff8a3c' },
  { name: 'Đền Xương', desc: 'Giảm 35% sát thương nhận', mods: { dr: 35 }, color: '#e8d8b8' },
  { name: 'Đền Tham', desc: '+100% đồ hiếm và vàng', mods: { magicFind: 100, goldPct: 100 }, color: '#ffd54a' },
];
