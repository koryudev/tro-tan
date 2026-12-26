// Vòng Tàn: 18 nhánh xoắn ốc mọc từ tim lửa, mỗi nhánh một hệ phái. Vị trí nút sinh bằng công thức.
import type { StatMods } from './skills.ts';
import type { Proc } from './content.ts';
import { CLASSES } from './content.ts';

export interface PNode {
  id: number; branch: number; kind: 'core' | 'small' | 'note' | 'key' | 'tip'; name: string; mods: StatMods; desc?: string; flag?: string; proc?: Proc;
  x: number; y: number; links: number[];
}
type Note = [string, StatMods, Proc?];
interface BranchDef { small: StatMods[]; notes: [Note, Note, Note]; key: [string, string, string, StatMods] }
const P = (on: Proc['on'], p: number, icd: number, dmg: number, elem: Proc['elem'], part: Proc['part'], txt: string): Proc => ({ on, p, icd, dmg, elem, part, txt });

const B: BranchDef[] = [
  { small: [{ physPct: 7 }, { life: 14 }, { leechPct: .5 }, { str: 8 }], notes: [['Khát Sắt', { physPct: 18, statusPct: 15 }], ['Vết Không Khép', { dotPct: 35 }, P('hit', 8, 1.5, .6, 'phys', { k: 'nova', at: 'hit', r: 2.6, st: 100, v: 'blood' }, '8% khi đánh trúng: nổ huyết quanh mục tiêu')], ['Tim Thứ Hai', { lifePct: 12, lifeRegen: 1 }]],
    key: ['Trả Bằng Máu', 'Không còn mana. Kỹ năng tốn sinh lực. Sát thương tổng +20%.', 'bloodMagic', { more: 20 }] },
  { small: [{ physPct: 7 }, { areaPct: 8 }, { str: 8 }, { armor: 18 }], notes: [['Gót Chì', { areaPct: 20, stunPct: 20 }], ['Dư Chấn', { aoe: 12 }, P('hit', 7, 1.2, .8, 'phys', { k: 'nova', at: 'hit', r: 3, v: 'crack', stun: .3 }, '7% khi đánh trúng: đất nứt gây choáng')], ['Thân Đá', { armorPct: 25, lifePct: 6 }]],
    key: ['Chân Rễ', 'Vùng ảnh hưởng +35%, miễn đẩy lùi. Tốc chạy -15%.', 'rooted', { aoe: 35, movePct: -15 }] },
  { small: [{ armor: 22 }, { life: 14 }, { resAll: 3 }, { thorns: .15 }], notes: [['Nợ Trả Nợ', { thorns: 1 }], ['Tường Người', { armorPct: 30, dr: 3 }], ['Khiên Lời Thề', { lifePct: 8 }, P('hurt', 15, 5, 0, 'phys', { k: 'shield', hp: .12, dur: 4 }, '15% khi bị đánh: nhận khiên 12% máu')]],
    key: ['Da Là Tường', 'Giáp nhân đôi. Không thể né. 1% giáp cộng vào sát thương %.', 'wall', { armorPct: 100 }] },
  { small: [{ firePct: 7 }, { projPct: 7 }, { int: 8 }, { castPct: 2 }], notes: [['Tay Ném Than', { projPct: 18, projSpd: 15 }], ['Bụi Lửa', { firePct: 18 }, P('hit', 8, .8, .5, 'fire', { k: 'proj', at: 'hit', n: 3, spread: 360, sp: 12, r: .35, life: .7, home: 3, v: 'ember' }, '8% khi đánh trúng: bắn 3 tàn lửa')], ['Mắt Lò', { critChance: 5, critMult: 20 }]],
    key: ['Tàn Không Rơi', 'Mọi đạn đều phát nổ nhỏ khi trúng (45% sát thương). Tốc độ đạn -20%.', 'projBoom', { projSpd: -20 }] },
  { small: [{ firePct: 7 }, { dotPct: 8 }, { durPct: 5 }, { life: 12 }], notes: [['Đất Nhớ Lửa', { durPct: 20, dotPct: 15 }], ['Dòng Chậm', { areaPct: 20 }, P('kill', 15, 1, .3, 'fire', { k: 'zone', at: 'hit', r: 2.2, dur: 3, tick: .4, v: 'lava' }, '15% khi hạ gục: để lại vũng dung nham')], ['Vỏ Nguội', { armorPct: 20, resAll: 8 }]],
    key: ['Đất Cháy', 'Vùng hiệu lực gây +50% sát thương và lâu hơn 30%. Đòn trực tiếp -20%.', 'zoneLord', { durPct: 30 }] },
  { small: [{ firePct: 7 }, { lifeRegen: .3 }, { mana: 10 }, { life: 12 }], notes: [['Dầu Trong Máu', { firePct: 15, lifePct: 6 }], ['Hồn Đưa Lối', { minionPct: 15 }, P('kill', 12, 2, 1, 'fire', { k: 'orbit', n: 1, r: 2.3, dur: 6, v: 'flame' }, '12% khi hạ gục: một ngọn lửa bay quanh bạn')], ['Cháy Hai Đầu', { castPct: 8, dmgPct: 12 }]],
    key: ['Tim Than', 'Mỗi 10% sinh lực đã mất cho +7% sát thương. Hồi phục tự nhiên giảm một nửa.', 'lowLife', {}] },
  { small: [{ coldPct: 7 }, { statusPct: 5 }, { armor: 14 }, { int: 6 }], notes: [['Kẽ Nứt', { coldPct: 15, critMult: 20 }], ['Mọc Răng', { areaPct: 15 }, P('crit', 20, 1, .9, 'cold', { k: 'nova', at: 'hit', r: 2.6, v: 'crystal' }, '20% khi chí mạng: tinh thể mọc quanh mục tiêu')], ['Lõi Lạnh', { resAll: 8, lifePct: 8 }]],
    key: ['Thủy Tinh', 'Kẻ chết khi đóng băng vỡ tung, gây 30% máu tối đa của nó. Không thể thiêu đốt.', 'shatter', { statusPct: 15 }] },
  { small: [{ meleePct: 7 }, { castPct: 2 }, { dex: 8 }, { coldPct: 5 }], notes: [['Nhịp Đôi', { castPct: 10 }], ['Mũi Trước Lời', { meleePct: 20 }, P('dash', 100, 1.5, .8, 'cold', { k: 'nova', r: 2.8, v: 'cold' }, 'Khi lướt: nổ sương quanh mình')], ['Gót Không Dấu', { movePct: 8, dodge: 5 }]],
    key: ['Không Đứng Yên', 'Sau khi lướt hoặc nhảy, đòn kế tiếp trong 2 giây +60% sát thương.', 'flow', { movePct: 5 }] },
  { small: [{ coldPct: 7 }, { durPct: 5 }, { mana: 10 }, { dotPct: 7 }], notes: [['Mùa Không Tên', { coldPct: 16, durPct: 12 }], ['Hơi Thở Bầy', { minionPct: 25 }], ['Tuyết Đọng', { aoe: 12 }, P('hit', 6, 2, .35, 'cold', { k: 'zone', at: 'hit', r: 2.6, dur: 3, tick: .4, slow: 40, v: 'snow' }, '6% khi đánh trúng: đám tuyết tại chỗ')]],
    key: ['Mùa Đông Riêng', 'Kẻ địch trong 8 mét chậm 25% và nhận thêm 15% sát thương. Giáp -25%.', 'winter', { armorPct: -25 }] },
  { small: [{ lightPct: 7 }, { int: 7 }, { critChance: 1 }, { mana: 10 }], notes: [['Tia Dẫn', { lightPct: 15, chainN: 1 }], ['Cắn Trả', { critMult: 25 }, P('crit', 20, .8, .6, 'light', { k: 'chain', at: 'hit', n: 3, range: 7, v: 'arc' }, '20% khi chí mạng: sét lan 3 mục tiêu')], ['Dây Đồng', { manaRegen: 2, manaPct: 12 }]],
    key: ['Mạch Kín', 'Sét lan thêm 3 mục tiêu. Mỗi mục tiêu trúng sét hồi 1 mana. Sát thương không phải Sét -20%.', 'circuit', { chainN: 3 }] },
  { small: [{ movePct: 2 }, { dodge: 2 }, { dex: 8 }, { castPct: 2 }], notes: [['Chạy Trước Bóng', { movePct: 8, dodge: 4 }], ['Gió Cắt', { projPct: 14, meleePct: 14 }, P('dash', 100, 1.2, .5, 'light', { k: 'proj', n: 3, spread: 40, sp: 20, r: .8, pierce: 9, life: .4, v: 'windblade' }, 'Khi lướt: phóng 3 lưỡi gió')], ['Tay Nhanh Mắt', { castPct: 9, critChance: 3 }]],
    key: ['Thân Không', 'Né +30%. Sinh lực tối đa -25%.', 'hollow', { dodge: 30, lifePct: -25 }] },
  { small: [{ lightPct: 7 }, { areaPct: 7 }, { mana: 12 }, { armor: 12 }], notes: [['Cực Trái', { aoe: 12, lightPct: 10 }], ['Vỏ Tĩnh Điện', { manaPct: 15 }, P('hurt', 20, 3, 1.2, 'light', { k: 'nova', r: 4, v: 'light', kb: 6 }, '20% khi bị đánh: phóng xung điện')], ['Cực Phải', { dmgPct: 14, resAll: 6 }]],
    key: ['Lõi Tĩnh', 'Nhận khiên bằng 45% mana tối đa, tự hồi sau 4 giây không trúng đòn.', 'manaShield', { manaPct: 10 }] },
  { small: [{ projPct: 7 }, { dex: 8 }, { critChance: 1 }, { physPct: 6 }], notes: [['Dây Nỏ Căng', { projPct: 16, projSpd: 15 }], ['Đầu Mũi Thép', { pierce: 1, physPct: 12 }], ['Phát Thừa', { critChance: 4 }, P('hit', 10, .6, .6, 'phys', { k: 'proj', n: 2, spread: 24, sp: 26, r: .35, v: 'arrow' }, '10% khi đánh trúng: bắn thêm 2 mũi tên')]],
    key: ['Một Mũi', 'Kỹ năng đạn chỉ còn một viên. Mỗi viên mất đi cho +30% sát thương.', 'oneShot', {}] },
  { small: [{ dmgPct: 5 }, { durPct: 5 }, { dex: 6 }, { life: 12 }], notes: [['Thợ Rèn Bẫy', { trapPct: 25 }], ['Lò Xo Kép', { cdr: 8 }, P('kill', 14, 2, 1, 'phys', { k: 'trap', at: 'hit', n: 1, r: 1.8, arm: .4, dur: 10, sub: [{ k: 'nova', r: 2.4, v: 'fire' }] }, '14% khi hạ gục: để lại một quả mìn')], ['Áo Dày', { lifePct: 9, armorPct: 12 }]],
    key: ['Kẻ Giăng Lưới', 'Bẫy và tượng đặt gấp đôi số lượng. Đòn trực tiếp -30%.', 'trapper', { trapPct: 10 }] },
  { small: [{ shadowPct: 7 }, { critMult: 7 }, { dodge: 2 }, { critChance: 1 }], notes: [['Lưỡi Sau Lưng', { critMult: 35 }], ['Bầy Đen', { shadowPct: 15 }, P('crit', 15, 1, .7, 'shadow', { k: 'proj', n: 2, spread: 120, sp: 11, r: .5, home: 6, life: 2.5, v: 'crow' }, '15% khi chí mạng: gọi 2 con quạ')], ['Mượn Đêm', { leechPct: 1, movePct: 5 }]],
    key: ['Đòn Đầu', 'Luôn chí mạng lên kẻ còn trên 85% máu. Không thể chí mạng kẻ dưới 30%.', 'opener', {}] },
  { small: [{ poisonPct: 7 }, { dotPct: 8 }, { statusPct: 5 }, { int: 7 }], notes: [['Men Chua', { poisonPct: 18 }], ['Hắt Hơi', { dotPct: 18 }, P('kill', 18, .8, .35, 'poison', { k: 'zone', at: 'hit', r: 2.4, dur: 3.5, tick: .4, st: 60, v: 'gas' }, '18% khi hạ gục: xác tỏa khí độc')], ['Quen Thuốc', { resAll: 10, lifeRegen: 1 }]],
    key: ['Hai Tầng Dịch', 'Mỗi lần gây độc thêm hai tầng. Sát thương trực tiếp -25%.', 'doublePoison', {}] },
  { small: [{ minionPct: 10 }, { mana: 10 }, { life: 12 }, { shadowPct: 5 }], notes: [['Gọi Thêm Người', { minionN: 1 }], ['Xương Chắc', { minionPct: 28 }], ['Không Bỏ Phí', { life: 25 }, P('kill', 10, 3, 1, 'shadow', { k: 'summon', kind: 'skeleton', n: 1, dur: 12, max: 6 }, '10% khi hạ gục: xác đứng dậy phục vụ')]],
    key: ['Chủ Đàn', 'Triệu hồi thêm 2, mạnh hơn 50%. Sát thương của chính bạn -45%.', 'overlord', { minionN: 2, minionPct: 50 }] },
  { small: [{ shadowPct: 7 }, { int: 8 }, { durPct: 5 }, { leechPct: .4 }], notes: [['Lưỡi Đen', { shadowPct: 18 }], ['Ghi Sổ', { cursePct: 25 }], ['Đếm Ngược', { critChance: 4 }, P('hit', 6, 2, 1, 'shadow', { k: 'rain', at: 'hit', n: 1, r: 0, hr: 2.6, dur: .7, v: 'coffin' }, '6% khi đánh trúng: một cỗ quan tài rơi xuống')]],
    key: ['Nợ Chồng', 'Nguyền chồng không giới hạn, mỗi lời nguyền trên mục tiêu cho +15% sát thương. Không thể hút máu.', 'debt', {}] },
];

const STAT_WORD = ['Tàn', 'Vết', 'Mạch', 'Lõi'];
export const NODES: PNode[] = [{ id: 0, branch: -1, kind: 'core', name: 'Tim Lửa', mods: {}, x: 0, y: 0, links: [] }];
export const BRANCH_TIP: number[] = [];
export const BRANCH_KEY: number[] = [];
// Mỗi nhánh: thân 9 nút, 2 cành phụ, nút luật nằm trên cành riêng, ngọn ở cuối.
for (let b = 0; b < 18; b++) {
  const d = B[b];
  const a0 = (b / 18) * Math.PI * 2 - Math.PI / 2;
  const add = (kind: PNode['kind'], step: number, side: number, name: string, mods: StatMods, link: number, more: Partial<PNode> = {}) => {
    const r = 250 + step * 88;
    const a = a0 + step * 0.115 + side / r;
    const id = NODES.length;
    NODES.push({ id, branch: b, kind, name, mods, x: Math.cos(a) * r, y: Math.sin(a) * r, links: [link], ...more });
    NODES[link].links.push(id);
    return id;
  };
  const sm = (i: number) => d.small[i % 4];
  const nm = (i: number) => `${STAT_WORD[i % 4]} ${CLASSES[Math.floor(b / 3)].schools[b % 3].name}`;
  let p = add('small', 0, 0, nm(0), sm(0), 0);
  p = add('small', 1, 0, nm(1), sm(1), p);
  const n1 = add('note', 2, 0, d.notes[0][0], d.notes[0][1], p, { proc: d.notes[0][2] });
  const t1 = add('small', 2.6, 62, nm(3), sm(3), n1);
  const t2 = add('small', 3.6, 78, nm(0), sm(0), t1);
  p = add('small', 3, 0, nm(2), sm(2), n1);
  p = add('small', 4, 0, nm(3), sm(3), p);
  const n2 = add('note', 5, 0, d.notes[1][0], d.notes[1][1], p, { proc: d.notes[1][2] });
  NODES[t2].links.push(n2); NODES[n2].links.push(t2);
  const k0 = add('small', 5.6, -64, nm(1), sm(1), n2);
  BRANCH_KEY[b] = add('key', 6.7, -92, d.key[0], d.key[3], k0, { desc: d.key[1], flag: d.key[2] });
  p = add('small', 6, 0, nm(0), sm(0), n2);
  p = add('small', 7, 0, nm(2), sm(2), p);
  const n3 = add('note', 8, 0, d.notes[2][0], d.notes[2][1], p, { proc: d.notes[2][2] });
  BRANCH_TIP[b] = add('tip', 9.1, 0, `Ngọn ${CLASSES[Math.floor(b / 3)].schools[b % 3].name}`, { dmgPct: 6 }, n3, { desc: 'Học nút này để nối nhánh với một ngọn khác (Kết Tàn).' });
}

/** Kết Tàn: nối hai ngọn nhánh. Hiệu ứng tra theo cặp lớp gốc của hai nhánh. */
export interface Fusion { name: string; desc: string; mods: StatMods; proc?: Proc }
const F: Record<string, Fusion> = {
  '00': { name: 'Tang Phục', desc: 'Máu và đá hòa làm một', mods: { lifePct: 15, armorPct: 25, physPct: 20 } },
  '11': { name: 'Lò Kín', desc: 'Lửa ăn lửa', mods: { firePct: 40, dotPct: 20 } },
  '22': { name: 'Đêm Hồ Băng', desc: 'Mặt hồ không gợn', mods: { coldPct: 30, statusPct: 25, dodge: 6 } },
  '33': { name: 'Mây Tích', desc: 'Điện áp dồn', mods: { lightPct: 30, castPct: 12, chainN: 1 } },
  '44': { name: 'Giờ Săn', desc: 'Con mồi biết trước', mods: { critChance: 8, critMult: 40, projPct: 15 } },
  '55': { name: 'Sổ Tử', desc: 'Tên nào cũng có', mods: { minionPct: 30, dotPct: 30, shadowPct: 20 } },
  '01': { name: 'Thép Nung', desc: 'Đòn cận chiến phun lửa', mods: { physPct: 15, firePct: 15 }, proc: P('hit', 14, .7, .7, 'fire', { k: 'arc', r: 5, ang: 60, v: 'fire' }, '14% khi đánh trúng: quạt lửa trước mặt') },
  '02': { name: 'Sắt Đông', desc: 'Giáp phủ băng', mods: { armorPct: 30, coldPct: 15 }, proc: P('hurt', 25, 2, 1, 'cold', { k: 'nova', r: 4, v: 'crystal' }, '25% khi bị đánh: gai băng bật ra') },
  '03': { name: 'Búa Sấm', desc: 'Mỗi cú nện kéo theo sét', mods: { stunPct: 20 }, proc: P('hit', 10, .8, 1.2, 'light', { k: 'rain', at: 'hit', n: 1, r: 0, hr: 2.4, dur: .15, v: 'bolt' }, '10% khi đánh trúng: sét giáng') },
  '04': { name: 'Đao Phủ Rừng', desc: 'Kẻ yếu ngã trước', mods: { critMult: 35, physPct: 20 }, proc: P('crit', 20, 1, .8, 'phys', { k: 'nova', at: 'hit', r: 2.6, v: 'blood', st: 100 }, '20% khi chí mạng: nổ huyết') },
  '05': { name: 'Mồ Chung', desc: 'Máu nuôi xác', mods: { lifePct: 10, minionPct: 30 }, proc: P('kill', 12, 2, 1.4, 'shadow', { k: 'summon', kind: 'knight', n: 1, dur: 10, max: 3 }, '12% khi hạ gục: gọi một Tang Binh') },
  '12': { name: 'Hơi Nước', desc: 'Băng gặp lửa thì nổ', mods: { firePct: 15, coldPct: 15 }, proc: P('hit', 12, .8, 1, 'fire', { k: 'nova', at: 'hit', r: 3, v: 'smoke' }, '12% khi đánh trúng: nổ hơi nước') },
  '13': { name: 'Bão Lửa', desc: 'Lửa cưỡi sét', mods: { firePct: 15, lightPct: 15 }, proc: P('kill', 14, 2, .4, 'fire', { k: 'proj', at: 'hit', n: 1, sp: 4, r: 1.7, pierce: 999, life: 3, tick: .3, home: 2, v: 'tornado' }, '14% khi hạ gục: sinh lốc lửa') },
  '14': { name: 'Tên Lửa Đêm', desc: 'Mũi tên mang than', mods: { projPct: 20, firePct: 15 }, proc: P('hit', 10, .6, .7, 'fire', { k: 'nova', at: 'hit', r: 2.4, v: 'fire' }, '10% khi đánh trúng: nổ lửa') },
  '15': { name: 'Lò Thiêu', desc: 'Dịch cháy xanh', mods: { dotPct: 45 }, proc: P('kill', 18, 1, .4, 'fire', { k: 'zone', at: 'hit', r: 2.4, dur: 3, tick: .4, v: 'lava' }, '18% khi hạ gục: vũng lửa') },
  '23': { name: 'Từ Quang', desc: 'Cực quang quất xuống', mods: { coldPct: 15, lightPct: 15 }, proc: P('hit', 10, .7, .7, 'cold', { k: 'chain', at: 'hit', n: 4, range: 7, v: 'arc' }, '10% khi đánh trúng: tia lạnh lan 4 mục tiêu') },
  '24': { name: 'Đi Săn Tuyết', desc: 'Dấu chân đóng băng', mods: { critChance: 5, coldPct: 15 }, proc: P('crit', 18, .8, .6, 'cold', { k: 'proj', at: 'hit', n: 5, spread: 360, sp: 16, r: .35, life: .5, v: 'shard' }, '18% khi chí mạng: mảnh băng văng') },
  '25': { name: 'Nhà Xác', desc: 'Lạnh và chết là anh em', mods: { minionPct: 20, coldPct: 15, statusPct: 15 }, proc: P('hit', 6, 2, .4, 'cold', { k: 'zone', at: 'hit', r: 3, dur: 3, tick: .4, slow: 60, v: 'hands' }, '6% khi đánh trúng: tay lạnh níu chân') },
  '34': { name: 'Dây Điện Trần', desc: 'Bẫy có điện', mods: { trapPct: 25, lightPct: 15 }, proc: P('hit', 9, .8, .6, 'light', { k: 'chain', at: 'hit', n: 3, range: 7, v: 'arc' }, '9% khi đánh trúng: sét lan') },
  '35': { name: 'Não Điện', desc: 'Giật cho xác chạy', mods: { minionPct: 25, lightPct: 15, castPct: 6 } },
  '45': { name: 'Phu Đào Huyệt', desc: 'Đào trước, bắn sau', mods: { trapPct: 20, shadowPct: 20 }, proc: P('kill', 14, 1.5, 1, 'shadow', { k: 'proj', at: 'hit', n: 3, spread: 360, sp: 10, r: .45, home: 6, life: 2, v: 'bone' }, '14% khi hạ gục: 3 mảnh xương truy đuổi') },
};
export const MAX_FUSION = 2;
export function fusionOf(b1: number, b2: number): Fusion {
  const [x, y] = [Math.floor(b1 / 3), Math.floor(b2 / 3)].sort();
  return F[`${x}${y}`];
}

/** Thăng hoa: mỗi hệ phái 4 nút theo thứ tự, tốn 1 điểm mỗi nút (nút cuối 2). */
export interface AscNode { name: string; mods: StatMods; proc?: Proc; desc?: string; flag?: string }
const A = (name: string, mods: StatMods, proc?: Proc): AscNode => ({ name, mods, proc });
export const ASCEND: AscNode[][] = [
  [A('Áo Tang Đỏ', { physPct: 25, leechPct: 1 }), A('Rượu Tế', { lifePct: 12 }), A('Vết Cũ', { statusPct: 40, dotPct: 40 }), A('Huyết Lệnh', { more: 15 }, P('kill', 25, 1, 1.5, 'phys', { k: 'det', what: 'corpse', at: 'hit', range: 4, r: 3.4, n: 1, v: 'blood' }, '25% khi hạ gục: xác nổ'))],
  [A('Bàn Chân Núi', { areaPct: 30 }), A('Nứt Sâu', { aoe: 20 }), A('Đất Giữ Người', { stunPct: 40 }), A('Địa Chủ', { more: 12 }, P('cast', 20, 1, .9, 'phys', { k: 'nova', r: 4, v: 'crack', stun: .3 }, '20% khi thi triển: đất nứt quanh bạn'))],
  [A('Áo Ba Lớp', { armorPct: 40 }), A('Trả Đủ', { thorns: 2 }), A('Không Lùi', { dr: 10 }), A('Thành Trì Cuối', { lifePct: 20, more: 8 })],
  [A('Lò Trong Tay', { projPct: 25 }), A('Tàn Đôi', { projN: 1 }), A('Lửa Có Mắt', { critChance: 8 }), A('Mưa Không Dứt', { more: 10 }, P('cast', 18, 1.2, 1.4, 'fire', { k: 'rain', at: 'cur', n: 2, r: 2, hr: 2.4, dur: .7, v: 'meteor' }, '18% khi thi triển: thiên thạch rơi'))],
  [A('Chân Trần', { dotPct: 40 }), A('Đất Khát', { durPct: 30, aoe: 10 }), A('Vỏ Bazan', { armorPct: 30, resAll: 10 }), A('Lòng Núi', { more: 18 })],
  [A('Đuốc Sống', { firePct: 30 }), A('Tro Biết Thở', { lifeRegen: 2.5 }), A('Ngọn Thứ Hai', { castPct: 15 }), A('Không Tắt', { more: 12, lifePct: 10 })],
  [A('Tinh Thể Gốc', { coldPct: 30 }), A('Đông Tủy', { statusPct: 40 }), A('Góc Khúc Xạ', { critMult: 50 }), A('Vỡ Đẹp', { more: 14 }, P('kill', 30, .5, 1, 'cold', { k: 'proj', at: 'hit', n: 6, spread: 360, sp: 15, r: .4, life: .5, v: 'shard' }, '30% khi hạ gục: mảnh băng văng tứ phía'))],
  [A('Bước Thứ Nhất', { castPct: 12 }), A('Bước Thứ Hai', { movePct: 12, dodge: 8 }), A('Bước Thứ Ba', { meleePct: 35 }), A('Bước Không Đếm', { more: 12, cdr: 15 })],
  [A('Mắt Bão', { aoe: 20 }), A('Bầy Trắng', { minionPct: 50 }), A('Tuyết Dày', { durPct: 35 }), A('Đông Chí', { more: 15 })],
  [A('Mạch Thứ Nhất', { lightPct: 30 }), A('Mạch Rẽ Đôi', { chainN: 2 }), A('Áp Suất', { critChance: 8 }), A('Trời Chọn', { more: 12 }, P('crit', 15, 1, 2, 'light', { k: 'rain', at: 'hit', n: 1, r: 0, hr: 2.6, dur: .15, v: 'bolt' }, '15% khi chí mạng: sét giáng'))],
  [A('Gió Ngược', { movePct: 15 }), A('Khe Hở', { dodge: 12 }), A('Tay Hai Lưỡi', { castPct: 18 }), A('Người Của Gió', { more: 14, critMult: 25 })],
  [A('Hai Cực', { areaPct: 30 }), A('Kho Điện', { manaPct: 40 }), A('Vỏ Từ', { armorPct: 25, dr: 5 }), A('Tâm Trường', { more: 15 })],
  [A('Mắt Diều Hâu', { projPct: 30 }), A('Hai Dây', { projN: 1 }), A('Kẽ Giáp', { pierce: 2, critChance: 5 }), A('Phát Định Mệnh', { more: 16 })],
  [A('Hộp Đồ Nghề', { trapPct: 40 }), A('Kiên Nhẫn', { durPct: 30, cdr: 10 }), A('Lò Xo Ba', { aoe: 20 }), A('Chủ Rừng', { more: 15 })],
  [A('Da Đêm', { dodge: 10, critChance: 5 }), A('Nhắm Gáy', { critMult: 60 }), A('Bước Mù', { movePct: 12, leechPct: 1.5 }), A('Kẻ Không Tên', { more: 16 })],
  [A('Ống Nghiệm', { poisonPct: 30 }), A('Ổ Dịch', { statusPct: 40 }), A('Miễn Nhiễm', { resAll: 15, lifePct: 8 }), A('Ca Đầu Tiên', { more: 10, dotPct: 60 })],
  [A('Danh Sách', { minionPct: 40 }), A('Thêm Chỗ Nằm', { minionN: 2 }), A('Áo Xương', { armorPct: 30, lifePct: 8 }), A('Trưởng Đoàn', { minionPct: 80 })],
  [A('Miệng Lưỡi', { shadowPct: 30 }), A('Nhắc Tên', { cursePct: 40 }), A('Lấy Lãi', { leechPct: 2 }), A('Gạch Tên', { more: 16 })],
];
export const ascCost = (i: number) => (i === 3 ? 2 : 1);

export function allocated(set: Set<number>, id: number) { return id === 0 || set.has(id); }
/** Nút được học khi có hàng xóm đã học. */
export function canLearn(set: Set<number>, id: number): boolean {
  return id !== 0 && !set.has(id) && NODES[id].links.some((l) => allocated(set, l));
}
/** Hoàn được khi các nút còn lại vẫn nối về tim lửa. */
export function canRefund(set: Set<number>, id: number): boolean {
  if (!set.has(id)) return false;
  const seen = new Set<number>([0]); const q = [0];
  while (q.length) { for (const l of NODES[q.pop()!].links) if (l !== id && set.has(l) && !seen.has(l)) { seen.add(l); q.push(l); } }
  for (const n of set) if (n !== id && !seen.has(n)) return false;
  return true;
}
export function pathTo(set: Set<number>, id: number): number[] {
  const prev = new Map<number, number>(); const q: number[] = [0, ...set]; const seen = new Set(q);
  while (q.length) {
    const c = q.shift()!;
    if (c === id) { const out: number[] = []; let x = id; while (!allocated(set, x)) { out.unshift(x); x = prev.get(x)!; } return out; }
    for (const l of NODES[c].links) if (!seen.has(l)) { seen.add(l); prev.set(l, c); q.push(l); }
  }
  return [];
}
