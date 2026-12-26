// 180 kỹ năng, mô tả bằng dữ liệu. Mỗi kỹ năng là một chuỗi "part"; sim/cast.ts thực thi từng loại part.
export type Elem = 'phys' | 'fire' | 'cold' | 'light' | 'poison' | 'shadow';
export type AnimKey = 'slash' | 'slam' | 'thrust' | 'cast' | 'shoot' | 'spin' | 'throw' | 'raise' | 'none';

export type StatMods = Partial<Record<string, number>>;

export interface Part {
  k:
    | 'arc' | 'line' | 'proj' | 'nova' | 'zone' | 'rain' | 'dash' | 'leap' | 'blink' | 'chain' | 'beam'
    | 'summon' | 'turret' | 'trap' | 'aura' | 'buff' | 'curse' | 'shield' | 'wall' | 'orbit' | 'det'
    | 'pull' | 'spin' | 'clone' | 'heal';
  /** hệ số sát thương so với dmg của kỹ năng */ m?: number;
  /** trễ (giây) */ t?: number;
  /** nơi phát */ at?: 'self' | 'cur' | 'hit';
  n?: number; r?: number; ang?: number; len?: number; w?: number; sp?: number; spread?: number; every?: number;
  dur?: number; tick?: number; range?: number; hr?: number; d?: number; life?: number; rate?: number;
  pierce?: number; bounce?: number; home?: number; back?: boolean; split?: number; boom?: number; lob?: boolean;
  wave?: number; ring?: boolean; kb?: number; pull?: number; slow?: number; follow?: boolean; stun?: number;
  sweep?: number; block?: boolean; arm?: number; max?: number; cost?: number; hp?: number; grow?: number;
  /** nhân đôi sát thương theo điều kiện */ per?: 'low' | 'far' | 'chill' | 'burn' | 'bleed' | 'shock' | 'poison' | 'many' | 'near' | 'missing';
  what?: 'corpse' | 'freeze' | 'poison' | 'burn' | 'bleed' | 'shock';
  kind?: string; mods?: StatMods; st?: number; v?: string; e?: Elem; leech?: number;
  sub?: Part[];
}

export interface Skill {
  id: string; cls: number; idx: number; school: number; tier: number; name: string; ico: string; gist: string;
  elem: Elem; dmg: number; mana: number; cd: number; cast: number; anim: AnimKey; parts: Part[];
}

type Row = [string, string, Elem, number, number, number, number, AnimKey, string, Part[]];
// [tên, mô tả icon (prompt), hệ, sát thương, mana, hồi chiêu, thời gian ra đòn, động tác, lời dẫn, parts]
// Thứ tự: bậc I..X, mỗi bậc 3 kỹ năng theo 3 hệ phái.

const THIET_TANG: Row[] = [
  ['Nhát Tang', 'greatsword horizontal cleave with dark red arc', 'phys', 1.25, 0, 0, .52, 'slash', 'Mỗi nhát là một lời điếu.', [{ k: 'arc', r: 3.4, ang: 130, kb: 3 }]],
  ['Dậm Nứt', 'boot stomping cracked stone, orange fissure', 'phys', 1.5, 6, 2.5, .6, 'slam', 'Mặt đất nhớ mọi bước chân.', [{ k: 'nova', r: 3.8, v: 'crack', stun: .5, kb: 2 }]],
  ['Vai Sắt', 'iron pauldron charging forward with sparks', 'phys', 1.1, 5, 3, .3, 'thrust', 'Cửa nào cũng mở, nếu húc đủ mạnh.', [{ k: 'dash', d: 6, w: 1.6, kb: 7, stun: .4 }]],
  ['Rạch Mạch', 'crossed bleeding slashes in flesh', 'phys', .8, 6, 0, .5, 'slash', 'Hai đường chéo, một dòng chảy.', [{ k: 'arc', r: 3.2, ang: 90, st: 100 }, { k: 'arc', r: 3.2, ang: 90, st: 100, t: .16 }]],
  ['Sóng Đá', 'row of jagged rock spikes erupting forward', 'phys', 1.4, 9, 1.5, .62, 'slam', 'Đá mọc lên thành hàng rào chạy.', [{ k: 'line', len: 10, w: 2, v: 'spike', stun: .3 }]],
  ['Thề Khiên', 'glowing ancestral tower shield sigil', 'phys', 0, 12, 10, .3, 'raise', 'Lời thề đỡ đòn thay người.', [{ k: 'shield', hp: .35, dur: 6, sub: [{ k: 'nova', r: 4, m: 1.4, kb: 6 }] }]],
  ['Uống Đỏ', 'blade drinking stream of blood', 'phys', 1.6, 8, 2, .55, 'slash', 'Kẻ địch trả lại những gì đã lấy.', [{ k: 'arc', r: 3.4, ang: 160, leech: .12, per: 'bleed' }]],
  ['Nhảy Sập', 'armored figure crashing down from the sky, shock ring', 'phys', 2.1, 14, 5, .35, 'slam', 'Từ trên cao, ai cũng là bụi.', [{ k: 'leap', d: 11, r: 4.2, v: 'crack', stun: .6 }]],
  ['Xích Lôi Về', 'iron hook on a chain', 'phys', .9, 8, 4, .45, 'throw', 'Chạy cũng vô ích, xích dài hơn chân.', [{ k: 'pull', r: 9, w: 3.2, pull: 1, stun: .5, v: 'hook' }]],
  ['Mưa Huyết', 'blood drops raining into a red pool', 'phys', .45, 16, 8, .5, 'raise', 'Trời không khóc, trời chảy máu.', [{ k: 'zone', at: 'cur', r: 4, dur: 5, tick: .4, v: 'blood', leech: .05, st: 45 }]],
  ['Cột Tổ', 'carved stone obelisk rising from ground', 'phys', 1.2, 14, 7, .5, 'slam', 'Dựng bia cho kẻ còn đứng.', [{ k: 'turret', at: 'cur', kind: 'pillar', dur: 8, rate: 1.2, sub: [{ k: 'nova', r: 4, v: 'crack', stun: .2 }] }]],
  ['Gương Thép', 'polished steel mirror shield reflecting arrow', 'phys', 0, 14, 14, .3, 'raise', 'Trả nguyên vẹn, kèm lãi.', [{ k: 'buff', dur: 5, mods: { thorns: 3, armorPct: 60 }, v: 'steel' }]],
  ['Lốc Thép', 'spinning greatsword whirlwind of steel', 'phys', .62, 14, 1, .2, 'spin', 'Đứng giữa tâm bão là chỗ an toàn nhất.', [{ k: 'spin', r: 3.4, dur: 2.2, tick: .22, v: 'blade' }]],
  ['Địa Mạch', 'web of glowing cracks in a stone floor', 'phys', 1.1, 18, 6, .6, 'slam', 'Vết nứt đi tìm người.', [{ k: 'line', len: 9, w: 1.7, v: 'spike', ang: 0 }, { k: 'line', len: 9, w: 1.7, v: 'spike', ang: 40, t: .1 }, { k: 'line', len: 9, w: 1.7, v: 'spike', ang: -40, t: .1 }]],
  ['Cờ Tang', 'black funeral war banner planted', 'phys', 0, 20, 18, .5, 'raise', 'Dưới lá cờ này không ai lùi.', [{ k: 'zone', at: 'self', r: 6, dur: 10, tick: .5, m: 0, v: 'banner', mods: { dmgPct: 35, lifeRegen: 3 } }]],
  ['Trảm Nghẽn', 'executioner downward strike splitting skull', 'phys', 2.8, 14, 3, .75, 'slam', 'Càng gần chết, càng dễ chết.', [{ k: 'arc', r: 3.6, ang: 60, per: 'low', stun: .3 }]],
  ['Chấn Vọng', 'three concentric shockwaves on ground', 'phys', 1.15, 20, 7, .6, 'slam', 'Tiếng dậm dội lại ba lần.', [{ k: 'nova', r: 3, v: 'crack' }, { k: 'nova', r: 5, t: .35, v: 'crack' }, { k: 'nova', r: 7.4, t: .7, v: 'crack', kb: 5 }]],
  ['Tường Bia', 'wall of gravestones', 'phys', .8, 18, 10, .5, 'slam', 'Mười tấm bia, chưa khắc tên.', [{ k: 'wall', at: 'cur', len: 8, dur: 6, v: 'stone', block: true, m: .8 }]],
  ['Huyết Ấn', 'blood sigil branded on a heart', 'phys', 0, 25, 1, .3, 'raise', 'Đổi máu lấy sức. Giá công bằng.', [{ k: 'aura', kind: 'blood', cost: 20, mods: { dmgPct: 28, leechPct: 2 }, v: 'blood' }]],
  ['Búa Trời', 'colossal stone hammer falling from storm clouds', 'phys', 3.6, 28, 9, .7, 'slam', 'Trời cũng có lúc lỡ tay.', [{ k: 'rain', at: 'cur', n: 1, r: 0, hr: 5, dur: .7, v: 'hammer', stun: 1 }]],
  ['Lũy Di Động', 'ring of floating iron shields', 'phys', .7, 24, 12, .4, 'raise', 'Bức tường biết đi.', [{ k: 'orbit', n: 4, r: 2.6, dur: 9, v: 'shield', kb: 5 }]],
  ['Nổ Huyết', 'corpse bursting into blood spikes', 'phys', 2.2, 20, 2, .45, 'raise', 'Người chết vẫn còn một nhát.', [{ k: 'det', what: 'corpse', at: 'cur', range: 7, r: 3.6, v: 'blood', n: 5 }]],
  ['Vực Mở', 'chasm opening in the earth swallowing rocks', 'phys', .55, 30, 12, .7, 'slam', 'Đất há miệng.', [{ k: 'zone', at: 'cur', r: 5, dur: 5, tick: .35, pull: 5, slow: 40, v: 'chasm', sub: [{ k: 'nova', r: 5.5, m: 4, v: 'crack', stun: .8 }] }]],
  ['Bất Hoại', 'iron clad heart in chains', 'phys', 0, 30, 25, .3, 'raise', 'Hôm nay chưa phải ngày.', [{ k: 'buff', dur: 6, mods: { dr: 50, ccImmune: 1, lifeRegen: 6 }, v: 'gold' }, { k: 'heal', hp: .25 }]],
  ['Đoạt Huyết Vũ', 'bloody blade dancing between five enemies', 'phys', 1.3, 26, 6, .2, 'slash', 'Năm bước, năm vết.', [{ k: 'dash', d: 5, w: 1.8, home: 1, st: 100 }, { k: 'dash', d: 5, w: 1.8, t: .22, home: 1, st: 100 }, { k: 'dash', d: 5, w: 1.8, t: .44, home: 1, st: 100 }, { k: 'nova', r: 4, t: .7, m: 1.6, per: 'bleed', v: 'blood' }]],
  ['Sơn Băng', 'avalanche of boulders rolling', 'phys', 1.6, 34, 10, .7, 'slam', 'Núi đổ theo hướng ngón tay.', [{ k: 'proj', n: 5, spread: 50, sp: 11, r: 1, pierce: 99, life: 1.6, v: 'boulder', kb: 6 }]],
  ['Mộ Khiên', 'tomb made of shields closing on enemy', 'phys', 1.8, 30, 12, .5, 'raise', 'Vây lại, rồi sập xuống.', [{ k: 'pull', at: 'cur', r: 6, pull: 1, v: 'ring' }, { k: 'nova', at: 'cur', r: 5, t: .5, v: 'shield', stun: 1.2 }]],
  ['Nguyệt Thực Đỏ', 'red eclipse with a giant blade', 'phys', 5, 45, 22, .8, 'slam', 'Trăng đỏ xuống mười thước.', [{ k: 'zone', at: 'cur', r: 6.5, dur: 1.2, tick: .3, m: .15, pull: 6, v: 'ritual', sub: [{ k: 'rain', at: 'self', n: 1, r: 0, hr: 6.5, dur: .35, v: 'sword', leech: .08 }] }]],
  ['Đất Mẹ Giận', 'mountain fist bursting out of the earth', 'phys', 1.9, 50, 24, .9, 'slam', 'Không phải động đất. Là cơn giận.', [{ k: 'rain', at: 'self', n: 16, r: 11, hr: 2.6, dur: 2.6, v: 'spike', stun: .4 }]],
  ['Quân Đoàn Tang', 'spectral knights with greatswords marching', 'phys', 1.4, 55, 30, .7, 'raise', 'Những người đã ngã đứng dậy lần nữa.', [{ k: 'summon', kind: 'knight', n: 4, dur: 16, max: 4 }, { k: 'buff', dur: 16, mods: { armorPct: 40, dmgPct: 15 }, v: 'gold' }]],
];

const HOA_TE: Row[] = [
  ['Than Bay', 'glowing ember bolt with smoke trail', 'fire', 1.15, 0, 0, .46, 'throw', 'Một mẩu than còn đỏ.', [{ k: 'proj', n: 1, sp: 19, r: .45, boom: 1.6, v: 'ember' }]],
  ['Vũng Cháy', 'pool of burning lava on ground', 'fire', .4, 8, 1.5, .5, 'cast', 'Đặt chân vào thì biết.', [{ k: 'zone', at: 'cur', r: 2.6, dur: 4, tick: .4, v: 'lava' }]],
  ['Vòng Tro', 'ring of ash and sparks around a figure', 'fire', 1.2, 8, 2.5, .45, 'raise', 'Tro nóng hơn lửa.', [{ k: 'nova', r: 4, v: 'fire', kb: 3 }]],
  ['Chùm Tàn', 'fan of five small fireballs', 'fire', .7, 8, 0, .5, 'throw', 'Rải như gieo hạt.', [{ k: 'proj', n: 5, spread: 55, sp: 16, r: .35, v: 'ember', life: .8 }]],
  ['Vết Dung Nham', 'line of lava crack running forward', 'fire', 1.2, 10, 2, .55, 'cast', 'Đường nứt đỏ tìm đến gót chân.', [{ k: 'line', len: 11, w: 1.8, v: 'lava' }, { k: 'zone', at: 'cur', r: 1.8, dur: 3, tick: .4, m: .3, v: 'lava', t: .25 }]],
  ['Bước Khói', 'figure dissolving into smoke and embers', 'fire', 1.1, 10, 4, .15, 'none', 'Chỗ vừa đứng chỉ còn khói nóng.', [{ k: 'nova', r: 3, v: 'fire' }, { k: 'blink', d: 8 }, { k: 'nova', r: 3, v: 'fire', t: .08 }]],
  ['Hỏa Cầu Nặng', 'huge slow roaring fireball', 'fire', 2.2, 14, 3, .65, 'throw', 'Chậm, nhưng không cần nhanh.', [{ k: 'proj', n: 1, sp: 9, r: .9, boom: 4, v: 'bigfire', sub: [{ k: 'zone', r: 2.6, dur: 2.5, tick: .4, m: .15, v: 'lava' }] }]],
  ['Suối Lửa', 'fountain of lava droplets', 'fire', .8, 15, 6, .5, 'cast', 'Đất ho ra lửa.', [{ k: 'turret', at: 'cur', kind: 'geyser', dur: 6, rate: .5, sub: [{ k: 'proj', n: 3, spread: 360, sp: 7, r: .5, lob: true, d: 4, boom: 1.6, v: 'ember' }] }]],
  ['Hồn Đuốc', 'three wisp flames circling', 'fire', .8, 16, 8, .4, 'raise', 'Ba ngọn đuốc không ai cầm.', [{ k: 'orbit', n: 3, r: 2.3, dur: 9, v: 'flame' }]],
  ['Tia Nung', 'white-hot beam of fire', 'fire', .5, 16, 3, .3, 'cast', 'Nhìn thẳng vào mặt trời một lần.', [{ k: 'beam', len: 12, w: 1, dur: 1.6, tick: .16, v: 'fire' }]],
  ['Thiên Thạch', 'meteor with long flame tail', 'fire', 3.2, 22, 6, .6, 'raise', 'Trời rơi từng mảnh.', [{ k: 'rain', at: 'cur', n: 1, r: 0, hr: 4.2, dur: .8, v: 'meteor', stun: .4 }]],
  ['Áo Tàn', 'cloak made of embers', 'fire', .3, 20, 1, .3, 'raise', 'Mặc lửa thay áo.', [{ k: 'aura', kind: 'burn', cost: 20, r: 3.6, tick: .5, m: 1, v: 'burn' }]],
  ['Bầy Đom Đóm', 'swarm of homing fire sparks', 'fire', .45, 16, 2, .5, 'cast', 'Chúng tự biết đường.', [{ k: 'proj', n: 9, spread: 160, sp: 11, r: .3, home: 6, life: 2.4, v: 'spark' }]],
  ['Tường Lửa', 'tall wall of flames', 'fire', .55, 20, 7, .5, 'cast', 'Ranh giới không cần gác.', [{ k: 'wall', at: 'cur', len: 9, dur: 6, tick: .35, v: 'fire' }]],
  ['Kích Hỏa', 'burning skull detonating', 'fire', 2, 16, 3, .4, 'raise', 'Kẻ đang cháy là một thùng thuốc.', [{ k: 'det', what: 'burn', at: 'self', range: 12, r: 3, v: 'fire', n: 12 }]],
  ['Mưa Tàn', 'many small meteors falling', 'fire', .9, 26, 8, .6, 'raise', 'Mùa khô đến rất nhanh.', [{ k: 'rain', at: 'cur', n: 14, r: 6, hr: 1.9, dur: 2.6, v: 'meteor' }]],
  ['Lốc Lửa', 'fire tornado', 'fire', .5, 26, 8, .5, 'cast', 'Gió và lửa bắt tay nhau.', [{ k: 'proj', n: 1, sp: 4.5, r: 2, pierce: 999, life: 5, tick: .25, home: 1.2, pull: 3, v: 'tornado' }]],
  ['Thiêu Thân', 'burning heart sacrificing life', 'fire', 0, 0, 14, .3, 'raise', 'Tự đốt mình để sáng hơn.', [{ k: 'buff', dur: 7, mods: { dmgPct: 60, castPct: 25, lifeRegen: -4 }, v: 'burn' }]],
  ['Phượng Tro', 'phoenix made of ash and fire flying', 'fire', 1.7, 28, 7, .55, 'throw', 'Bay đi, rồi bay về.', [{ k: 'proj', n: 1, sp: 15, r: 1.5, pierce: 99, back: true, life: 1.1, v: 'phoenix', sub: [{ k: 'zone', r: 1.6, dur: 2, tick: .4, m: .15, v: 'lava' }] }]],
  ['Miệng Núi', 'volcano crater erupting', 'fire', 1, 32, 12, .7, 'cast', 'Có những ngọn núi chỉ ngủ thôi.', [{ k: 'zone', at: 'cur', r: 3, dur: 5, tick: .5, m: .5, v: 'lava', slow: 30 }, { k: 'rain', at: 'cur', n: 16, r: 7, hr: 1.7, dur: 4.6, v: 'meteor', t: .3 }]],
  ['Tượng Lửa', 'fire idol statue with burning eyes', 'fire', .9, 26, 10, .5, 'raise', 'Thắp nhang cho nó, nó thắp lại cho.', [{ k: 'turret', at: 'cur', kind: 'idol', dur: 10, rate: .7, sub: [{ k: 'proj', n: 2, spread: 14, sp: 17, r: .4, boom: 1.5, v: 'ember', home: 2 }] }]],
  ['Song Tinh', 'two fireballs spiraling around each other', 'fire', 1.7, 24, 2.5, .55, 'throw', 'Quấn nhau cho đến khi nổ.', [{ k: 'proj', n: 2, sp: 14, r: .7, wave: 2.4, boom: 3, v: 'bigfire', spread: 0 }]],
  ['Biển Than', 'sea of burning coals with glowing cracks', 'fire', .42, 36, 14, .7, 'slam', 'Đi đâu, lửa theo đó.', [{ k: 'zone', at: 'self', r: 6.5, dur: 7, tick: .4, follow: true, v: 'lava', slow: 20 }]],
  ['Nghi Thức Đỏ', 'red ritual circle with flames at points', 'fire', 1.1, 34, 12, .7, 'raise', 'Bảy ngọn nến, một cái tên.', [{ k: 'zone', at: 'cur', r: 5.5, dur: 3, tick: .5, m: .4, v: 'ritual', sub: [{ k: 'nova', r: 6, m: 3.6, v: 'fire' }] }]],
  ['Thương Nhật', 'spear made of sunlight', 'fire', 3.4, 32, 6, .7, 'throw', 'Mảnh cuối cùng của mặt trời.', [{ k: 'proj', n: 1, sp: 34, r: .8, pierce: 99, life: .7, v: 'sunspear', per: 'far', sub: [{ k: 'nova', r: 2, m: .4, v: 'fire' }] }]],
  ['Sông Dung Nham', 'river of lava flowing with waves', 'fire', .8, 38, 12, .7, 'cast', 'Không ai lội sông này hai lần.', [{ k: 'proj', n: 7, spread: 26, sp: 7, r: 1.2, pierce: 99, life: 2, tick: .4, v: 'lavawave' }]],
  ['Đàn Hồn Cháy', 'burning ghosts flying outward', 'fire', 1, 36, 14, .6, 'raise', 'Họ chỉ muốn được ấm.', [{ k: 'summon', kind: 'wisp', n: 6, dur: 12, max: 6 }]],
  ['Mặt Trời Con', 'miniature sun floating', 'fire', .7, 48, 20, .8, 'raise', 'Nâng lên thật cao, rồi buông.', [{ k: 'proj', n: 1, sp: 2.6, r: 3.2, pierce: 999, life: 4.5, tick: .3, v: 'sun', sub: [{ k: 'nova', r: 6.5, m: 6, v: 'fire' }] }]],
  ['Tận Thế Nhỏ', 'huge explosion mushroom of fire over ruins', 'fire', 2.4, 55, 26, .9, 'raise', 'Nhỏ thôi, vì thế giới đã tận rồi.', [{ k: 'rain', at: 'cur', n: 7, r: 5, hr: 3.6, dur: 2, v: 'meteor', stun: .3 }, { k: 'rain', at: 'cur', n: 1, r: 0, hr: 7, dur: 2.7, m: 2, v: 'meteor', stun: 1 }]],
  ['Tái Sinh', 'figure reborn from ashes with fire wings', 'fire', 3, 50, 40, .5, 'raise', 'Tắt rồi lại nhóm.', [{ k: 'heal', hp: .5 }, { k: 'nova', r: 7, v: 'fire', kb: 8 }, { k: 'buff', dur: 8, mods: { dmgPct: 35, dr: 25, movePct: 20 }, v: 'burn' }]],
];

const SUONG_KIEM: Row[] = [
  ['Thích Băng', 'icy longsword thrust', 'cold', 1.2, 0, 0, .44, 'thrust', 'Mũi kiếm chạm trước hơi lạnh.', [{ k: 'line', len: 4.6, w: 1.5, v: 'thrust' }]],
  ['Bước Tuyết', 'dash leaving snow trail', 'cold', .9, 6, 2.2, .15, 'thrust', 'Dấu chân chỉ có một chiều.', [{ k: 'dash', d: 6.5, w: 1.7, v: 'cold' }]],
  ['Hơi Đông', 'cone of freezing breath', 'cold', .9, 7, 1, .5, 'cast', 'Thở ra một mùa.', [{ k: 'arc', r: 6, ang: 60, v: 'breath', st: 80 }]],
  ['Lao Pha Lê', 'crystal ice spear flying', 'cold', 1.4, 8, 0, .5, 'throw', 'Gãy trong người thì càng tốt.', [{ k: 'proj', n: 1, sp: 23, r: .5, pierce: 3, v: 'lance' }]],
  ['Song Vũ', 'two crescent ice slashes', 'cold', .75, 7, 0, .45, 'slash', 'Nhịp một, nhịp hai.', [{ k: 'arc', r: 3.6, ang: 150, v: 'ice' }, { k: 'arc', r: 3.6, ang: 150, t: .15, v: 'ice' }]],
  ['Vòng Sương', 'expanding ring of frost', 'cold', .9, 10, 4, .45, 'raise', 'Sương xuống theo vòng tròn.', [{ k: 'nova', r: 5.2, v: 'cold', st: 100 }]],
  ['Gai Đông', 'ring of crystal spikes', 'cold', 1.4, 14, 5, .55, 'slam', 'Mùa đông mọc răng.', [{ k: 'nova', r: 2.2, v: 'crystal' }, { k: 'nova', r: 4.6, v: 'crystal', t: .2 }]],
  ['Kiếm Khí', 'flying crescent wave of ice', 'cold', 1.3, 10, 1, .5, 'slash', 'Lưỡi kiếm đi xa hơn cánh tay.', [{ k: 'proj', n: 1, sp: 17, r: 1.5, pierce: 99, life: .7, v: 'crescent' }]],
  ['Mây Tuyết', 'dark snow cloud raining flakes', 'cold', .3, 16, 6, .5, 'raise', 'Mây nhỏ, lòng dạ lớn.', [{ k: 'zone', at: 'cur', r: 4, dur: 6, tick: .4, slow: 35, v: 'snow', st: 40 }]],
  ['Vỡ Vụn', 'frozen body shattering', 'cold', 2.6, 14, 3, .45, 'slam', 'Cái gì cứng thì dễ vỡ.', [{ k: 'det', what: 'freeze', at: 'self', range: 9, r: 3.2, v: 'crystal', n: 8 }, { k: 'nova', r: 2.6, m: .4, v: 'cold' }]],
  ['Hoa Kiếm', 'five sword stabs forming a flower', 'cold', .55, 14, 2, .3, 'thrust', 'Năm cánh, cánh nào cũng nhọn.', [{ k: 'line', len: 5, w: 1.1, ang: -30, v: 'thrust' }, { k: 'line', len: 5, w: 1.1, ang: -12, t: .08, v: 'thrust' }, { k: 'line', len: 5, w: 1.1, ang: 12, t: .16, v: 'thrust' }, { k: 'line', len: 5, w: 1.1, ang: 30, t: .24, v: 'thrust' }, { k: 'line', len: 6.5, w: 1.6, ang: 0, t: .36, m: 2.2, v: 'thrust' }]],
  ['Áo Sương', 'armor of frost', 'cold', 0, 18, 1, .3, 'raise', 'Lạnh đến mức đòn đánh cũng ngại.', [{ k: 'aura', kind: 'frost', cost: 20, r: 4, tick: .6, m: 0, mods: { armorPct: 30 }, slow: 25, v: 'frost' }]],
  ['Lồng Băng', 'cage of ice bars', 'cold', 1.1, 18, 8, .5, 'raise', 'Mời vào, không mời ra.', [{ k: 'zone', at: 'cur', r: 3.4, dur: 2.6, tick: .5, m: .3, v: 'cage', slow: 90, sub: [{ k: 'nova', r: 4, m: 2, v: 'crystal' }] }]],
  ['Ảnh Kiếm', 'three ghostly ice copies of a swordsman', 'cold', .6, 20, 12, .4, 'raise', 'Không ai nhớ đâu là bản gốc.', [{ k: 'clone', n: 2, dur: 7 }]],
  ['Mưa Đá', 'hailstones falling', 'cold', .8, 20, 6, .55, 'raise', 'Trời ném.', [{ k: 'rain', at: 'cur', n: 16, r: 5, hr: 1.5, dur: 2.2, v: 'hail' }]],
  ['Rừng Gương', 'forest of mirror ice crystals', 'cold', 1.1, 24, 8, .6, 'slam', 'Mỗi tấm gương giữ một người.', [{ k: 'line', len: 10, w: 2.4, v: 'crystal' }, { k: 'line', len: 8, w: 2, ang: 50, t: .18, v: 'crystal' }, { k: 'line', len: 8, w: 2, ang: -50, t: .18, v: 'crystal' }]],
  ['Vũ Khúc Trắng', 'white whirling sword dance', 'cold', .5, 22, 5, .2, 'spin', 'Nhảy cho đến khi nhạc đóng băng.', [{ k: 'spin', r: 3.6, dur: 2, tick: .2, v: 'ice' }, { k: 'proj', n: 12, spread: 360, sp: 15, r: .4, t: 2, v: 'shard', m: 1.2 }]],
  ['Sói Tuyết', 'spirit wolf of snow', 'cold', 1, 22, 14, .6, 'raise', 'Tiếng hú đến trước.', [{ k: 'summon', kind: 'wolf', n: 2, dur: 20, max: 2 }]],
  ['Băng Bộc', 'waterfall of icicles', 'cold', .7, 24, 5, .6, 'cast', 'Mười hai nhũ băng, cùng một hướng.', [{ k: 'proj', n: 4, spread: 16, sp: 22, r: .45, pierce: 1, v: 'lance' }, { k: 'proj', n: 4, spread: 22, sp: 22, r: .45, pierce: 1, t: .15, v: 'lance' }, { k: 'proj', n: 4, spread: 28, sp: 22, r: .45, pierce: 1, t: .3, v: 'lance' }]],
  ['Trảm Nguyệt', 'crescent moon ice blade in sky', 'cold', 2.8, 24, 6, .65, 'slash', 'Trăng khuyết vì một nhát này.', [{ k: 'leap', d: 9, r: 3.6, v: 'crystal' }, { k: 'proj', n: 3, spread: 50, sp: 16, r: 1.4, pierce: 99, life: .6, t: .5, m: .5, v: 'crescent' }]],
  ['Bão Trắng', 'blizzard vortex', 'cold', .34, 30, 12, .6, 'raise', 'Cả bầu trời đi theo.', [{ k: 'zone', at: 'self', r: 7, dur: 7, tick: .4, follow: true, slow: 30, v: 'snow', st: 30 }]],
  ['Quan Tài Băng', 'ice coffin with figure within', 'cold', 0, 26, 18, .3, 'raise', 'Nghỉ một lát trong tủ kính.', [{ k: 'shield', hp: .6, dur: 4, sub: [{ k: 'nova', r: 6, m: 1, v: 'crystal', st: 100 }] }, { k: 'heal', hp: .2 }]],
  ['Mười Hai Nhịp', 'clock face made of swords', 'cold', .8, 30, 9, .2, 'slash', 'Đồng hồ điểm, địch gục.', [{ k: 'dash', d: 6, w: 2, home: 1, v: 'cold' }, { k: 'dash', d: 6, w: 2, home: 1, t: .18, v: 'cold' }, { k: 'dash', d: 6, w: 2, home: 1, t: .36, v: 'cold' }, { k: 'dash', d: 6, w: 2, home: 1, t: .54, v: 'cold' }, { k: 'nova', r: 4.4, t: .8, m: 2, per: 'chill', v: 'crystal' }]],
  ['Mắt Bão Tuyết', 'frozen eye of the storm', 'cold', .6, 32, 12, .6, 'raise', 'Nó nhìn, và mọi thứ đứng yên.', [{ k: 'turret', at: 'cur', kind: 'eye', dur: 7, rate: .35, sub: [{ k: 'proj', n: 3, spread: 360, sp: 13, r: .4, v: 'shard', pierce: 1 }] }]],
  ['Tuyết Lở', 'avalanche wave', 'cold', 2, 34, 10, .7, 'slam', 'Tiếng động nhỏ, hậu quả lớn.', [{ k: 'proj', n: 9, spread: 40, sp: 13, r: 1.2, pierce: 99, life: 1.1, v: 'snowwave', kb: 6 }]],
  ['Kiếm Trận', 'ring of floating ice swords', 'cold', .8, 34, 14, .5, 'raise', 'Tám thanh kiếm, không ai cầm.', [{ k: 'orbit', n: 8, r: 3.2, dur: 10, v: 'sword' }]],
  ['Lời Nguyền Trắng', 'pale frozen skull rune', 'cold', .5, 26, 10, .5, 'raise', 'Lạnh từ trong ra.', [{ k: 'curse', at: 'cur', r: 6, dur: 8, mods: { takeCold: 40, slow: 30 }, v: 'cold' }]],
  ['Vương Miện Gai', 'crown of giant ice thorns', 'cold', 1.7, 46, 20, .8, 'raise', 'Đội lên, và cúi đầu.', [{ k: 'nova', r: 3.4, v: 'crown' }, { k: 'nova', r: 6, t: .3, v: 'crown' }, { k: 'nova', r: 9, t: .65, v: 'crown', st: 100 }]],
  ['Nhất Kiếm Đông', 'single colossal frozen sword strike', 'cold', 6.5, 48, 20, 1, 'slam', 'Rút kiếm, rồi mới nghe tiếng.', [{ k: 'line', len: 15, w: 3.2, t: .1, v: 'crystal', per: 'chill', stun: .8 }]],
  ['Đêm Vĩnh Đông', 'endless winter night sky aurora', 'cold', .7, 58, 28, .9, 'raise', 'Từ nay không còn mùa khác.', [{ k: 'zone', at: 'self', r: 10, dur: 6, tick: .5, slow: 50, v: 'snow', st: 60 }, { k: 'rain', at: 'self', n: 26, r: 10, hr: 2, dur: 5.6, m: 1.6, v: 'icefall' }]],
];

const LOI_KHACH: Row[] = [
  ['Roi Sét', 'whip of lightning', 'light', 1.2, 0, 0, .42, 'slash', 'Chạm một người, đau ba người.', [{ k: 'chain', n: 3, range: 8, v: 'arc' }]],
  ['Lướt Gió', 'wind dash with blue streaks', 'light', .85, 5, 1.8, .12, 'thrust', 'Gió không xin phép.', [{ k: 'dash', d: 7.5, w: 1.5, v: 'light' }]],
  ['Cầu Tĩnh Điện', 'crackling ball lightning', 'light', .4, 9, 1, .5, 'cast', 'Nó đi chậm vì nó không vội.', [{ k: 'proj', n: 1, sp: 4.5, r: 1.6, pierce: 999, life: 3.6, tick: .3, v: 'ball' }]],
  ['Sét Đánh', 'lightning bolt striking ground', 'light', 1.7, 9, 1, .5, 'raise', 'Trời chỉ tay.', [{ k: 'rain', at: 'cur', n: 1, r: 0, hr: 2.4, dur: .15, v: 'bolt' }]],
  ['Song Đao Gió', 'twin curved blades with wind', 'light', .6, 6, 0, .36, 'slash', 'Bốn nhát trong một hơi thở.', [{ k: 'arc', r: 3, ang: 110, v: 'wind' }, { k: 'arc', r: 3, ang: 110, t: .1, v: 'wind' }, { k: 'arc', r: 3.4, ang: 140, t: .2, v: 'wind' }]],
  ['Từ Kéo', 'magnet pulling iron debris', 'light', .8, 10, 4, .4, 'raise', 'Giáp càng nặng, đến càng nhanh.', [{ k: 'pull', at: 'cur', r: 6.5, pull: 1, v: 'magnet' }, { k: 'nova', at: 'cur', r: 2.8, t: .3, v: 'light' }]],
  ['Mạch Rẽ', 'forking lightning', 'light', .9, 11, 0, .48, 'cast', 'Một nhánh thành hai, hai thành bốn.', [{ k: 'proj', n: 1, sp: 24, r: .5, split: 3, v: 'zap' }]],
  ['Lốc Xoáy', 'pale tornado', 'light', .35, 14, 5, .5, 'cast', 'Gửi gió đi trước.', [{ k: 'proj', n: 2, spread: 34, sp: 5, r: 1.5, pierce: 999, life: 4, tick: .3, pull: 2.5, wave: 1.5, v: 'wind' }]],
  ['Cột Thu Lôi', 'iron lightning rod pillar', 'light', .9, 14, 7, .45, 'slam', 'Cắm xuống, rồi đứng xa ra.', [{ k: 'turret', at: 'cur', kind: 'rod', dur: 8, rate: .8, sub: [{ k: 'chain', n: 4, range: 8, v: 'arc' }] }]],
  ['Lưới Sét', 'web of lightning across enemies', 'light', .7, 16, 3, .5, 'cast', 'Ai đứng gần nhau thì cùng chịu.', [{ k: 'chain', n: 9, range: 7, v: 'arc', per: 'many' }]],
  ['Đạp Mây', 'boot stepping on cloud with thunder', 'light', 1.6, 14, 4, .3, 'slam', 'Lên bằng gió, xuống bằng sấm.', [{ k: 'leap', d: 12, r: 3.6, v: 'light', stun: .3 }]],
  ['Vành Điện', 'electric ring shield', 'light', .3, 18, 1, .3, 'raise', 'Chạm vào thì tự chịu.', [{ k: 'aura', kind: 'static', cost: 20, r: 5, tick: .7, m: 1, v: 'static' }]],
  ['Tích Điện', 'body overcharged with electricity', 'light', 0, 14, 12, .25, 'raise', 'Nhịp tim nhanh gấp đôi.', [{ k: 'buff', dur: 6, mods: { castPct: 40, movePct: 25, critChance: 10 }, v: 'static' }]],
  ['Phong Trảm', 'vertical wind blade cutting air', 'light', 1.2, 14, 1, .45, 'slash', 'Nghe thấy thì đã muộn.', [{ k: 'proj', n: 3, spread: 30, sp: 24, r: .9, pierce: 99, life: .5, v: 'windblade' }]],
  ['Tam Cực', 'three electric orbs in triangle', 'light', .7, 18, 8, .4, 'raise', 'Ba cực, không cực nào hiền.', [{ k: 'orbit', n: 3, r: 3, dur: 9, v: 'ball' }]],
  ['Thương Lôi', 'spear of lightning', 'light', 2.4, 18, 4, .6, 'throw', 'Ném một tia chớp cho đúng nghĩa.', [{ k: 'proj', n: 1, sp: 36, r: .6, pierce: 99, life: .6, v: 'zapspear', sub: [{ k: 'chain', n: 2, range: 6, m: .35, v: 'arc' }] }]],
  ['Ảnh Phân', 'afterimages of running swordsman', 'light', .9, 20, 6, .15, 'thrust', 'Ba bóng, ba hướng, một người.', [{ k: 'dash', d: 6, w: 1.8, home: 1, v: 'light' }, { k: 'dash', d: 6, w: 1.8, home: 1, t: .15, v: 'light' }, { k: 'dash', d: 6, w: 1.8, home: 1, t: .3, v: 'light' }]],
  ['Đảo Cực', 'reversed magnetic poles exploding outward', 'light', 1.5, 20, 7, .5, 'raise', 'Hút vào, rồi đổi ý.', [{ k: 'pull', r: 7, pull: 1, v: 'magnet' }, { k: 'nova', r: 6, t: .45, v: 'light', kb: 12, stun: .5 }]],
  ['Kích Mạch', 'shocked heart overloading', 'light', 2, 18, 3, .35, 'cast', 'Đóng cầu dao.', [{ k: 'det', what: 'shock', at: 'self', range: 12, r: 2.8, v: 'light', n: 12 }]],
  ['Cuồng Phong', 'raging wind spiral around swordsman', 'light', .4, 22, 4, .2, 'spin', 'Bão có tay có chân.', [{ k: 'spin', r: 4, dur: 2.4, tick: .2, pull: 4, v: 'wind' }]],
  ['Bẫy Từ', 'magnetic mines on ground', 'light', 1.7, 20, 6, .4, 'throw', 'Rải đồng xu tích điện.', [{ k: 'trap', at: 'cur', n: 5, r: 3, arm: .4, dur: 14, sub: [{ k: 'nova', r: 2.6, v: 'light', stun: .4 }] }]],
  ['Lôi Vũ', 'many lightning strikes in rain', 'light', .95, 28, 8, .6, 'raise', 'Mưa mà không ướt.', [{ k: 'rain', at: 'cur', n: 14, r: 6, hr: 1.8, dur: 2.2, v: 'bolt', home: 1 }]],
  ['Vô Ảnh', 'invisible figure outline', 'light', 0, 22, 14, .1, 'none', 'Gió thì ai nhìn thấy được.', [{ k: 'blink', d: 9 }, { k: 'buff', dur: 3.5, mods: { movePct: 40, dodge: 60, nextCrit: 1 }, v: 'wind' }]],
  ['Plasma', 'plasma beam', 'light', .55, 28, 5, .3, 'cast', 'Trạng thái thứ tư của cơn giận.', [{ k: 'beam', len: 13, w: 1.2, dur: 1.8, tick: .15, sweep: 40, v: 'light' }]],
  ['Rồng Sét', 'lightning eastern dragon', 'light', 1.3, 34, 9, .6, 'cast', 'Nó uốn mình qua từng người.', [{ k: 'proj', n: 1, sp: 14, r: 1.4, pierce: 999, life: 3, tick: .22, home: 5, v: 'dragon' }]],
  ['Mắt Bão', 'eye of a storm from above', 'light', .4, 34, 12, .6, 'raise', 'Yên tĩnh ở đúng một chỗ.', [{ k: 'zone', at: 'self', r: 6.5, dur: 7, tick: .35, follow: true, pull: 3, v: 'storm' }]],
  ['Lồng Faraday', 'cage of electric arcs', 'light', .6, 30, 11, .5, 'raise', 'Trong lồng, sét không ra được.', [{ k: 'zone', at: 'cur', r: 5, dur: 4, tick: .3, slow: 60, v: 'cagelight', sub: [{ k: 'chain', n: 8, range: 9, m: 2.4, v: 'arc' }] }]],
  ['Thiên Phạt', 'giant pillar of lightning', 'light', 5, 48, 20, .8, 'raise', 'Lần này trời không trượt.', [{ k: 'rain', at: 'cur', n: 1, r: 0, hr: 5.5, dur: .6, v: 'megabolt', stun: 1 }, { k: 'chain', at: 'cur', n: 10, range: 10, t: .75, m: .3, v: 'arc' }]],
  ['Vạn Bộ', 'thousand steps blur of blades', 'light', .8, 46, 18, .15, 'slash', 'Một vạn bước trong một chớp mắt.', [{ k: 'dash', d: 7, w: 2, home: 1, v: 'light' }, { k: 'dash', d: 7, w: 2, home: 1, t: .12, v: 'light' }, { k: 'dash', d: 7, w: 2, home: 1, t: .24, v: 'light' }, { k: 'dash', d: 7, w: 2, home: 1, t: .36, v: 'light' }, { k: 'dash', d: 7, w: 2, home: 1, t: .48, v: 'light' }, { k: 'dash', d: 7, w: 2, home: 1, t: .6, v: 'light' }, { k: 'nova', r: 6, t: .85, m: 3, v: 'light' }]],
  ['Hố Từ', 'black magnetic singularity with sparks', 'light', .5, 54, 26, .8, 'cast', 'Mọi la bàn đều chỉ về đây.', [{ k: 'zone', at: 'cur', r: 7.5, dur: 4.5, tick: .3, pull: 9, v: 'singularity', sub: [{ k: 'nova', r: 8, m: 7, v: 'light', kb: 10 }] }]],
];

const DA_LIEP: Row[] = [
  ['Tên Sắt', 'iron crossbow bolt', 'phys', 1.1, 0, 0, .42, 'shoot', 'Rẻ, thẳng, và đủ dùng.', [{ k: 'proj', n: 1, sp: 28, r: .35, pierce: 1, v: 'arrow' }]],
  ['Bẫy Răng', 'steel jaw trap', 'phys', 1.5, 6, 2, .35, 'throw', 'Kiên nhẫn là loại mồi tốt nhất.', [{ k: 'trap', at: 'cur', n: 1, r: 1.6, arm: .3, dur: 20, sub: [{ k: 'nova', r: 2, v: 'jaw', stun: 1.2, st: 100 }] }]],
  ['Lùi Bóng', 'hunter leaping backwards into shadow', 'shadow', .9, 6, 3, .1, 'shoot', 'Lùi một bước, bắn ba mũi.', [{ k: 'proj', n: 3, spread: 30, sp: 26, r: .35, v: 'arrow' }, { k: 'dash', d: -6, w: 0, m: 0, v: 'shadow' }]],
  ['Tên Chùm', 'fan of arrows', 'phys', .6, 8, 0, .5, 'shoot', 'Bắn nhiều thì khỏi cần ngắm.', [{ k: 'proj', n: 7, spread: 50, sp: 24, r: .35, v: 'arrow', life: .7 }]],
  ['Lọ Lửa', 'oil flask bursting into fire', 'fire', 1.1, 9, 3, .4, 'throw', 'Dầu hôi và một lời chào.', [{ k: 'proj', at: 'self', n: 1, sp: 13, r: .4, lob: true, boom: 2.8, v: 'flask', sub: [{ k: 'zone', r: 2.6, dur: 3.5, tick: .4, m: .25, v: 'lava' }] }]],
  ['Phi Dao Tối', 'shadow throwing knives', 'shadow', .55, 7, 0, .34, 'throw', 'Dao bay về tay như chim về tổ.', [{ k: 'proj', n: 2, spread: 10, sp: 22, r: .35, back: true, pierce: 99, life: .55, v: 'knife' }]],
  ['Tên Xuyên Giáp', 'heavy bolt piercing plate armor', 'phys', 2, 10, 2, .62, 'shoot', 'Giáp chỉ làm nó thêm hứng.', [{ k: 'proj', n: 1, sp: 38, r: .5, pierce: 99, life: .7, v: 'heavyarrow', per: 'far' }]],
  ['Dây Gai', 'barbed wire snare', 'phys', .3, 12, 5, .4, 'throw', 'Càng giãy càng chặt.', [{ k: 'zone', at: 'cur', r: 3.4, dur: 6, tick: .5, slow: 65, v: 'thorn', st: 40 }]],
  ['Dấu Săn', 'hunter mark glowing on prey', 'shadow', .4, 8, 5, .3, 'cast', 'Đã chọn. Không đổi.', [{ k: 'curse', at: 'cur', r: 3, dur: 8, mods: { takeAll: 30, critOn: 15 }, v: 'mark' }]],
  ['Tên Nảy', 'arrow ricocheting between skulls', 'phys', 1, 12, 0, .5, 'shoot', 'Mỗi người một chút.', [{ k: 'proj', n: 1, sp: 26, r: .4, bounce: 6, v: 'arrow' }]],
  ['Mìn Đinh', 'nail bomb with fuse', 'phys', 1.3, 14, 5, .4, 'throw', 'Hàng rào biết nổ.', [{ k: 'trap', at: 'cur', n: 3, r: 2.4, arm: .3, dur: 16, sub: [{ k: 'proj', n: 12, spread: 360, sp: 18, r: .3, life: .35, m: .5, v: 'nail' }, { k: 'nova', r: 2.4, v: 'fire' }] }]],
  ['Màn Khói', 'smoke bomb cloud', 'shadow', 0, 14, 10, .3, 'throw', 'Không thấy thì không trúng.', [{ k: 'zone', at: 'self', r: 5, dur: 5, tick: .5, m: 0, slow: 45, mods: { dodge: 50 }, v: 'smoke' }]],
  ['Mưa Tên', 'rain of arrows', 'phys', .7, 18, 6, .6, 'shoot', 'Ngẩng đầu lên là hỏng rồi.', [{ k: 'rain', at: 'cur', n: 20, r: 4.8, hr: 1.2, dur: 2, v: 'arrowfall' }]],
  ['Nỏ Máy', 'mechanical ballista turret', 'phys', .6, 16, 8, .5, 'raise', 'Người bạn duy nhất không than mệt.', [{ k: 'turret', at: 'cur', kind: 'ballista', dur: 12, rate: .45, sub: [{ k: 'proj', n: 1, sp: 28, r: .35, pierce: 1, v: 'arrow' }] }]],
  ['Bầy Quạ', 'murder of crows', 'shadow', .5, 18, 7, .5, 'raise', 'Chúng ngửi thấy trước khi ta bắn.', [{ k: 'proj', n: 7, spread: 200, sp: 10, r: .5, home: 5, pierce: 4, life: 4, v: 'crow' }]],
  ['Liên Châu', 'rapid fire bolts stream', 'phys', .5, 18, 3, .3, 'shoot', 'Tay phải bóp cò, tay trái cầu nguyện.', [{ k: 'proj', n: 1, sp: 30, r: .35, v: 'arrow', every: .09, rate: 12, spread: 8 }]],
  ['Hố Chông', 'spike pit', 'phys', 1.4, 18, 7, .5, 'throw', 'Đào từ hôm qua, rơi từ hôm nay.', [{ k: 'zone', at: 'cur', r: 3.6, dur: 7, tick: .8, slow: 40, v: 'spikes', st: 60 }]],
  ['Hóa Dạ', 'hunter merging with night, glowing eyes', 'shadow', 0, 22, 1, .3, 'raise', 'Đêm là bộ da thứ hai.', [{ k: 'aura', kind: 'night', cost: 20, mods: { critChance: 8, movePct: 12, critMult: 30 }, v: 'night' }]],
  ['Tên Nổ', 'explosive arrow with sparks', 'fire', 1.7, 20, 2, .55, 'shoot', 'Chờ một nhịp.', [{ k: 'proj', n: 1, sp: 26, r: .4, boom: 3.6, v: 'firearrow', sub: [{ k: 'proj', n: 6, spread: 360, sp: 12, r: .35, life: .4, m: .35, v: 'ember' }] }]],
  ['Kích Bẫy', 'hand pulling many trip wires', 'phys', 1.2, 14, 6, .3, 'raise', 'Một sợi dây, mọi cái bẫy.', [{ k: 'trap', at: 'self', n: 6, r: 4, arm: .1, dur: .5, sub: [{ k: 'nova', r: 2.6, v: 'crack', stun: .4 }] }]],
  ['Đoạt Mệnh', 'assassin appearing behind target', 'shadow', 3, 20, 5, .15, 'thrust', 'Quay lại xem.', [{ k: 'blink', d: 11, home: 1 }, { k: 'arc', r: 3, ang: 120, t: .08, per: 'low', v: 'shadow' }]],
  ['Tên Rồng', 'giant bolt shaped as dragon', 'fire', 2.4, 28, 6, .7, 'shoot', 'Mũi tên to bằng một con thuyền.', [{ k: 'proj', n: 1, sp: 20, r: 1.6, pierce: 99, life: 1, v: 'dragonarrow', sub: [{ k: 'zone', r: 1.6, dur: 2.5, tick: .4, m: .12, v: 'lava' }] }]],
  ['Rừng Nỏ', 'three ballistas in formation', 'phys', .5, 30, 14, .6, 'raise', 'Một rừng cây không có lá.', [{ k: 'turret', at: 'self', kind: 'ballista', n: 3, dur: 10, rate: .6, sub: [{ k: 'proj', n: 3, spread: 20, sp: 26, r: .35, v: 'arrow' }] }]],
  ['Chợ Đêm Ma', 'ghost lanterns leading souls', 'shadow', .8, 28, 10, .6, 'raise', 'Đi theo đèn, và đừng quay lại.', [{ k: 'orbit', n: 5, r: 3.6, dur: 9, v: 'lantern' }, { k: 'curse', r: 6, dur: 6, mods: { takeAll: 18 }, v: 'mark' }]],
  ['Tâm Bão Tên', 'storm of arrows circling hunter', 'phys', .5, 32, 9, .3, 'spin', 'Bắn mọi hướng cùng lúc.', [{ k: 'proj', n: 10, spread: 360, sp: 22, r: .35, pierce: 2, every: .16, rate: 8, v: 'arrow', ang: 11 }]],
  ['Lưới Thép', 'steel net thrown', 'phys', 1.4, 26, 9, .45, 'throw', 'Bắt sống. Tạm thời.', [{ k: 'pull', at: 'cur', r: 5.5, pull: .8, v: 'net', stun: 1.6 }, { k: 'zone', at: 'cur', r: 4, dur: 3, tick: .4, m: .3, slow: 80, v: 'thorn' }]],
  ['Trăng Máu', 'blood moon and silhouettes', 'shadow', .9, 34, 14, .5, 'raise', 'Đêm nay đi săn cả đàn.', [{ k: 'buff', dur: 8, mods: { dmgPct: 40, critChance: 15, leechPct: 3 }, v: 'blood' }, { k: 'proj', n: 10, spread: 360, sp: 12, r: .5, home: 5, pierce: 2, life: 3, v: 'crow' }]],
  ['Phát Bắn Cuối', 'single perfect silver shot', 'phys', 7, 46, 18, 1.1, 'shoot', 'Viên cuối luôn để dành.', [{ k: 'proj', n: 1, sp: 55, r: .9, pierce: 999, life: .6, v: 'silver', per: 'far', stun: .8 }]],
  ['Bãi Mìn', 'field full of mines', 'fire', 1.9, 48, 22, .6, 'throw', 'Ai vẽ bản đồ này thì đã chết.', [{ k: 'trap', at: 'cur', n: 14, r: 7, arm: .5, dur: 20, sub: [{ k: 'nova', r: 3, v: 'fire', kb: 5 }] }]],
  ['Đêm Nuốt', 'night swallowing the world, countless eyes', 'shadow', 1.1, 56, 28, .7, 'raise', 'Tắt đèn đi.', [{ k: 'zone', at: 'self', r: 9, dur: 6, tick: .4, m: .4, slow: 45, follow: true, v: 'dark' }, { k: 'rain', at: 'self', n: 20, r: 9, hr: 1.8, dur: 5.5, home: 1, v: 'shadowhand' }]],
];

const DICH_SU: Row[] = [
  ['Lọ Dịch', 'vial of green plague thrown', 'poison', .9, 0, 0, .46, 'throw', 'Uống hay không, vẫn dính.', [{ k: 'proj', n: 1, sp: 14, r: .4, lob: true, boom: 2, v: 'vial', st: 100 }]],
  ['Gọi Xác', 'skeletal hand rising out of dirt', 'shadow', .9, 10, 3, .5, 'raise', 'Dậy đi, còn việc.', [{ k: 'summon', kind: 'skeleton', n: 2, dur: 30, max: 4 }]],
  ['Ngón Tay Khô', 'withered finger casting a dark ray', 'shadow', 1, 6, 0, .45, 'cast', 'Chỉ vào ai, người ấy già đi.', [{ k: 'proj', n: 1, sp: 20, r: .5, pierce: 2, v: 'skull' }]],
  ['Mây Dịch', 'toxic green cloud', 'poison', .28, 10, 3, .5, 'cast', 'Nín thở được bao lâu?', [{ k: 'zone', at: 'cur', r: 3.4, dur: 5, tick: .4, v: 'gas', st: 60 }]],
  ['Nổ Xác', 'corpse exploding in green pus', 'shadow', 2, 12, .8, .4, 'raise', 'Không bỏ phí thứ gì.', [{ k: 'det', what: 'corpse', at: 'cur', range: 7, r: 3.4, v: 'poison', n: 3 }]],
  ['Yếu Mềm', 'cracked bone curse rune', 'shadow', .2, 10, 5, .4, 'raise', 'Xương cũng biết mỏi.', [{ k: 'curse', at: 'cur', r: 5, dur: 9, mods: { takeAll: 25, weak: 25 }, v: 'curse' }]],
  ['Bầy Chuột', 'swarm of plague rats running', 'poison', .4, 12, 3, .5, 'cast', 'Có một con là có một trăm.', [{ k: 'proj', n: 8, spread: 40, sp: 8, r: .4, home: 3, pierce: 2, life: 2.5, wave: .6, v: 'rat', st: 60 }]],
  ['Lửa Xương', 'pale bone spirit', 'shadow', 1.3, 12, 1, .5, 'cast', 'Xương trắng bay theo mùi sợ.', [{ k: 'proj', n: 3, spread: 90, sp: 13, r: .45, home: 6, life: 2, v: 'bone' }]],
  ['Rút Hồn', 'soul stream being drained', 'shadow', .4, 14, 3, .3, 'cast', 'Mượn một chút sống.', [{ k: 'beam', len: 9, w: 1.4, dur: 1.8, tick: .2, leech: .2, v: 'drain' }]],
  ['Kim Tiêm', 'plague doctor syringes flying', 'poison', .5, 12, 0, .4, 'throw', 'Hơi nhói một chút.', [{ k: 'proj', n: 4, spread: 24, sp: 22, r: .35, v: 'needle', st: 100, pierce: 1 }]],
  ['Khiên Xương', 'whirling bones shield', 'shadow', .6, 16, 10, .4, 'raise', 'Áo giáp mượn của người quen.', [{ k: 'orbit', n: 6, r: 2, dur: 10, v: 'bone' }, { k: 'shield', hp: .25, dur: 10 }]],
  ['Xiềng Vong', 'ghost chains binding', 'shadow', .5, 16, 7, .5, 'raise', 'Người chết níu chân người sống.', [{ k: 'zone', at: 'cur', r: 4, dur: 4, tick: .5, slow: 85, v: 'hands' }]],
  ['Bộc Dịch', 'infected body bursting with poison', 'poison', 1.8, 16, 3, .4, 'raise', 'Mọi chỗ sưng đều phải vỡ.', [{ k: 'det', what: 'poison', at: 'self', range: 12, r: 3, v: 'poison', n: 12 }]],
  ['Cung Thủ Xương', 'skeleton archers', 'shadow', .7, 20, 6, .5, 'raise', 'Mắt không còn, vẫn ngắm chuẩn.', [{ k: 'summon', kind: 'archer', n: 2, dur: 30, max: 3 }]],
  ['Lời Thầm', 'whispering mouth sigil', 'shadow', .3, 20, 1, .3, 'raise', 'Nói nhỏ, ai cũng nghe.', [{ k: 'aura', kind: 'whisper', cost: 20, r: 6, tick: .8, m: 1, mods: { leechPct: 1 }, v: 'whisper' }]],
  ['Dịch Lây', 'chain of infection between people', 'poison', .8, 18, 3, .5, 'cast', 'Bắt tay nhau đi.', [{ k: 'chain', n: 7, range: 6, v: 'poison', st: 100 }]],
  ['Tường Xương', 'wall of bones and skulls', 'shadow', .5, 20, 9, .5, 'raise', 'Hàng rào này có răng.', [{ k: 'wall', at: 'cur', len: 8, dur: 7, v: 'bone', block: true, m: .6 }]],
  ['Điềm Gở', 'black omen eye', 'shadow', 2.4, 20, 5, .5, 'raise', 'Ba nhịp nữa.', [{ k: 'zone', at: 'cur', r: 3.6, dur: 1.4, tick: 9, m: 0, v: 'omen', sub: [{ k: 'nova', r: 4, m: 1, v: 'shadow', stun: .4 }] }]],
  ['Suối Mủ', 'geyser of bile', 'poison', .6, 22, 7, .5, 'cast', 'Đất cũng ốm rồi.', [{ k: 'turret', at: 'cur', kind: 'geyser', dur: 7, rate: .55, sub: [{ k: 'proj', n: 4, spread: 360, sp: 7, r: .5, lob: true, d: 4.5, boom: 1.8, v: 'vial', st: 80 }] }]],
  ['Hộ Pháp Thịt', 'huge flesh golem', 'shadow', 2, 32, 16, .7, 'raise', 'May vá từ nhiều người tốt.', [{ k: 'summon', kind: 'golem', n: 1, dur: 40, max: 1 }]],
  ['Bóc Hồn', 'souls flying out of bodies', 'shadow', 1, 22, 4, .5, 'raise', 'Trả hồn đây.', [{ k: 'nova', r: 5.5, v: 'soul', leech: .06, per: 'low' }]],
  ['Mưa Axit', 'acid rain', 'poison', .35, 26, 9, .6, 'raise', 'Ô không giúp gì đâu.', [{ k: 'zone', at: 'cur', r: 6, dur: 6, tick: .4, v: 'acid', st: 50, mods: { takeAll: 15 } }]],
  ['Hiến Tế', 'skeletons exploding by command', 'shadow', 3, 20, 5, .4, 'raise', 'Cảm ơn vì đã phục vụ.', [{ k: 'det', what: 'corpse', at: 'self', range: 12, r: 3.8, v: 'shadow', n: 8, kind: 'minions' }]],
  ['Mặt Nạ Mỏ', 'plague mask with glowing eyes', 'poison', 0, 24, 16, .3, 'raise', 'Hít vào sức mạnh, thở ra dịch.', [{ k: 'buff', dur: 8, mods: { dmgPct: 35, poisonPct: 60, dr: 20 }, v: 'poison' }, { k: 'zone', at: 'self', r: 4, dur: 8, tick: .4, m: 0, st: 70, follow: true, v: 'gas' }]],
  ['Trùng Chúa', 'giant centipede queen', 'poison', 1.1, 32, 9, .6, 'cast', 'Nó đói từ mùa đông trước.', [{ k: 'proj', n: 1, sp: 9, r: 1.5, pierce: 999, life: 4, tick: .25, home: 4, wave: 1, v: 'worm', st: 80 }]],
  ['Vong Kỵ', 'ghost cavalry charging', 'shadow', 1.5, 34, 11, .7, 'raise', 'Nghe tiếng vó ngựa chưa?', [{ k: 'proj', n: 5, spread: 0, sp: 16, r: 1.2, pierce: 99, life: 1.2, wave: 0, w: 2.2, v: 'ghost', kb: 6 }]],
  ['Vòng Thọ', 'hourglass of life and death', 'shadow', .5, 34, 14, .6, 'raise', 'Kẻ này ngắn thì kẻ kia dài.', [{ k: 'zone', at: 'cur', r: 5.5, dur: 6, tick: .4, leech: .1, v: 'ritual', slow: 30 }]],
  ['Đại Dịch', 'city drowned in green miasma', 'poison', .5, 48, 22, .8, 'raise', 'Không ai còn nhớ ca đầu tiên.', [{ k: 'zone', at: 'self', r: 9, dur: 8, tick: .4, v: 'gas', st: 80 }, { k: 'chain', n: 12, range: 10, t: .4, m: 2, v: 'poison', st: 100 }]],
  ['Đoàn Quân Mộ', 'army of undead rising', 'shadow', 1.1, 55, 28, .9, 'raise', 'Nghĩa trang hôm nay đóng cửa.', [{ k: 'summon', kind: 'skeleton', n: 5, dur: 25, max: 9 }, { k: 'summon', kind: 'archer', n: 3, dur: 25, max: 6 }, { k: 'nova', r: 6, v: 'soul' }]],
  ['Tên Bị Xóa', 'name scratched off a gravestone, black flames', 'shadow', 6, 50, 24, .9, 'raise', 'Gạch một nét, thế là xong.', [{ k: 'curse', at: 'cur', r: 6.5, dur: 3, mods: { takeAll: 40 }, v: 'curse' }, { k: 'rain', at: 'cur', n: 1, r: 0, hr: 6.5, dur: 1.2, v: 'coffin', per: 'missing', stun: 1 }]],
];

export const CLASS_ROWS: Row[][] = [THIET_TANG, HOA_TE, SUONG_KIEM, LOI_KHACH, DA_LIEP, DICH_SU];

export const SKILLS: Skill[] = CLASS_ROWS.flatMap((rows, cls) =>
  rows.map((r, idx) => ({
    id: `c${cls}s${idx}`, cls, idx, school: idx % 3, tier: Math.floor(idx / 3) + 1,
    name: r[0], ico: r[1], elem: r[2], dmg: r[3], mana: r[4], cd: r[5], cast: r[6], anim: r[7], gist: r[8], parts: r[9],
  })),
);
export const SKILL_BY_ID: Record<string, Skill> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const TIER_LEVEL = [1, 1, 4, 7, 10, 13, 16, 20, 24, 28, 32];
