import type { StatMods } from './skills.ts';
import type { Proc } from './content.ts';
export type Slot = 'weapon' | 'helm' | 'chest' | 'gloves' | 'boots' | 'belt' | 'amulet' | 'ring1' | 'ring2';
export const SLOTS: Slot[] = ['weapon', 'helm', 'chest', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2'];
export const SLOT_NAME: Record<Slot, string> = { weapon: 'Vũ khí', helm: 'Mũ', chest: 'Áo giáp', gloves: 'Găng', boots: 'Giày', belt: 'Đai', amulet: 'Dây chuyền', ring1: 'Nhẫn', ring2: 'Nhẫn' };
export const RAR = ['Thường', 'Phép', 'Hiếm', 'Độc nhất'];
export const RAR_COLOR = ['#c9c2b4', '#7da7ff', '#ffd84d', '#ff7a2e'];

export const STAT_NAME: Record<string, [string, string]> = {
  str: ['Sức mạnh', ''], dex: ['Nhanh nhẹn', ''], int: ['Trí lực', ''], life: ['Sinh lực', ''], lifePct: ['Sinh lực tối đa', '%'], lifeRegen: ['Hồi sinh lực mỗi giây', '%'],
  mana: ['Mana', ''], manaPct: ['Mana tối đa', '%'], manaRegen: ['Hồi mana mỗi giây', ''], dmgPct: ['Sát thương', '%'], physPct: ['Sát thương Vật Lý', '%'], firePct: ['Sát thương Lửa', '%'], coldPct: ['Sát thương Băng', '%'],
  lightPct: ['Sát thương Sét', '%'], poisonPct: ['Sát thương Độc', '%'], shadowPct: ['Sát thương Bóng Tối', '%'], meleePct: ['Sát thương cận chiến', '%'], projPct: ['Sát thương đạn', '%'], areaPct: ['Sát thương vùng', '%'],
  dotPct: ['Sát thương theo thời gian', '%'], trapPct: ['Sát thương bẫy và tượng', '%'], minionPct: ['Sát thương và máu triệu hồi', '%'], minionN: ['Số lượng triệu hồi', ''], aoe: ['Vùng ảnh hưởng', '%'], castPct: ['Tốc độ ra đòn', '%'],
  critChance: ['Tỉ lệ chí mạng', '%'], critMult: ['Sát thương chí mạng', '%'], movePct: ['Tốc độ chạy', '%'], armor: ['Giáp', ''], armorPct: ['Giáp', '%'], dodge: ['Tỉ lệ né', '%'], resAll: ['Kháng nguyên tố', '%'],
  leechPct: ['Hút sinh lực', '%'], dr: ['Giảm sát thương nhận', '%'], thorns: ['Phản đòn (x sát thương vũ khí)', ''], cdr: ['Giảm hồi chiêu', '%'], projN: ['Số đạn', ''], projSpd: ['Tốc độ đạn', '%'], pierce: ['Xuyên', ''], bounce: ['Nảy', ''], chainN: ['Sét lan thêm', ''],
  statusPct: ['Tỉ lệ gây hiệu ứng', '%'], stunPct: ['Thời gian choáng', '%'], durPct: ['Thời gian hiệu lực', '%'], goldPct: ['Vàng nhặt được', '%'], magicFind: ['Tỉ lệ đồ hiếm', '%'], more: ['Sát thương tổng', '%'], cursePct: ['Hiệu lực nguyền', '%'],
  onKill: ['Sinh lực mỗi lần hạ gục', ''], wpn: ['Sát thương vũ khí', '%'], flat: ['Sát thương cộng thêm', ''], echo: ['Tỉ lệ lặp lại kỹ năng', '%'], xpPct: ['Kinh nghiệm', '%'], weak: ['Kẻ địch yếu đi', '%'],
};

/** Gốc đồ theo ô: [tên theo 3 bậc, icon] */
export const WEAPON_BASE = [['Đại Kiếm Sắt', 'Đại Kiếm Tang', 'Đại Kiếm Vua'], ['Trượng Than', 'Trượng Tế', 'Trượng Nhật'], ['Kiếm Hồ', 'Kiếm Sương', 'Kiếm Đông Chí'], ['Song Đao Đồng', 'Song Đao Gió', 'Song Đao Lôi'], ['Nỏ Săn', 'Nỏ Thép', 'Nỏ Đêm'], ['Lư Đất', 'Lư Đồng', 'Lư Dịch Chúa']];
export const ARMOR_BASE: Record<string, { n: string[]; ico: number[]; imp: string }> = {
  helm: { n: ['Mũ Trụ', 'Mũ Trùm', 'Vương Miện Đông', 'Mặt Nạ Lôi', 'Mũ Thợ Săn', 'Mặt Nạ Mỏ'], ico: [12, 13, 14, 15, 16, 17], imp: 'armor' },
  chest: { n: ['Giáp Tấm', 'Áo Tế', 'Giáp Sương', 'Áo Da', 'Áo Săn', 'Áo Vá'], ico: [18, 19, 20, 21, 22, 23], imp: 'armor' },
  gloves: { n: ['Găng Sắt', 'Găng Vải', 'Găng Da'], ico: [24, 25, 26], imp: 'armor' },
  boots: { n: ['Giày Sắt', 'Giày Vải', 'Giày Da'], ico: [27, 28, 29], imp: 'armor' },
  belt: { n: ['Đai Khóa', 'Đai Xích'], ico: [30, 31], imp: 'life' },
  amulet: { n: ['Dây Bạc', 'Dây Tàn'], ico: [32, 33], imp: 'dmgPct' },
  ring: { n: ['Nhẫn Trơn', 'Nhẫn Đá'], ico: [34, 35], imp: 'flat' },
};

/** Dòng thuộc tính: khoảng giá trị ở cấp 1 và cấp 30. */
export interface AffixDef { k: string; a: [number, number]; b: [number, number]; slots: string; w: number; pre: string }
const W = 'weapon', AR = 'helm chest gloves boots', JE = 'belt amulet ring';
export const AFFIXES: AffixDef[] = [
  { k: 'wpn', a: [10, 20], b: [50, 90], slots: W, w: 10, pre: 'Khát Máu' }, { k: 'flat', a: [1, 3], b: [16, 34], slots: `${W} gloves ring`, w: 8, pre: 'Bén' },
  { k: 'castPct', a: [4, 7], b: [10, 18], slots: `${W} gloves ring`, w: 7, pre: 'Lẹ Tay' }, { k: 'critChance', a: [2, 4], b: [5, 10], slots: `${W} gloves helm amulet`, w: 7, pre: 'Tinh Mắt' }, { k: 'critMult', a: [8, 14], b: [24, 45], slots: `${W} amulet ring`, w: 7, pre: 'Hiểm' },
  { k: 'life', a: [8, 16], b: [70, 130], slots: `${AR} ${JE}`, w: 14, pre: 'Dai' }, { k: 'mana', a: [6, 12], b: [30, 60], slots: `helm ${JE}`, w: 8, pre: 'Sâu' }, { k: 'armor', a: [8, 16], b: [70, 140], slots: `${AR} belt`, w: 10, pre: 'Dày' }, { k: 'armorPct', a: [8, 14], b: [22, 40], slots: AR, w: 6, pre: 'Nặng' },
  { k: 'resAll', a: [3, 6], b: [10, 18], slots: `${AR} ${JE}`, w: 9, pre: 'Trơ' }, { k: 'str', a: [3, 7], b: [18, 34], slots: `${W} ${AR} ${JE}`, w: 6, pre: 'Lực Sĩ' }, { k: 'dex', a: [3, 7], b: [18, 34], slots: `${W} ${AR} ${JE}`, w: 6, pre: 'Mèo Hoang' }, { k: 'int', a: [3, 7], b: [18, 34], slots: `${W} ${AR} ${JE}`, w: 6, pre: 'Học Giả' },
  { k: 'physPct', a: [6, 12], b: [22, 40], slots: `${W} ${JE}`, w: 4, pre: 'Đồ Tể' }, { k: 'firePct', a: [6, 12], b: [22, 40], slots: `${W} ${JE}`, w: 4, pre: 'Cháy' }, { k: 'coldPct', a: [6, 12], b: [22, 40], slots: `${W} ${JE}`, w: 4, pre: 'Giá' }, { k: 'lightPct', a: [6, 12], b: [22, 40], slots: `${W} ${JE}`, w: 4, pre: 'Sấm' }, { k: 'poisonPct', a: [6, 12], b: [22, 40], slots: `${W} ${JE}`, w: 4, pre: 'Dịch' }, { k: 'shadowPct', a: [6, 12], b: [22, 40], slots: `${W} ${JE}`, w: 4, pre: 'Tối' },
  { k: 'dmgPct', a: [5, 9], b: [16, 28], slots: `${W} chest amulet`, w: 6, pre: 'Dữ' }, { k: 'areaPct', a: [6, 12], b: [20, 36], slots: `${W} chest amulet`, w: 4, pre: 'Rộng' }, { k: 'projPct', a: [6, 12], b: [20, 36], slots: `${W} gloves amulet`, w: 4, pre: 'Xạ' }, { k: 'dotPct', a: [6, 12], b: [20, 36], slots: `${W} helm amulet`, w: 4, pre: 'Mục' }, { k: 'minionPct', a: [8, 14], b: [24, 44], slots: `${W} helm amulet`, w: 4, pre: 'Chủ' }, { k: 'trapPct', a: [8, 14], b: [24, 44], slots: `${W} belt`, w: 3, pre: 'Phục' },
  { k: 'movePct', a: [5, 9], b: [14, 24], slots: 'boots', w: 16, pre: 'Gió' }, { k: 'dodge', a: [2, 4], b: [5, 9], slots: 'boots chest gloves', w: 6, pre: 'Lươn' }, { k: 'leechPct', a: [.4, .8], b: [1, 2], slots: `${W} gloves ring`, w: 4, pre: 'Đỉa' }, { k: 'lifeRegen', a: [.3, .6], b: [.8, 1.6], slots: 'chest belt amulet', w: 5, pre: 'Lành' }, { k: 'manaRegen', a: [.5, 1], b: [2, 4], slots: 'helm amulet ring', w: 6, pre: 'Suối' },
  { k: 'cdr', a: [2, 4], b: [6, 12], slots: 'helm amulet belt', w: 5, pre: 'Vội' }, { k: 'aoe', a: [4, 7], b: [10, 18], slots: 'chest amulet helm', w: 4, pre: 'Lan' }, { k: 'magicFind', a: [5, 10], b: [18, 36], slots: 'ring amulet boots', w: 5, pre: 'Tham' }, { k: 'goldPct', a: [8, 15], b: [25, 50], slots: 'ring belt gloves', w: 5, pre: 'Buôn' }, { k: 'onKill', a: [1, 3], b: [8, 18], slots: `${W} ring`, w: 5, pre: 'Kền Kền' }, { k: 'statusPct', a: [5, 9], b: [14, 26], slots: `${W} ring`, w: 5, pre: 'Độc Địa' },
];

export interface Unique { id: string; name: string; slot: Slot; ico: number; cls?: number; mods: StatMods; txt: string; proc?: Proc; flag?: string; lore: string }
export const UNIQUES: Unique[] = [
  { id: 'u0', name: 'Điếu Văn Cuối', slot: 'weapon', ico: 6, cls: 0, mods: { wpn: 60, physPct: 40, leechPct: 1.5 }, txt: '25% khi hạ gục: xác nổ thành gai máu', proc: { on: 'kill', p: 25, icd: .5, dmg: 1.6, elem: 'phys', part: { k: 'nova', at: 'hit', r: 3.4, v: 'blood', st: 100 }, txt: '' }, lore: 'Đọc xong thì chẳng còn ai để nghe.' },
  { id: 'u1', name: 'Cành Nhật Khô', slot: 'weapon', ico: 7, cls: 1, mods: { wpn: 55, firePct: 45, projN: 1 }, txt: '+1 đạn. 15% khi trúng: thiên thạch nhỏ', proc: { on: 'hit', p: 15, icd: .8, dmg: 1.2, elem: 'fire', part: { k: 'rain', at: 'hit', n: 1, r: 0, hr: 2.4, dur: .5, v: 'meteor' }, txt: '' }, lore: 'Bẻ từ cái cây cuối cùng còn nhớ mùa hè.' },
  { id: 'u2', name: 'Tháng Mười Hai', slot: 'weapon', ico: 8, cls: 2, mods: { wpn: 58, coldPct: 40, critMult: 40 }, txt: '20% khi chí mạng: vòng tinh thể', proc: { on: 'crit', p: 20, icd: .7, dmg: 1.3, elem: 'cold', part: { k: 'nova', at: 'hit', r: 3, v: 'crystal' }, txt: '' }, lore: 'Lưỡi kiếm chỉ có một mùa.' },
  { id: 'u3', name: 'Cặp Song Sinh Sấm', slot: 'weapon', ico: 9, cls: 3, mods: { wpn: 50, lightPct: 40, castPct: 15 }, txt: '18% khi trúng: sét lan 4 mục tiêu', proc: { on: 'hit', p: 18, icd: .5, dmg: .8, elem: 'light', part: { k: 'chain', at: 'hit', n: 4, range: 7, v: 'arc' }, txt: '' }, lore: 'Một thanh là chớp, thanh kia là tiếng.' },
  { id: 'u4', name: 'Khách Cuối Phố', slot: 'weapon', ico: 10, cls: 4, mods: { wpn: 60, projPct: 40, pierce: 2 }, txt: 'Xuyên +2. 12% khi trúng: gọi quạ', proc: { on: 'hit', p: 12, icd: .8, dmg: .9, elem: 'shadow', part: { k: 'proj', n: 2, spread: 90, sp: 11, r: .5, home: 6, life: 3, v: 'crow' }, txt: '' }, lore: 'Gõ cửa một lần. Không cần lần hai.' },
  { id: 'u5', name: 'Hơi Thở Thành Cũ', slot: 'weapon', ico: 11, cls: 5, mods: { wpn: 52, poisonPct: 45, minionN: 1, minionPct: 30 }, txt: '+1 triệu hồi. 20% khi hạ gục: mây độc', proc: { on: 'kill', p: 20, icd: 1, dmg: .4, elem: 'poison', part: { k: 'zone', at: 'hit', r: 2.8, dur: 4, tick: .4, st: 80, v: 'gas' }, txt: '' }, lore: 'Cả thành phố nằm gọn trong một cái lư.' },
  { id: 'u6', name: 'Mắt Kẻ Gác', slot: 'helm', ico: 12, mods: { armorPct: 40, critChance: 8, life: 60, dodge: 8 }, txt: 'Luôn thấy trước đòn: +8% né', flag: '', lore: 'Mí mắt đã được cắt bỏ cho tiện.' },
  { id: 'u7', name: 'Vương Miện Tan', slot: 'helm', ico: 14, mods: { coldPct: 25, resAll: 15, mana: 40 }, txt: '10% khi bị đánh: đóng băng kẻ xung quanh', proc: { on: 'hurt', p: 20, icd: 3, dmg: .5, elem: 'cold', part: { k: 'nova', r: 4.5, st: 100, v: 'cold' }, txt: '' }, lore: 'Vua đội nó một ngày, tuyết đội vua mãi mãi.' },
  { id: 'u8', name: 'Áo Người Không Về', slot: 'chest', ico: 22, mods: { life: 110, dr: 8, lifeRegen: 1.5 }, txt: 'Một lần mỗi 60 giây, đòn chí tử để lại 1 máu và hồi 30%', flag: 'cheatDeath', lore: 'Vẫn còn hơi ấm trong túi.' },
  { id: 'u9', name: 'Da Lò', slot: 'chest', ico: 19, mods: { firePct: 30, armorPct: 40, life: 50 }, txt: 'Kẻ đứng gần bạn bốc cháy', proc: { on: 'hurt', p: 40, icd: 1, dmg: .8, elem: 'fire', part: { k: 'nova', r: 3.4, v: 'fire', st: 100 }, txt: '' }, lore: 'Mặc vào là phải đi tiếp.' },
  { id: 'u10', name: 'Tay Thợ Kim Hoàn', slot: 'gloves', ico: 26, mods: { castPct: 16, critChance: 6, magicFind: 40, goldPct: 100 }, txt: 'Vàng nhặt được tăng gấp đôi', flag: '', lore: 'Mười ngón, chín cái nhẫn, không ngón nào của ông ta.' },
  { id: 'u11', name: 'Dấu Chân Cháy', slot: 'boots', ico: 27, mods: { movePct: 24, resAll: 8, life: 40 }, txt: 'Khi lướt: để lại vệt lửa', proc: { on: 'dash', p: 100, icd: .8, dmg: .35, elem: 'fire', part: { k: 'zone', r: 2.2, dur: 3, tick: .4, v: 'lava' }, txt: '' }, lore: 'Đi đâu cũng tìm lại được đường về.' },
  { id: 'u12', name: 'Xích Tù Chung Thân', slot: 'belt', ico: 31, mods: { life: 90, armorPct: 25, stunPct: 30 }, txt: 'Kỹ năng vung lặp lại 12%', flag: 'echo12', lore: 'Hết án rồi, nhưng nó quen người.' },
  { id: 'u13', name: 'Giọt Nắng Còn Lại', slot: 'amulet', ico: 33, mods: { dmgPct: 30, aoe: 15, manaRegen: 3, more: 10 }, txt: 'Sát thương tổng +10%', flag: '', lore: 'Ấm. Lần đầu sau ba trăm năm.' },
  { id: 'u14', name: 'Nhẫn Hai Đời', slot: 'ring1', ico: 35, mods: { flat: 14, leechPct: 1.5, critMult: 30 }, txt: 'Hạ gục có 8% triệu hồi xác phục vụ', proc: { on: 'kill', p: 8, icd: 3, dmg: 1, elem: 'shadow', part: { k: 'summon', kind: 'skeleton', n: 1, dur: 15, max: 4 }, txt: '' }, lore: 'Khắc hai tên. Tên thứ hai là của bạn.' },
  { id: 'u15', name: 'Tâm Nhẫn Rỗng', slot: 'ring1', ico: 34, mods: { cdr: 12, mana: 50, castPct: 8 }, txt: 'Kỹ năng tốn ít hơn 20% mana', flag: 'cheap', lore: 'Chỗ khuyết ở giữa mới là viên đá.' },
];
export const UNIQUE_BY_ID = Object.fromEntries(UNIQUES.map((u) => [u.id, u]));
