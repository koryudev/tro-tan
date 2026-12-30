// Cầm vũ khí: chạy sau khi dựng xương. Đặt vũ khí theo trục nắm của tay, kéo tay lên cán bằng IK, bẻ hướng mũi theo từng động tác.
// Hệ mô hình: +x tay trái, +y lên, +z trước mặt. Vị trí tay tính từ xương ngực, đơn vị là chiều cao thân.
import * as THREE from 'three';
import type { Pose } from './rig.ts';

type V3 = [number, number, number];
/** Một tư thế cầm. Thiếu trường nào thì giữ nguyên theo clip gốc. */
export interface Hold {
  /** hướng mũi vũ khí tay phải, tay trái */ d?: V3; ld?: V3;
  /** vị trí cổ tay phải, trái */ r?: V3; l?: V3;
  /** tay trái nắm cán, cách tay phải bao xa về phía mũi (âm là về phía chuôi) */ two?: number;
  /** xoay thân trên: ngang (dương là đưa vai phải tới trước), cúi */ yaw?: number; pit?: number;
  /** dời hông (trái, lên, trước), bàn chân giữ nguyên chỗ, gối tự gập; chỉ sáu lớp người chơi dùng */ hip?: V3;
}
/** Mốc theo điểm chạm: −1 bắt đầu, 0 chạm, 1 hết đòn. */
export type Keys = [number, Hold][];
export interface Grip {
  set: string; /** bảng tư thế riêng khi bộ cầm dùng chung với quái */ own?: string;
  /** hướng mũi và điểm nắm ở tư thế nghỉ của mô hình */ tip: V3; at?: V3; tipL?: V3; atL?: V3;
  /** trục nắm của tay trái lúc nghỉ (từ ngón út tới ngón cái) khi tay không có vũ khí riêng */ thL?: V3;
  /** từ chỗ nắm tới mũi, tới đuôi: để không chọc xuống đất */ ext?: [number, number];
  /** trục thứ hai (mặt trên của nỏ); không có thì theo cẳng tay */ up?: V3;
}

const k = (...a: Keys) => a;
const guard: V3 = [-.05, .72, .69], LS: V3 = [.1, -.11, .17], LR: V3 = [.15, -.2, .07]; // tay trái lúc nghỉ: đặt trước bụng (áo dài), buông cạnh hông
export const HOLDS: Record<string, Record<string, Hold | Keys>> = {
  // Đại kiếm: hai tay chồng trên chuôi, chạy thì vác vai.
  great: {
    idle: { r: [-.05, -.19, .17], d: [-.16, .5, .85], two: -.095 },
    run: { r: [-.15, -.05, .13], d: [-.08, .5, -.86] },
    slash: { two: -.095 },
    slash1: k([-1, { r: [.0, -.08, .2], d: [.75, .5, .4], two: -.095, yaw: .4 }], [-.3, { r: [.04, -.02, .18], d: [.95, .25, -.2], two: -.095, yaw: .65 }], [0, { r: [-.02, -.05, .26], d: [.05, -.02, 1], two: -.095, yaw: 0 }], [.35, { r: [-.05, -.08, .25], d: [-.9, -.1, .42], two: -.095, yaw: -.5 }], [1, { r: [-.06, -.18, .17], d: [-.3, .5, .8], two: -.095 }]),
    slam: k([-1, { r: [-.05, .1, .17], d: [-.1, .95, .1], two: -.095 }], [-.35, { r: [-.05, .3, .06], d: [-.05, .45, -.9], two: -.095, pit: -.18 }], [0, { r: [-.02, -.12, .25], d: [0, -.28, .96], two: -.095, pit: .25 }], [.45, { r: [-.02, -.16, .23], d: [0, -.36, .93], two: -.095, pit: .25 }], [1, { r: [-.05, -.17, .18], d: guard, two: -.095 }]),
    thrust: k([-1, { r: [-.1, -.12, .08], d: [-.04, .05, 1], two: -.095, yaw: -.35 }], [-.25, { r: [-.14, -.1, .02], d: [-.02, .02, 1], two: -.095, yaw: -.55 }], [0, { r: [-.02, -.03, .29], d: [0, 0, 1], two: -.095, yaw: .4 }], [.4, { r: [-.02, -.04, .28], d: [0, -.03, 1], two: -.095, yaw: .35 }], [1, { r: [-.05, -.17, .18], d: [-.1, .4, .9], two: -.095 }]),
    raise: k([-1, { r: [-.05, -.15, .18], d: guard, two: -.095 }], [-.15, { r: [-.03, .2, .14], d: [0, 1, .08], two: -.095, pit: -.1 }], [.5, { r: [-.03, .24, .12], d: [0, 1, -.05], two: -.095, pit: -.15 }], [1, { r: [-.02, .0, .2], d: guard, two: -.095 }]),
    cast: k([-1, { r: [-.12, -.12, .1], d: [-.2, .9, .2], yaw: -.3 }], [0, { r: [-.05, .02, .27], d: [0, .12, 1], yaw: .35 }], [.5, { r: [-.05, .02, .27], d: [0, .1, 1], yaw: .3 }], [1, { r: [-.08, -.15, .16], d: guard }]),
    throw: k([-1, { r: [-.15, -.15, .1], d: [-.1, .5, .85], l: [.16, .05, .02], yaw: .35 }], [-.3, { r: [-.16, -.12, .1], d: [-.15, .6, .8], l: [.18, .16, -.08], yaw: .6 }], [0, { r: [-.16, -.2, 0], d: [-.2, .3, .9], l: [.05, .1, .27], yaw: -.45 }], [1, { r: [-.12, -.17, .12], d: guard, l: [.1, -.12, .16] }]),
    leap: k([-1, { r: [-.05, .05, .17], d: [0, 1, 0], two: -.095 }], [-.3, { r: [-.04, .3, .02], d: [0, .35, -.94], two: -.095 }], [0, { r: [-.02, -.14, .24], d: [0, -.35, .94], two: -.095, pit: .2 }], [1, { r: [-.04, -.18, .19], d: [-.1, .1, 1], two: -.095 }]),
    spin: { r: [-.1, -.04, .22], d: [-.75, 0, .66], two: -.095 }, channel: { r: [-.03, -.05, .24], d: [0, .2, .98], two: -.095 },
  },
  // Gậy phép: đầu pha lê luôn ở trên, chống đất khi đứng.
  staff: {
    idle: { r: [-.17, -.025, .13], d: [-.02, 1, .05], l: LS },
    run: { r: [-.11, -.13, .07], d: [.42, .62, .66], two: .15 },
    slash: k([-1, { r: [-.1, .05, .1], d: [-.6, .78, .1], two: .15, yaw: -.4 }], [-.3, { r: [-.12, .1, .06], d: [-.8, .55, -.2], two: .15, yaw: -.6 }], [0, { r: [-.1, -.04, .21], d: [.3, .16, .94], two: .16, yaw: .3 }], [.35, { r: [-.03, -.07, .25], d: [.86, .1, .5], two: .15, yaw: .5 }], [1, { r: [-.15, -.05, .14], d: [0, .98, .2], l: LS }]),
    slam: k([-1, { r: [-.12, .02, .17], d: [0, 1, .05], two: .13 }], [-.25, { r: [-.09, .2, .16], d: [0, 1, -.05], two: .13, pit: -.12 }], [0, { r: [-.08, -.06, .2], d: [0, 1, .04], two: .12, pit: .16 }], [.5, { r: [-.08, -.07, .2], d: [0, 1, .04], two: .12, pit: .16 }], [1, { r: [-.16, -.05, .14], d: [0, 1, .05], l: LS }]),
    thrust: k([-1, { r: [-.15, -.1, .04], d: [.2, .1, 1], two: .19, yaw: -.35 }], [-.25, { r: [-.16, -.09, 0], d: [.24, .08, 1], two: .18, yaw: -.4 }], [0, { r: [-.11, -.05, .18], d: [.22, .04, 1], two: .15, yaw: .2 }], [.4, { r: [-.11, -.05, .17], d: [.22, .06, 1], two: .15, yaw: .18 }], [1, { r: [-.15, -.05, .13], d: [0, .95, .3], l: LS }]),
    cast: k([-1, { r: [-.17, 0, .1], d: [-.1, 1, -.05], yaw: -.2 }], [-.2, { r: [-.17, .06, .05], d: [-.1, .97, -.2], l: [.1, -.05, .18], yaw: -.35 }], [0, { r: [-.07, .03, .26], d: [0, .52, .85], l: [.17, -.08, .06], yaw: .35 }], [.5, { r: [-.07, .02, .26], d: [0, .55, .83], l: [.17, -.08, .06], yaw: .3 }], [1, { r: [-.16, -.05, .14], d: [0, 1, .06], l: LS }]),
    raise: k([-1, { r: [-.16, -.04, .14], d: [0, 1, .05], l: [.12, -.1, .16] }], [-.1, { r: [-.13, .22, .11], d: [-.06, 1, .02], l: [.17, .2, .1], pit: -.12 }], [.55, { r: [-.13, .23, .1], d: [-.06, 1, 0], l: [.18, .22, .08], pit: -.15 }], [1, { r: [-.16, -.05, .14], d: [0, 1, .05], l: LS }]),
    throw: k([-1, { r: [-.17, -.06, .1], d: [0, 1, .05], l: [.16, .04, .02], yaw: .35 }], [-.3, { r: [-.17, -.06, .1], d: [0, 1, .02], l: [.18, .16, -.08], yaw: .55 }], [0, { r: [-.17, -.07, .06], d: [-.1, 1, 0], l: [.04, .1, .27], yaw: -.4 }], [1, { r: [-.17, -.06, .13], d: [0, 1, .05], l: [.1, -.1, .17] }]),
    leap: k([-1, { r: [-.14, .02, .14], d: [-.1, .95, .3], l: LS }], [-.3, { r: [-.14, .16, .12], d: [-.15, .95, .2], l: [.17, .14, .1] }], [0, { r: [-.13, .02, .2], d: [-.1, .75, .65], l: [.17, -.06, .1] }], [1, { r: [-.14, .02, .17], d: [-.15, .85, .5], l: [.15, -.12, .12] }]), spin: { r: [-.06, -.02, .22], d: [-.6, .1, .78], two: .15 }, channel: { r: [-.07, .03, .26], d: [0, .5, .86] },
  },
  // Kiếm một tay: tay trái giữ thăng bằng, không ném kiếm khi ném vật khác.
  sword: {
    idle: { d: [.12, -.42, .9], r: [-.16, -.2, .09] },
    run: { d: [-.25, -.35, -.9], r: [-.19, -.22, -.03] },
    slam: k([-1, { r: [-.12, .08, .12], d: [-.1, 1, .1] }], [-.3, { r: [-.13, .29, .02], d: [0, .5, -.87], pit: -.15, l: [.15, .04, .17] }], [0, { r: [-.04, -.08, .27], d: [0, -.2, .98], pit: .22, l: [.18, -.1, -.06] }], [.4, { r: [-.04, -.12, .25], d: [0, -.3, .95], pit: .22, l: [.18, -.1, -.06] }], [1, { r: [-.14, -.18, .12], d: [0, .2, 1], l: LR }]),
    thrust: k([-1, { r: [-.15, -.08, .02], d: [.05, .05, 1], yaw: -.45, l: [.08, -.02, .2] }], [-.25, { r: [-.17, -.05, -.05], d: [.05, .03, 1], yaw: -.65, l: [.08, 0, .24] }], [0, { r: [-.05, .02, .3], d: [0, 0, 1], yaw: .55, l: [.17, -.06, -.12] }], [.4, { r: [-.05, .01, .3], d: [0, -.02, 1], yaw: .5, l: [.17, -.06, -.12] }], [1, { r: [-.14, -.16, .13], d: [0, .2, 1] }]),
    cast: k([-1, { r: [-.14, .02, .08], d: [-.05, 1, .05], yaw: -.35 }], [-.25, { r: [-.15, .1, .02], d: [-.05, .9, -.4], yaw: -.5 }], [0, { r: [-.05, .03, .3], d: [0, .05, 1], yaw: .45, l: [.17, -.08, -.08] }], [.5, { r: [-.05, .02, .3], d: [0, .03, 1], yaw: .4, l: [.17, -.08, -.08] }], [1, { r: [-.14, -.16, .13], d: [0, .2, 1] }]),
    raise: k([-1, { r: [-.12, -.12, .14], d: [0, .7, .7] }], [-.1, { r: [-.1, .27, .09], d: [0, 1, .03], l: [.16, -.06, .1], pit: -.12 }], [.55, { r: [-.1, .28, .07], d: [0, 1, -.05], l: [.17, -.08, .08], pit: -.15 }], [1, { r: [-.14, -.18, .12], d: [0, .2, 1], l: LR }]),
    throw: k([-1, { r: [-.17, -.18, .06], d: [-.1, .1, 1], l: [.16, .05, .02], yaw: .35 }], [-.3, { r: [-.17, -.18, .06], d: [-.1, .1, 1], l: [.18, .16, -.08], yaw: .6 }], [0, { r: [-.18, -.18, -.04], d: [-.25, -.1, .95], l: [.04, .1, .28], yaw: -.45 }], [1, { r: [-.15, -.2, .1], d: [0, .12, 1], l: [.12, -.14, .15] }]),
    spin: { r: [-.2, 0, .16], d: [-.85, 0, .5] }, channel: { r: [-.06, .02, .28], d: [0, .08, 1] },
  },
  // Song đao: một đao đánh thì đao kia thủ; chạy thì hai lưỡi kéo ra sau.
  dual: {
    idle: { r: [-.14, -.1, .17], d: [.15, .55, .82], l: [.11, -.03, .2], ld: [-.2, .8, .56] },
    run: { r: [-.21, -.18, -.07], d: [-.25, .05, -.97], l: [.21, -.18, -.07], ld: [.25, .05, -.97], pit: .12 },
    slam: k([-1, { r: [-.13, .1, .12], d: [-.15, 1, 0], l: [.13, .1, .12], ld: [.15, 1, 0] }], [-.3, { r: [-.12, .28, .02], d: [-.1, .5, -.86], l: [.12, .28, .02], ld: [.1, .5, -.86], pit: -.15 }], [0, { r: [-.07, -.08, .26], d: [.1, -.2, .97], l: [.07, -.08, .26], ld: [-.1, -.2, .97], pit: .25 }], [.4, { r: [-.08, -.13, .24], d: [.05, -.35, .93], l: [.08, -.13, .24], ld: [-.05, -.35, .93], pit: .25 }], [1, { r: [-.14, -.12, .16], d: [.1, .5, .85], l: [.12, -.06, .19], ld: [-.15, .7, .7] }]),
    thrust: k([-1, { r: [-.16, -.06, 0], d: [.05, .05, 1], l: [.07, 0, .21], ld: [-.75, .6, .3], yaw: -.45 }], [-.25, { r: [-.17, -.04, -.06], d: [.05, .03, 1], l: [.06, 0, .22], ld: [-.8, .55, .25], yaw: -.6 }], [0, { r: [-.05, .02, .3], d: [0, 0, 1], l: [.23, -.08, 0], ld: [.5, .1, -.85], yaw: .55 }], [.4, { r: [-.05, .01, .3], d: [0, -.02, 1], l: [.23, -.08, 0], ld: [.5, .1, -.85], yaw: .5 }], [1, { r: [-.14, -.1, .17], d: [.15, .55, .82], l: [.11, -.04, .2], ld: [-.2, .8, .56] }]),
    cast: k([-1, { r: [-.05, .02, .16], d: [.6, .75, .2], l: [.05, 0, .18], ld: [-.6, .75, .2] }], [0, { r: [-.1, .02, .28], d: [-.1, .08, 1], l: [.1, .02, .28], ld: [.1, .08, 1], pit: .12 }], [.5, { r: [-.1, .02, .28], d: [-.12, .06, 1], l: [.1, .02, .28], ld: [.12, .06, 1], pit: .12 }], [1, { r: [-.14, -.1, .17], d: [.15, .55, .82], l: [.11, -.04, .2], ld: [-.2, .8, .56] }]),
    raise: k([-1, { r: [-.08, -.1, .18], d: [.4, .7, .6], l: [.08, -.1, .18], ld: [-.4, .7, .6] }], [-.1, { r: [-.12, .24, .08], d: [.3, .95, .05], l: [.12, .24, .08], ld: [-.3, .95, .05], pit: -.12 }], [.55, { r: [-.16, .24, .05], d: [-.35, .93, 0], l: [.16, .24, .05], ld: [.35, .93, 0], pit: -.15 }], [1, { r: [-.14, -.1, .17], d: [.15, .55, .82], l: [.11, -.04, .2], ld: [-.2, .8, .56] }]),
    throw: k([-1, { r: [-.16, -.12, .13], d: [.1, .4, .9], l: [.16, .05, .02], ld: [.1, .8, -.5], yaw: .35 }], [-.3, { r: [-.16, -.14, .12], d: [.1, .4, .9], l: [.18, .16, -.06], ld: [.1, .5, -.85], yaw: .55 }], [0, { r: [-.18, -.16, 0], d: [-.2, .1, .97], l: [.05, .06, .29], ld: [0, .05, 1], yaw: -.45 }], [1, { r: [-.14, -.1, .17], d: [.15, .55, .82], l: [.11, -.04, .2], ld: [-.2, .8, .56] }]),
    spin: { r: [-.22, .02, .13], d: [-.95, 0, .3], l: [.22, .02, .13], ld: [.95, 0, .3] }, channel: { r: [-.1, .02, .27], d: [0, .1, 1], l: [.1, .02, .27], ld: [0, .1, 1] },
  },
  // Nỏ: cánh nỏ nằm ngang, tay trái đỡ thân; ném đồ bằng tay trái.
  xbow: {
    idle: { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 },
    run: { r: [-.06, -.1, .08], d: [.55, .25, .8], two: .11 },
    shoot: k([-1, { r: [-.06, 0, .12], d: [.02, .02, 1], two: .1, yaw: -.35, hip: [0, -.03, .01] }], [-.02, { r: [-.06, .07, .14], d: [0, .02, 1], two: .1, yaw: -.35, hip: [0, -.045, .025] }], [.12, { r: [-.055, .1, .05], d: [.03, .36, .93], two: .1, yaw: -.52, pit: -.2, hip: [0, -.055, -.05] }], [.5, { r: [-.06, .075, .11], d: [0, .06, 1], two: .1, yaw: -.38, pit: -.04, hip: [0, -.045, -.01] }], [1, { r: [-.05, -.08, .14], d: [.08, -.02, 1], two: .09 }]),
    // vung ngang, nện xuống, thúc mũi: ba đòn gần khác hẳn nhau, tay trái luôn đỡ thân nỏ
    slash: k([-1, { r: [-.12, -.02, .08], d: [-.75, .3, .6], two: .11, yaw: -.3 }], [-.3, { r: [-.15, 0, .03], d: [-.85, .25, .4], two: .11, yaw: -.6, hip: [-.02, -.03, -.03] }], [0, { r: [-.06, -.04, .16], d: [.1, .02, 1], two: .11, yaw: .15, hip: [0, -.045, .04] }], [.35, { r: [-.04, -.06, .15], d: [.8, 0, .6], two: .11, yaw: .5, hip: [.02, -.045, .04] }], [1, { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 }]),
    slam: k([-1, { r: [-.06, .02, .14], d: [0, .5, .86], two: .11 }], [-.3, { r: [-.06, .16, .1], d: [0, .7, .7], two: .11, pit: -.18, hip: [0, 0, -.03] }], [0, { r: [-.05, -.1, .19], d: [0, -.5, .86], two: .11, pit: .3, hip: [0, -.09, .03] }], [.5, { r: [-.05, -.11, .19], d: [0, -.5, .86], two: .11, pit: .3, hip: [0, -.09, .03] }], [1, { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 }]),
    // đặt bẫy, gài mìn: khuỵu gối, tay trái quăng thấp sát đất
    throw1: k([-1, { r: [-.17, -.16, .07], d: [-.05, -.1, 1], l: [.16, -.1, .02], yaw: .3 }], [-.3, { r: [-.17, -.15, .07], d: [-.05, -.1, 1], l: [.2, -.12, -.1], yaw: .5, hip: [0, -.05, -.02] }], [0, { r: [-.18, -.14, .04], d: [-.15, 0, 1], l: [.07, -.2, .22], yaw: -.35, pit: .32, hip: [0, -.13, .03] }], [.5, { r: [-.18, -.14, .04], d: [-.15, 0, 1], l: [.06, -.2, .22], yaw: -.35, pit: .32, hip: [0, -.13, .03] }], [1, { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 }]),
    throw: k([-1, { r: [-.17, -.18, .07], d: [-.05, -.25, .97], l: [.16, .05, .02], yaw: .35 }], [-.3, { r: [-.17, -.18, .07], d: [-.05, -.25, .97], l: [.18, .17, -.08], yaw: .6 }], [0, { r: [-.18, -.18, .02], d: [-.15, -.3, .94], l: [.04, .1, .28], yaw: -.45 }], [.5, { r: [-.18, -.18, .02], d: [-.15, -.3, .94], l: [.02, -.02, .27], yaw: -.5 }], [1, { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 }]),
    cast: k([-1, { r: [-.17, -.17, .07], d: [0, -.25, .97], l: [.1, -.05, .14], yaw: .2 }], [0, { r: [-.18, -.17, .03], d: [-.1, -.3, .95], l: [.05, .06, .28], yaw: -.35 }], [.5, { r: [-.18, -.17, .03], d: [-.1, -.3, .95], l: [.05, .06, .28], yaw: -.35 }], [1, { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 }]),
    raise: k([-1, { r: [-.1, -.1, .14], d: [0, .3, .95], two: .11 }], [-.1, { r: [-.1, .16, .12], d: [0, .95, .3], l: [.17, .1, .12], pit: -.12 }], [.55, { r: [-.1, .17, .11], d: [0, .97, .25], l: [.18, .12, .1], pit: -.15 }], [1, { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 }]),
    thrust: k([-1, { r: [-.1, -.04, .06], d: [.02, .03, 1], two: .11, yaw: -.35 }], [-.25, { r: [-.12, -.02, .02], d: [0, .02, 1], two: .11, yaw: -.5, hip: [0, -.03, -.05] }], [0, { r: [-.03, 0, .2], d: [0, 0, 1], two: .11, yaw: .25, hip: [0, -.055, .06] }], [.4, { r: [-.03, 0, .19], d: [0, 0, 1], two: .11, yaw: .22, hip: [0, -.055, .055] }], [1, { r: [-.06, -.1, .08], d: [.42, .02, .9], two: .11 }]),
    leap: k([-1, { r: [-.06, 0, .12], d: [.1, .1, 1], two: .11 }], [-.3, { r: [-.06, .07, .13], d: [0, -.35, .94], two: .11, pit: .1 }], [0, { r: [-.06, -.07, .16], d: [0, -.1, 1], two: .11 }], [1, { r: [-.06, -.1, .1], d: [.4, .05, .9], two: .11 }]), spin: { r: [-.08, 0, .16], d: [0, 0, 1], two: .11 }, channel: { r: [-.08, .02, .16], d: [0, .02, 1], two: .11 },
  },
  // Gậy chống: mũi bịt sắt; đứng thì chống đất, chạy thì xách ngang, niệm thì chỉ tới trước.
  cane: {
    idle: { r: [-.15, -.06, .13], d: [-.02, -1, .06] },
    run: { r: [-.18, -.21, .04], d: [-.05, -.12, 1] },
    slash: k([-1, { r: [-.13, .08, .06], d: [-.35, .85, -.3], yaw: -.35 }], [-.3, { r: [-.15, .14, .02], d: [-.5, .5, -.7], yaw: -.6, l: [.15, -.02, .14] }], [0, { r: [-.05, -.03, .25], d: [.1, .02, 1], yaw: .4, l: [.17, -.1, -.04] }], [.35, { r: [.02, -.08, .22], d: [.85, -.3, .4], yaw: .6, l: [.18, -.12, -.05] }], [1, { r: [-.15, -.06, .13], d: [0, -.95, .3], l: LR }]),
    thrust: k([-1, { r: [-.15, -.1, .02], d: [0, 0, 1], yaw: -.4 }], [-.25, { r: [-.16, -.08, -.05], d: [0, 0, 1], yaw: -.6 }], [0, { r: [-.06, -.02, .27], d: [0, 0, 1], yaw: .5, l: [.18, -.1, -.05] }], [.4, { r: [-.06, -.02, .27], d: [0, 0, 1], yaw: .5, l: [.18, -.1, -.05] }], [1, { r: [-.15, -.06, .13], d: [0, -.95, .3], l: LR }]),
    cast: k([-1, { r: [-.16, .02, .08], d: [.02, -.96, .2], yaw: -.3 }], [0, { r: [-.08, 0, .24], d: [-.16, -.66, -.73], yaw: .35, l: [.17, -.08, -.04] }], [.5, { r: [-.08, 0, .24], d: [-.16, -.68, -.71], yaw: .3, l: [.17, -.08, -.04] }], [1, { r: [-.15, -.06, .13], d: [0, -.99, .1], l: LR }]),
    // gõ gậy gọi hồn: nhấc lên rồi dộng xuống, tay trái ngửa trước ngực
    raise1: k([-1, { r: [-.14, .06, .14], d: [0, -1, .15], l: [.12, -.08, .15] }], [-.3, { r: [-.12, .2, .15], d: [0, -1, .1], l: [.13, .0, .18], pit: -.1 }], [0, { r: [-.11, -.05, .2], d: [0, -1, .04], l: [.13, .02, .22], pit: .18 }], [.5, { r: [-.11, -.05, .2], d: [0, -1, .04], l: [.13, .08, .21], pit: .12 }], [1, { r: [-.15, -.06, .13], d: [0, -1, .06], l: LR }]),
    raise: k([-1, { r: [-.14, -.04, .14], d: [0, -1, .15], l: [.12, -.1, .16] }], [-.1, { r: [-.13, .22, .12], d: [.05, -1, .1], l: [.17, .18, .1], pit: -.12 }], [.55, { r: [-.13, .23, .1], d: [.05, -1, .08], l: [.18, .2, .08], pit: -.15 }], [1, { r: [-.15, -.06, .13], d: [0, -1, .08], l: LR }]),
    throw: k([-1, { r: [-.16, -.07, .12], d: [0, -1, .05], l: [.16, .05, .02], yaw: .35 }], [-.3, { r: [-.16, -.07, .12], d: [0, -1, .02], l: [.18, .17, -.08], yaw: .55 }], [0, { r: [-.17, -.05, .07], d: [-.1, -.98, .1], l: [.045, .1, .265], yaw: -.45 }], [.5, { r: [-.17, -.04, .07], d: [-.1, -.98, .1], l: [.02, -.03, .26], yaw: -.5 }], [1, { r: [-.15, -.06, .13], d: [0, -1, .06] }]),
    slam: k([-1, { r: [-.14, .06, .13], d: [0, -.9, .4], l: [.12, -.05, .15] }], [-.3, { r: [-.12, .2, .15], d: [0, -1, .15], l: [.14, .08, .12], pit: -.12 }], [0, { r: [-.11, -.06, .2], d: [0, -1, .04], l: [.17, -.12, .06], pit: .2 }], [.5, { r: [-.11, -.06, .2], d: [0, -1, .04], l: [.17, -.12, .06], pit: .2 }], [1, { r: [-.15, -.06, .13], d: [0, -1, .06], l: LR }]),
    leap: k([-1, { r: [-.15, .02, .13], d: [0, -1, .15] }], [-.3, { r: [-.14, .16, .13], d: [0, -1, .1], l: [.17, .08, .1] }], [0, { r: [-.13, .02, .19], d: [0, -1, -.05], l: [.17, -.08, .09] }], [.2, { r: [-.12, .15, .2], d: [0, -1, -.25], l: [.17, -.08, .09] }], [.7, { r: [-.13, .13, .19], d: [0, -1, -.2], l: [.16, -.1, .08] }], [1, { r: [-.15, -.06, .13], d: [0, -1, .06], l: LR }]), spin: { r: [-.2, 0, .15], d: [-.85, 0, .5] }, channel: { r: [-.05, .02, .28], d: [0, .05, 1] },
  },
  // Búa và khiên
  hammer: {
    idle: { r: [-.16, -.18, .1], d: [-.25, .85, .45] }, run: { r: [-.17, -.14, .06], d: [-.15, .75, -.6] },
    swing: k([-1, { r: [-.16, .06, .05], d: [-.5, .85, 0], yaw: -.35 }], [-.3, { r: [-.17, .12, -.02], d: [-.6, .6, -.5], yaw: -.6 }], [0, { r: [-.04, -.05, .27], d: [.15, .05, 1], yaw: .4 }], [.35, { r: [.03, -.12, .2], d: [.85, -.25, .45], yaw: .55 }], [1, { r: [-.15, -.16, .12], d: [-.2, .85, .45] }]),
    slam: k([-1, { r: [-.14, .1, .1], d: [-.1, 1, 0] }], [-.3, { r: [-.13, .28, .02], d: [0, .6, -.8], pit: -.18 }], [0, { r: [-.06, -.14, .25], d: [0, -.45, .9], pit: .3 }], [.6, { r: [-.06, -.15, .25], d: [0, -.5, .87], pit: .3 }], [1, { r: [-.15, -.16, .12], d: [-.2, .85, .45] }]),
  },
  // Cung: tay trái giữ cung dựng đứng trước mặt.
  bow: { idle: { ld: [.25, .95, .2], l: [.15, -.2, .1] }, run: { ld: [.1, .85, .5], l: [.15, -.17, .1] }, shoot: { ld: [.12, 1, 0] } },
  // Kiếm và khiên của quái: để clip dẫn, chỉ sửa trục nắm.
  mobsword: { idle: { d: [.05, .3, .95] }, run: { d: [-.1, .75, .65] } },
};
for (const s of Object.values(HOLDS)) { s.dash ??= s.thrust; s.shoot ??= s.cast; s.swing ??= s.slash; s.charge ??= s.thrust; s.boom ??= s.raise; if (s !== HOLDS.bow && s !== HOLDS.mobsword) s.slam ??= s.throw; }
for (const s of [HOLDS.great, HOLDS.staff, HOLDS.sword, HOLDS.cane, HOLDS.xbow]) s.dodge = { d: [-.95, .1, .3] }; HOLDS.dual.dodge = { d: [-.95, .1, .3], ld: [.95, .1, .3] }; // lăn: vũ khí nằm ngang bên hông, không chọc sàn
HOLDS.sword.leap = HOLDS.sword.slam; HOLDS.dual.leap = HOLDS.dual.slam; HOLDS.great.slash2 = HOLDS.great.slam; for (const s of Object.values(HOLDS)) for (const i of [1, 2]) if (s['slash' + i]) s['swing' + i] = s['slash' + i];
HOLDS.xbow.swing = HOLDS.xbow.slash;
/** gắn độ dời hông vào từng mốc: lùi khi lấy đà, dồn tới và hạ xuống lúc chạm */
const weigh = (set: string, o: Record<string, V3[]>) => { for (const [a, l] of Object.entries(o)) (HOLDS[set][a] as Keys).forEach((q, i) => { if (l[i]) q[1].hip = l[i]; }); };
const O0: V3 = [0, 0, 0], STAB: V3[] = [[0, -.01, -.02], [0, -.03, -.05], [0, -.05, .06], [0, -.05, .055]], CHOP: V3[] = [O0, [0, 0, -.03], [0, -.055, .045], [0, -.06, .045]], LIFT: V3[] = [[0, -.05, 0], O0, [0, 0, .01]], CAST: V3[] = [[0, -.02, -.02], [0, -.035, .035], [0, -.035, .03]], CAST5: V3[] = [[0, -.01, -.01], [0, -.03, -.035], [0, -.04, .04], [0, -.04, .035]];
// hiệp sĩ và tư tế dùng chung bộ cầm với quái nên giữ bảng riêng
const G2 = -.095, ST2: Hold = { r: [-.15, -.05, .14], d: [0, .98, .2], l: LS };
HOLDS.knight = { ...HOLDS.great,
  slash: k([-1, { ...HOLDS.great.idle as Hold, yaw: -.05 }], [-.55, { two: G2, yaw: -.18, hip: [-.01, -.015, -.03] }], [-.3, { two: G2, yaw: -.25, hip: [-.015, -.025, -.045] }], [0, { two: G2, yaw: .12, hip: [.01, -.045, .05] }], [.35, { two: G2, yaw: .25, hip: [.02, -.05, .05] }], [1, { two: G2 }]),
  slash2: k([-1, { r: [-.08, .08, .15], d: [-.45, .88, .1], two: G2, yaw: -.2 }], [-.35, { r: [-.07, .22, .09], d: [-.6, .6, -.5], two: G2, yaw: -.25, pit: -.1, hip: [-.02, 0, -.04] }], [0, { r: [-.02, -.08, .25], d: [.1, -.12, .98], two: G2, yaw: .15, pit: .15, hip: [.01, -.05, .05] }], [.4, { r: [-.03, -.14, .22], d: [.45, -.42, .78], two: G2, yaw: .22, pit: .18, hip: [.02, -.055, .045] }], [1, { r: [-.05, -.17, .18], d: guard, two: G2 }]),
};
HOLDS.priestess = { ...HOLDS.staff,
  raise: k([-1, { r: [-.16, -.06, .15], d: [0, 1, .05], l: [.12, -.1, .16], pit: .1, hip: [0, -.05, -.01] }], [-.1, { r: [-.12, .24, .12], d: [-.05, 1, .02], l: [.2, .2, .06], pit: -.14, hip: O0 }], [.55, { r: [-.12, .26, .1], d: [-.05, 1, 0], l: [.24, .16, .02], pit: -.2 }], [1, { r: [-.16, -.05, .14], d: [0, 1, .05], l: LS }]),
  leap: k([-1, { r: [-.14, .02, .14], d: [-.1, .95, .3], l: LS }], [-.3, { r: [-.12, .18, .12], d: [-.1, 1, 0], l: [.18, .12, .08] }], [0, { r: [-.11, .02, .2], d: [0, 1, .15], l: [.17, -.06, .09] }], [.2, { r: [-.11, .13, .2], d: [0, 1, .3], l: [.17, -.06, .09] }], [.7, { r: [-.12, .1, .19], d: [0, 1, .25], l: [.16, -.08, .1] }], [1, ST2]),
};
weigh('great', { slash1: [O0, [.02, -.025, -.03], [0, -.045, .05], [-.02, -.05, .045]], slam: CHOP, thrust: STAB, raise: [[0, -.03, -.01], O0, O0], cast: CAST, throw: CAST5 });
weigh('staff', { slash: [O0, [-.01, -.02, -.02], [0, -.03, .06], [.01, -.03, .06]], slam: CHOP, thrust: STAB, cast: CAST5, throw: CAST5 });
weigh('sword', { slam: CHOP, thrust: STAB, cast: CAST5, throw: CAST5, raise: LIFT });
weigh('dual', { slam: [O0, [0, -.01, -.03], [0, -.07, .05], [0, -.075, .05]], thrust: STAB, cast: [[0, -.03, -.03], [0, -.055, .05], [0, -.05, .045]], throw: CAST5, raise: [[0, -.08, 0], [0, -.03, 0], [0, -.03, 0]] });
weigh('xbow', { throw: CAST5, cast: CAST, raise: LIFT });
weigh('cane', { slash: [O0, [0, -.02, -.03], [0, -.04, .045], [.01, -.04, .045]], thrust: STAB, slam: CHOP, cast: CAST, throw: CAST5, raise: [[0, -.06, -.01], [0, -.02, .01], [0, -.02, .01]], raise1: [[0, 0, -.01], [0, 0, -.02], [0, -.07, .03], [0, -.07, .03]] });

// ---- màn chọn nhân vật: stand = thế đứng (−1..1 là một vòng thở), intro = tay và vũ khí của màn diễn, mốc tính bằng GIÂY.
// Chân, hông, lưng do clip toàn thân lo (bảng PERF trong hall.ts); ở đây chỉ đặt vũ khí. Tay luôn ở phía của nó để khuỷu và cổ tay không vặn.
const show = (set: string, o: Record<string, Hold | Keys>) => Object.assign(HOLDS[set], o);
/** thở và dồn trọng tâm qua lại, để đứng yên mà không đơ */
const sway = (h: Hold, q = 1): Keys => { const m = (x: number, y: number, yaw: number, pit: number, z: number): Hold => ({ ...h, r: h.r && [h.r[0], h.r[1] + z, h.r[2]], l: h.l && [h.l[0], h.l[1] + z, h.l[2]], hip: [(h.hip?.[0] ?? 0) + x * q, (h.hip?.[1] ?? 0) + y, h.hip?.[2] ?? 0], yaw: (h.yaw ?? 0) + yaw * q, pit: (h.pit ?? 0) + pit }); return k([-1, h], [-.4, m(.022, -.008, .07, -.045, .012)], [.05, h], [.55, m(-.02, -.012, -.06, .02, -.006)], [1, h]); };
// Thiết Tang: rơi từ trên cao, đại kiếm giơ quá đầu, cắm xuống; rút kiếm, vung vòng, vác vai
const GO: Hold = { r: [-.05, .3, .03], d: [-.05, .55, -.83], two: G2 }, GP: Hold = { r: [-.13, -.17, .22], d: [-.5, -.5, .7], two: G2 }, GS: Hold = { r: [-.2, -.09, .15], d: [-.24, .94, -.24], l: [.17, -.2, .05], hip: [.03, -.012, 0], yaw: .1 };
show('knight', { stand: sway(GS), intro: k([0, { ...GO, d: [0, .9, -.4] }], [.32, GO], [.5, GP], [1.6, GP], [1.95, { r: [-.14, -.1, .24], d: [-.1, .3, .95], two: G2 }], [2.2, { r: [-.23, .0, .18], d: [-.8, .55, .25] }], [2.45, { ...GS, yaw: .25 }], [3.2, GS]) });
// Hỏa Tế: quỳ, cúi nhìn ngọn lửa trong tay; bốc lên khỏi mặt đất, dang tay bung lửa; hạ xuống
const FH: V3 = [.17, .02, .2], SG: Hold = { r: [-.19, -.02, .12], d: [-.12, 1, .05], l: FH, hip: [.02, -.005, 0] }, SK0: Hold = { r: [-.19, .02, .13], d: [-.12, 1, .08], l: [.2, -.07, .17] }, SU: Hold = { r: [-.26, .15, .04], d: [-.32, .94, -.05], l: [.27, .15, .05], pit: -.12 };
show('priestess', { stand: sway(SG), intro: k([0, SK0], [.75, { ...SK0, l: [.2, -.04, .18] }], [1.12, { r: [-.17, -.03, .17], d: [-.05, 1, .1], l: [.08, -.02, .22], pit: .2 }], [1.3, SU], [2.1, { ...SU, r: [-.27, .17, .02], l: [.28, .17, .03] }], [2.9, SG], [3.3, SG]) });
// Sương Kiếm: lướt vào chém ngang, xoay người chém vòng, đáp thấp rê kiếm; đứng dậy dựng kiếm trước mặt rồi phẩy xuống
const FS: Hold = { r: [-.2, -.24, .08], d: [-.42, -.5, .76], l: [.165, -.19, .06], hip: [.06, -.02, 0], yaw: -.1 }, FL: Hold = { r: [-.25, -.06, .1], d: [-.8, .1, .6], l: [.24, .03, .04] }, FV: Hold = { r: [-.1, .0, .2], d: [.02, 1, .02], l: [.13, -.19, .04] };
show('sword', { stand: sway(FS), intro: k([0, { r: [.02, .02, .22], d: [.9, .35, .1], l: [.18, -.06, .06] }], [.1, { r: [.02, .02, .22], d: [.9, .35, .1], l: [.18, -.06, .06] }], [.24, { r: [-.2, -.02, .2], d: [-.6, 0, .8], l: [.2, -.06, .06] }], [.36, { r: [-.24, .02, .06], d: [-.95, .1, .2], l: [.2, -.04, .08] }], [.55, { r: [-.12, .12, .16], d: [-.5, .85, .1], l: [.2, .02, .08] }], [.72, { r: [-.06, .02, .25], d: [.5, .2, .85], l: [.23, .02, .06] }], [.88, FL], [1.75, FL], [2.2, FV], [2.62, { ...FV, r: [-.1, .015, .19] }], [2.76, { r: [-.23, -.1, .13], d: [-.75, -.2, .63], l: [.18, -.14, .06] }], [3.2, FS]) });
// Lôi Khách: chớp từ trái, chớp từ phải, rồi bật lên giáng hai đao
const DS: Hold = { r: [-.21, -.22, .09], d: [-.45, -.4, .8], l: [.21, -.22, .09], ld: [.45, -.4, .8], hip: [0, -.02, 0] }, DB: Hold = { r: [-.2, -.12, .06], d: [-.55, .5, .67], l: [.2, -.12, .06], ld: [.55, .5, .67] }, DW: Hold = { r: [-.25, .0, .14], d: [-.8, .1, .6], l: [.25, 0, .14], ld: [.8, .1, .6] }, DU: Hold = { r: [-.16, .26, .02], d: [-.35, .75, -.55], l: [.16, .26, .02], ld: [.35, .75, -.55] }, DD: Hold = { r: [-.21, -.12, .2], d: [-.62, -.5, .6], l: [.21, -.12, .2], ld: [.62, -.5, .6] }, DX: Hold = { r: [-.07, -.1, .23], d: [.85, .5, .2], l: [.07, -.08, .26], ld: [-.85, .5, .2] };
show('dual', { stand: sway(DS), intro: k([0, DB], [.14, DB], [.28, DW], [.46, DW], [.5, DB], [.62, DB], [.76, DW], [.92, DU], [1.3, DU], [1.44, DD], [2.05, DD], [2.45, DX], [2.6, DX], [2.74, DW], [3.2, DS]) });
// Dạ Liệp: lăn vào, bật dậy chĩa thẳng nỏ vào ống kính, nín, bắn; đứng dậy vác nỏ, chạm vành mũ
const XS: Hold = { r: [-.16, -.03, .12], d: [-.14, .86, -.48], l: [.16, -.2, .04], hip: [-.03, -.01, 0] }, XR: Hold = { r: [-.09, -.08, .16], d: [.3, .3, .9], l: [.1, -.06, .18] }, XA: Hold = { r: [-.1, .02, .16], d: [-.04, .02, 1], l: [.0, .0, .24], two: .1 };
show('xbow', { stand: sway(XS), intro: k([0, XR], [.8, XR], [1.02, XA], [1.72, XA], [1.77, { r: [-.1, .06, .1], d: [-.03, .24, .97], l: [.0, .02, .2], two: .1, pit: -.12 }], [1.95, { ...XA, d: [-.03, .1, 1] }], [2.2, { ...XA, d: [-.03, .1, 1] }], [2.4, { r: [-.17, -.06, .16], d: [-.3, .6, .7], l: [.14, -.06, .2] }], [2.55, { r: [-.16, -.03, .14], d: [-.2, .85, .1], l: [.13, .02, .2] }], [2.75, { ...XS, l: [.075, .2, .16] }], [3.2, { ...XS, l: [.075, .21, .16] }], [3.7, XS]) });
// Dịch Sư: gõ gậy trong sương, chồm sát ống kính nghiêng đầu soi, rồi lùi lại khẽ cúi chào
const CN: Hold = { r: [-.17, -.12, .14], d: [-.04, -1, .06], l: LR, hip: [-.02, 0, 0] }, CU: Hold = { r: [-.17, .08, .18], d: [0, -1, .1], l: LR };
show('cane', { stand: sway(CN, .6), intro: k([0, CN], [.35, CU], [.5, CN], [.72, { ...CU, r: [-.17, .16, .18], pit: -.1 }], [.9, { r: [-.17, -.13, .19], d: [0, -1, .04], l: [.2, -.04, .1] }], [1.25, { r: [-.18, -.12, .18], d: [0, -1, .04], l: [.22, .0, .1] }], [1.6, { r: [-.2, -.06, .14], d: [-.08, -1, 0], l: [.14, .02, .26] }], [2.5, { r: [-.2, -.06, .14], d: [-.08, -1, 0], l: [.12, .04, .27] }], [2.95, { r: [-.21, -.05, .16], d: [-.14, -1, .04], l: [.03, -.07, .2], pit: .3 }], [3.3, { r: [-.21, -.05, .16], d: [-.14, -1, .04], l: [.03, -.07, .2], pit: .34 }], [3.8, CN]) });

// ---- trạng thái: d3 wd | ld3 wld | r3 wr | l3 wl | two wtwo | yaw pit | hông x y z
const N = 23, T = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N);
function pack(h: Hold, o: Float32Array) {
  o.fill(0); if (h.d) { o.set(h.d, 0); o[3] = 1; } if (h.ld) { o.set(h.ld, 4); o[7] = 1; } if (h.r) { o.set(h.r, 8); o[11] = 1; } if (h.l) { o.set(h.l, 12); o[15] = 1; }
  if (h.two !== undefined) { o[16] = h.two; o[17] = 1; } o[18] = h.yaw ?? 0; o[19] = h.pit ?? 0; if (h.hip) o.set(h.hip, 20);
}
/** nội suy; nhóm có trọng số 0 lấy giá trị của bên kia để không kéo tay về gốc */
function mix(a: Float32Array, b: Float32Array, k: number, o: Float32Array) {
  for (const [s, n] of [[0, 3], [4, 3], [8, 3], [12, 3], [16, 1]]) { const w = s + n, wa = a[w], wb = b[w]; for (let i = s; i < w; i++) o[i] = wa < .001 ? b[i] : wb < .001 ? a[i] : a[i] + (b[i] - a[i]) * k; o[w] = wa + (wb - wa) * k; }
  for (let i = 18; i < N; i++) o[i] = a[i] + (b[i] - a[i]) * k;
}
const ease = (x: number) => x * x * (3 - 2 * x);

/** Nhịp thở và dồn trọng tâm chồng lên mọi tư thế, để không lúc nào đứng chết. Cộng vào bản sao dùng cho khung này. */
export function live(s: Float32Array, t: number, k: number, ground: number) {
  const b = Math.sin(t * 3.3), c = Math.sin(t * 3.3 - .7), w = Math.sin(t * 1.25), w2 = Math.sin(t * 1.25 - .5);
  s[18] += w2 * .05 * k; s[19] += (b * .045 + .01) * k; s[9] += c * .009 * k; s[13] += c * .008 * k; s[8] += w2 * .005 * k; s[12] += w2 * .005 * k; s[20] += w * .016 * k * ground; s[21] += (b * .006 - .006) * k * ground;
}
export class Holder {
  /** trạng thái đã làm mượt, chưa cộng nhịp thở */ private c = new Float32Array(N);
  s = new Float32Array(N); m = new Float32Array(N); fresh = true;
  /** s: −1..1 quanh điểm chạm; rate: tốc độ bám (lớn khi ra đòn); soft: bám hai bậc, khởi động êm (màn chọn nhân vật) */
  update(set: string, key: string, s: number, dt: number, rate: number, soft = false) {
    if (soft && !this.fresh) this.s.set(this.c); const e = HOLDS[set]?.[key];
    if (!e) T.fill(0);
    else if (!Array.isArray(e)) pack(e, T);
    else { let i = 0; while (i < e.length - 2 && s > e[i + 1][0]) i++; const [t0, h0] = e[i], [t1, h1] = e[i + 1], q = Math.min(1, Math.max(0, (s - t0) / (t1 - t0))); pack(h0, A); pack(h1, B); mix(A, B, t1 === 0 ? q * q : key === 'intro' ? ease(q) * .35 + q * .65 /* đi xuyên qua mốc, không dừng ở từng mốc */ : ease(q), T); /* vào điểm chạm thì tăng tốc, không hãm */ }
    if (this.fresh) { this.s.set(T); this.m.set(T); this.c.set(T); this.fresh = false; return; }
    if (soft) { const q = 1 - Math.exp(-dt * rate * 1.8); A.set(this.m); mix(A, T, q, this.m); for (const i of [0, 4]) { const n = Math.hypot(this.m[i], this.m[i + 1], this.m[i + 2]); if (this.m[i + 3] > .5 && n < .75) this.m[i + 2] += .75 - n; } /* mũi đổi chiều thì vòng ra trước mặt, không xuyên người */ A.set(this.s); mix(A, this.m, q, this.s); if (T[17] < .01) { const z = Math.exp(-dt * 14); this.m[17] *= z; this.s[17] *= z; } /* tay trái buông cán trước khi vũ khí đi chỗ khác */ } else { A.set(this.s); mix(A, T, 1 - Math.exp(-dt * rate), this.s); this.m.set(this.s); } this.c.set(this.s);
  }
}

const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), H = new THREE.Quaternion(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
const S = new THREE.Vector3(), E = new THREE.Vector3(), W = new THREE.Vector3(), G = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3(), a3 = new THREE.Vector3(), b1 = new THREE.Vector3(), b2 = new THREE.Vector3(), b3 = new THREE.Vector3(), F = new THREE.Vector3(), D = new THREE.Vector3(), C = new THREE.Vector3(), O = new THREE.Vector3();
const gv = (p: ArrayLike<number>, i: number, o: THREE.Vector3) => o.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]), gq = (p: ArrayLike<number>, i: number, o: THREE.Quaternion) => o.set(p[i * 4], p[i * 4 + 1], p[i * 4 + 2], p[i * 4 + 3]);

/** IK hai đốt: đưa cổ tay tới G, khuỷu chúc xuống và ra ngoài. */
function arm(p: Pose, sd: '_l' | '_r', w: number) {
  if (w < .004) return; const I = p.m.idx, u = I['upperarm' + sd], l = I['lowerarm' + sd], h = I['hand' + sd], R = p.m.rest, P = p.pos, X = p.rot;
  gv(P, u, S); gv(P, l, E); gv(P, h, W); const L1 = gv(R, l, a1).distanceTo(gv(R, u, a2)), L2 = gv(R, h, a1).distanceTo(gv(R, l, a2));
  G.lerpVectors(W, G, w); D.subVectors(G, S); const dist = Math.min(D.length(), (L1 + L2) * .985), d = Math.max(dist, Math.abs(L1 - L2) * 1.05 + .01); D.normalize(); G.copy(S).addScaledVector(D, d);
  F.subVectors(E, S).normalize().multiplyScalar(.6); F.x += sd === '_l' ? .45 : -.45; F.y -= .8; F.z -= .2; F.addScaledVector(D, -F.dot(D)).normalize();
  const c = Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), n = Math.sqrt(1 - c * c);
  C.copy(S).addScaledVector(D, L1 * c).addScaledVector(F, L1 * n);
  Q.setFromUnitVectors(a1.subVectors(E, S).normalize(), a2.subVectors(C, S).normalize()); gq(X, u, H).premultiply(Q); X.set([H.x, H.y, H.z, H.w], u * 4);
  Q.setFromUnitVectors(a1.subVectors(W, E).normalize(), a2.subVectors(G, C).normalize()); gq(X, l, H).premultiply(Q); X.set([H.x, H.y, H.z, H.w], l * 4); gq(X, h, H).premultiply(Q); X.set([H.x, H.y, H.z, H.w], h * 4);
  P.set([C.x, C.y, C.z], l * 3); P.set([G.x, G.y, G.z], h * 3);
}
/** Dời hông mà bàn chân đứng yên: cả thân trên đi theo, đùi và ống chân gập lại bằng IK. Gọi sau p.solve(), trước applyHold(). */
const LEG = new WeakMap<object, Int8Array>(), HD = new THREE.Vector3();
export function brace(p: Pose, x: number, y: number, z: number) {
  if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 5e-4) return; const m = p.m, I = m.idx, P = p.pos, X = p.rot, R = m.rest; let lg = LEG.get(m);
  if (!lg) { lg = new Int8Array(m.nb); for (let i = 0; i < m.nb; i++) { const n = m.names[i], q = m.parent[i]; lg[i] = /^(thigh|calf|foot)/.test(n) || q >= 0 && lg[q] ? 1 : 0; } LEG.set(m, lg); }
  // chân không với tới thì hạ hông thêm cho tới (như khi xoạc chân), bàn chân không nhấc
  HD.set(x, y, z); for (const s of ['_l', '_r']) { const u = I['thigh' + s], c = I['calf' + s], f = I['foot' + s], L = (gv(R, c, a1).distanceTo(gv(R, u, a2)) + gv(R, f, a3).distanceTo(a1)) * .995; gv(P, u, S); gv(P, f, W); const d0 = S.distanceTo(W), lim = Math.max(L, d0); const hx = S.x + HD.x - W.x, hz = S.z + HD.z - W.z, hh = Math.min(Math.hypot(hx, hz), lim * .98); HD.y = Math.min(HD.y, W.y + Math.sqrt(lim * lim - hh * hh) - S.y); }
  for (let i = 0; i < m.nb; i++) if (!lg[i]) { P[i * 3] += HD.x; P[i * 3 + 1] += HD.y; P[i * 3 + 2] += HD.z; }
  for (const s of ['_l', '_r']) { const u = I['thigh' + s], c = I['calf' + s], f = I['foot' + s]; gv(P, u, S); gv(P, c, E); gv(P, f, W); const L1 = S.distanceTo(E), L2 = E.distanceTo(W); G.copy(S).add(HD); D.subVectors(W, G); const d = Math.min(L1 + L2 - 1e-4, D.length()); D.normalize();
    F.subVectors(E, S).addScaledVector(D, -F.subVectors(E, S).dot(D)); if (F.length() < .03) { F.set(0, 0, 1).applyQuaternion(gq(X, f, H)); F.y = 0; F.addScaledVector(D, -F.dot(D)); } F.normalize();
    const co = Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))); C.copy(G).addScaledVector(D, L1 * co).addScaledVector(F, L1 * Math.sqrt(1 - co * co));
    Q.setFromUnitVectors(a1.subVectors(E, S).normalize(), a2.subVectors(C, G).normalize()); gq(X, u, H).premultiply(Q); X.set([H.x, H.y, H.z, H.w], u * 4);
    Q.setFromUnitVectors(a1.subVectors(W, E).normalize(), a2.subVectors(W, C).normalize()); gq(X, c, H).premultiply(Q); X.set([H.x, H.y, H.z, H.w], c * 4);
    P.set([G.x, G.y, G.z], u * 3); P.set([C.x, C.y, C.z], c * 3); }
}
/** Chụp cánh tay trước khi bẻ rồi hòa lại theo trọng số: khuỷu và cổ tay trượt dần vào thế cầm, không nhảy. */
const SN = new Float32Array(12);
function grab(p: Pose, sd: '_l' | '_r') { const I = p.m.idx, X = p.rot; [I['upperarm' + sd], I['lowerarm' + sd], I['hand' + sd]].forEach((b, i) => { for (let q = 0; q < 4; q++) SN[i * 4 + q] = X[b * 4 + q]; }); }
function blend(p: Pose, sd: '_l' | '_r', w: number) {
  if (w > .996) return; const I = p.m.idx, X = p.rot, P = p.pos, R = p.m.rest, B = [I['upperarm' + sd], I['lowerarm' + sd], I['hand' + sd]]; w = w * w * (3 - 2 * w);
  B.forEach((b, i) => { Q.set(SN[i * 4], SN[i * 4 + 1], SN[i * 4 + 2], SN[i * 4 + 3]); gq(X, b, H); Q.slerp(H, w); X.set([Q.x, Q.y, Q.z, Q.w], b * 4); });
  for (let i = 1; i < 3; i++) { gv(R, B[i], a1).sub(gv(R, B[i - 1], a2)).applyQuaternion(gq(X, B[i - 1], H)).add(gv(P, B[i - 1], a3)); P.set([a1.x, a1.y, a1.z], B[i] * 3); }
}
/** Xoay bàn tay để trục vũ khí trùng hướng D, các ngón ôm theo cẳng tay (hoặc mặt trên hướng lên). Vặn được san nửa sang cẳng tay. */
function wrist(p: Pose, sd: '_l' | '_r', tip: V3, up: V3 | undefined, dir: THREE.Vector3) {
  const I = p.m.idx, l = I['lowerarm' + sd], h = I['hand' + sd], R = p.m.rest, P = p.pos, X = p.rot; gq(X, h, H);
  gv(P, h, F).sub(gv(P, l, a1)).normalize(); a1.fromArray(tip).normalize(); if (up) { a2.fromArray(up); b2.set(0, 1, -2 * dir.y); } else { gv(R, h, a2).sub(gv(R, l, a3)).normalize(); b2.copy(F); }
  a2.addScaledVector(a1, -a2.dot(a1)).normalize(); b1.copy(dir).normalize(); b2.addScaledVector(b1, -b2.dot(b1)); const n = b2.length();
  if (n < .45) { a3.copy(a2).applyQuaternion(H); a3.addScaledVector(b1, -a3.dot(b1)).normalize(); b2.addScaledVector(a3, .45 - n); } b2.normalize();
  M1.makeBasis(a1, a2, a3.crossVectors(a1, a2)); M2.makeBasis(b1, b2, b3.crossVectors(b1, b2)); Q.setFromRotationMatrix(M2.multiply(M1.transpose()));
  Q2.copy(H).invert().premultiply(Q); if (Q2.w < 0) Q2.set(-Q2.x, -Q2.y, -Q2.z, -Q2.w); const s = Q2.x * F.x + Q2.y * F.y + Q2.z * F.z, tw = Math.atan2(s, Q2.w); /* nửa góc vặn quanh cẳng tay */
  Q2.setFromAxisAngle(F, Math.max(-1.2, Math.min(1.2, tw))); gq(X, l, H).premultiply(Q2); X.set([H.x, H.y, H.z, H.w], l * 4); X.set([Q.x, Q.y, Q.z, Q.w], h * 4);
}
/** hướng lưỡi mà clip gốc định cầm: ngón cái ở tư thế chữ T, hơi ngả theo ngón tay */
const thumb = (p: Pose, sd: '_l' | '_r', o: THREE.Vector3) => { const i = p.m.idx['hand' + sd]; gq(p.q, i, H); return o.set(sd === '_l' ? .22 : -.22, 0, .975).applyQuaternion(H); };

/** quay đều hướng a về b theo tỉ lệ w; nội suy thẳng sẽ lật đột ngột khi hai hướng gần ngược nhau */
function swingTo(a: THREE.Vector3, b: THREE.Vector3, w: number) { a.normalize(); if (a.dot(b) < -.98) { a.x += .2; a.normalize(); } a2.crossVectors(a, b); const l = a2.length(); if (l < 1e-5) return; a.applyAxisAngle(a2.divideScalar(l), Math.atan2(l, a.dot(b)) * Math.min(1, w)); }

/** Gọi sau p.solve(). */
export function applyHold(p: Pose, g: Grip, v: Float32Array) {
  const I = p.m.idx, c = I.spine_03, P = p.pos; gv(P, c, O); const fused = g.tip[0] || g.tip[1] || g.tip[2];
  if (v[11] > .004) { G.set(O.x + v[8], O.y + v[9], O.z + v[10]); grab(p, '_r'); arm(p, '_r', 1); blend(p, '_r', v[11]); }
  const dir = C2; thumb(p, '_r', dir); if (v[3] > 0) { b1.set(v[0], v[1], v[2]).normalize(); swingTo(dir, b1, v[3]); }
  if (fused) { wrist(p, '_r', g.tip, g.up, dir); if (g.ext && v[3] > .5) floor(p, '_r', g, g.tip, g.at ?? PALM, dir); }
  // tay trái
  gv(P, c, O); const wl = v[15]; if (wl > .004) { G.set(O.x + v[12], O.y + v[13], O.z + v[14]); grab(p, '_l'); arm(p, '_l', 1); blend(p, '_l', wl); }
  if (v[17] > .004) { // nắm cán: điểm trên trục vũ khí trùng lòng bàn tay
    shaft(p, g, C3); const h = I.hand_l, l = I.lowerarm_l, u = I.upperarm_l; gv(P, u, S);
    // với không tới thì trượt tay dọc cán; chuôi kiếm ngắn nên chỉ trượt trong lòng chuôi
    const reach = (gv(p.m.rest, l, a1).distanceTo(gv(p.m.rest, u, a2)) + gv(p.m.rest, h, a3).distanceTo(a1)) * .985 + .02, t0 = a2.subVectors(S, C3).dot(dir), perp = Math.sqrt(Math.max(0, a2.lengthSq() - t0 * t0)), room = Math.sqrt(Math.max(0, reach * reach - perp * perp));
    const sg = Math.sign(v[16]), sl = g.set === 'great' ? ease(Math.min(1, Math.max(0, (perp / reach - .8) / .2))) : 0 /* gần hết tầm thì trượt dần, không nhảy */, t1 = t0 + Math.max(-room, Math.min(room, (v[16] - t0) * (1 - sl))), t = g.set === 'great' ? Math.max(-.13, Math.min(-.06, t1)) : sg * Math.max(.07, sg * t1);
    C3.addScaledVector(dir, t); a1.subVectors(C3, S); const w = (p.grip += (v[17] * (1 - Math.min(1, Math.max(0, (a1.length() / reach - 1.08) / .3))) - p.grip) * p.ease), at = g.atL ?? PALM;
    gv(p.m.rest, h, a1).sub(gv(p.m.rest, l, a2)).normalize(); const th = g.thL ?? thumbRest(a1); thumb(p, '_l', a3); C5.copy(dir); if (a3.dot(dir) < 0 && g.set === 'xbow') C5.negate(); grab(p, '_l');
    // bàn tay xoay thì lòng bàn tay dời theo, nên dò ít nhất ba vòng, còn lệch quá 1 cm thì dò tiếp
    for (let i = 0; i < 16; i++) { gq(p.rot, h, H); b2.fromArray(at).applyQuaternion(H).negate(); if (i < 3) C6.copy(b2); else C6.lerp(b2, .5); /* hãm lại, nếu không sẽ nhảy qua lại giữa hai nghiệm */ G.copy(C6).add(C3); arm(p, '_l', 1); if (!g.tipL) wrist(p, '_l', th, undefined, C5); if (i > 1 && palmL(p, g, b3).distanceToSquared(C3) < 1e-4) break; } blend(p, '_l', w);
  }
  else p.grip = 0;
  if (g.tipL) { thumb(p, '_l', C4); if (v[7] > 0) { b1.set(v[4], v[5], v[6]).normalize(); swingTo(C4, b1, v[7]); } wrist(p, '_l', g.tipL, undefined, C4); if (g.ext && v[7] > .5) floor(p, '_l', g, g.tipL, g.atL ?? PALM, C4); }
}
// ---- Cánh tay đúng giải phẫu (màn chọn nhân vật): khuỷu là bản lề, sấp ngửa chia đôi cho cẳng tay và cổ tay, khớp nào cũng có giới hạn.
// Tìm góc xoay khuỷu quanh trục vai–cổ tay sao cho cổ tay ít phải bẻ nhất; vẫn quá tầm thì vũ khí lệch hướng, xương không vặn.
export interface Nat { /** góc ba khớp mỗi tay ở khung trước, tính theo khớp cha */ j: Float32Array; r: number; l: number; ok: boolean; /** độ lệch của vũ khí so với hướng muốn, để soi */ off: number }
export const nat = (): Nat => ({ j: new Float32Array(24), r: 0, l: 0, ok: false, off: 0 });
const TWIST = 1.35, SWING = .85, n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), n3 = new THREE.Vector3(), n4 = new THREE.Vector3(), n5 = new THREE.Vector3(), nS = new THREE.Vector3(), nW = new THREE.Vector3(), nD = new THREE.Vector3(), nF = new THREE.Vector3(), nC = new THREE.Vector3(), nA = new THREE.Vector3(), nB = new THREE.Vector3(), nN = new THREE.Vector3(), nL = new THREE.Vector3(), a0 = new THREE.Vector3(), b0 = new THREE.Vector3(), c0 = new THREE.Vector3(), f0 = new THREE.Vector3(), qU = new THREE.Quaternion(), qL = new THREE.Quaternion(), qH = new THREE.Quaternion(), qC = new THREE.Quaternion(), qT = new THREE.Quaternion(), qS = new THREE.Quaternion(), qX = new THREE.Quaternion(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
/** phép xoay đưa cặp trục (x0, n0) về (x, n) */
const frame = (x0: THREE.Vector3, m0: THREE.Vector3, x: THREE.Vector3, m: THREE.Vector3, o: THREE.Quaternion) => { n1.copy(m0).addScaledVector(x0, -m0.dot(x0)).normalize(); n2.crossVectors(x0, n1); mA.makeBasis(x0, n1, n2); n3.copy(m).addScaledVector(x, -m.dot(x)).normalize(); n4.crossVectors(x, n3); mB.makeBasis(x, n3, n4); return o.setFromRotationMatrix(mB.multiply(mA.transpose())); };
/** tách góc vặn quanh trục ax khỏi q (q = lệch · vặn) */
const twistOf = (q: THREE.Quaternion, ax: THREE.Vector3) => { const s = q.x * ax.x + q.y * ax.y + q.z * ax.z; let t = 2 * Math.atan2(s, q.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; return t; };
/** Đặt một tay: cổ tay tới w; thumb là hướng cán (ngón út tới ngón cái) hoặc null khi tay thả lỏng. Trả về góc khuỷu. */
function limb(p: Pose, sd: '_l' | '_r', w: THREE.Vector3, tip: V3, dir: THREE.Vector3 | null, prev: number, dt: number, fresh: boolean): number {
  const I = p.m.idx, u = I['upperarm' + sd], l = I['lowerarm' + sd], h = I['hand' + sd], R = p.m.rest, P = p.pos, X = p.rot, sx = sd === '_l' ? 1 : -1; gv(P, u, nS); gq(X, I.spine_03, qC);
  a0.copy(gv(R, l, n1)).sub(gv(R, u, n2)); const L1 = a0.length(); a0.divideScalar(L1); f0.copy(gv(R, h, n1)).sub(gv(R, l, n2)); const L2 = f0.length(); f0.divideScalar(L2); b0.set(0, 0, 1).addScaledVector(a0, -a0.z).normalize(); c0.crossVectors(a0, b0); // trục bản lề lúc nghỉ: gập khuỷu đưa cẳng tay ra trước
  nD.subVectors(w, nS); const d = Math.min((L1 + L2) * .975, Math.max(Math.abs(L1 - L2) + .06, nD.length())); nD.normalize(); nW.copy(nS).addScaledVector(nD, d); const c = Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), s = Math.sqrt(1 - c * c);
  nF.set(sx * .55, -.85, -.35); nF.addScaledVector(nD, -nF.dot(nD)); if (nF.lengthSq() < .01) nF.set(sx, 0, -.3).addScaledVector(nD, -sx * nD.x + .3 * nD.z); nF.normalize(); const tp = n5.fromArray(tip).normalize().clone();
  const place = (f: number) => { nB.copy(nF).applyAxisAngle(nD, f); nC.copy(nS).addScaledVector(nD, L1 * c).addScaledVector(nB, L1 * s); nA.subVectors(nC, nS).normalize(); nN.copy(nD).addScaledVector(nA, -nD.dot(nA)).normalize(); nN.crossVectors(nA, n1.copy(nN)).normalize(); frame(a0, c0, nA, nN, qU); nL.subVectors(nW, nC).normalize(); frame(f0, c0, nL, nN, qL); };
  let tw = 0, sw = 0; const grasp = () => { if (!dir) { tw = 0; sw = 0; qS.identity(); return; } n1.copy(tp).applyQuaternion(qL); qT.setFromUnitVectors(n1, dir); qH.copy(qT).multiply(qL); qX.copy(qL).invert().multiply(qH); if (qX.w < 0) qX.set(-qX.x, -qX.y, -qX.z, -qX.w); tw = twistOf(qX, f0); qT.setFromAxisAngle(f0, tw); qS.copy(qX).multiply(qT.invert()); if (qS.w < 0) qS.set(-qS.x, -qS.y, -qS.z, -qS.w); sw = 2 * Math.acos(Math.min(1, qS.w)); };
  let best = prev, bc = 1e9; for (let i = -13; i <= 13; i++) { const f = i * .15; place(f); grasp(); qT.copy(qC).invert().multiply(qU); if (qT.w < 0) qT.set(-qT.x, -qT.y, -qT.z, -qT.w); const st = Math.abs(twistOf(qT, a0)); n1.copy(nC).sub(gv(P, I.spine_03, n2)).applyQuaternion(qS2.copy(qC).invert()); const ins = Math.max(0, .115 - n1.x * sx) /* khuỷu lấn vào sườn */, up = Math.max(0, nC.y - nS.y - .02);
    const cost = Math.max(0, sw - .5) ** 2 * 14 + sw * sw * .8 + Math.max(0, Math.abs(tw) - 1) ** 2 * 10 + tw * tw * .35 + Math.max(0, st - 1.1) ** 2 * 8 + ins * ins * 160 + up * up * 30 + f * f * .22 + (fresh ? 0 : (f - prev) ** 2 * .5); if (cost < bc) { bc = cost; best = f; } }
  const f = fresh ? best : prev + (best - prev) * (1 - Math.exp(-dt * 16)); place(f); grasp(); tw = Math.max(-TWIST, Math.min(TWIST, tw)); if (sw > SWING) qS.slerp(qX.identity(), 1 - SWING / sw);
  // hướng tay = cẳng tay · lệch · vặn; nửa góc vặn san cho cẳng tay
  qT.setFromAxisAngle(f0, tw); if (dir) qH.copy(qL).multiply(qS).multiply(qT); else qH.copy(qL).multiply(qT.setFromAxisAngle(f0, 0)); qX.setFromAxisAngle(f0, tw * .5); qL.multiply(qX);
  X.set([qU.x, qU.y, qU.z, qU.w], u * 4); X.set([qL.x, qL.y, qL.z, qL.w], l * 4); X.set([qH.x, qH.y, qH.z, qH.w], h * 4); P.set([nC.x, nC.y, nC.z], l * 3); P.set([nW.x, nW.y, nW.z], h * 3); return f;
}
const qS2 = new THREE.Quaternion(), qP = new THREE.Quaternion(), qD = new THREE.Quaternion(), qV = new THREE.Quaternion(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3(), T3 = new THREE.Vector3(), T4 = new THREE.Vector3(), T5 = new THREE.Vector3(), THUMB: V3 = [0, .12, .99];
/** không chọc vũ khí xuống đất: ngả nó lên cho mũi vừa chạm mặt sàn */
const skim = (w: THREE.Vector3, d: THREE.Vector3, g: Grip) => { if (!g.ext) return; const L = d.y < 0 ? g.ext[0] : g.ext[1], y = Math.max(.01, w.y - .012); if (Math.abs(d.y) * L <= y) return; const ny = Math.sign(d.y) * y / L, k = Math.sqrt(1 - ny * ny) / Math.max(.02, Math.hypot(d.x, d.z)); d.set(d.x * k, ny, d.z * k).normalize(); };
/** Giới hạn tốc độ xoay của vai, khuỷu, cổ tay (độ mỗi giây) rồi dựng lại vị trí: tay luôn đi thành cung, không nhảy góc. */
const VMAX = [1050, 1250, 1500].map((x) => x * Math.PI / 180);
function pace(p: Pose, sd: '_l' | '_r', j: Float32Array, o: number, dt: number, fresh: boolean) {
  const I = p.m.idx, X = p.rot, P = p.pos, R = p.m.rest, B = [I['upperarm' + sd], I['lowerarm' + sd], I['hand' + sd]]; gq(X, I.spine_03, qC); /* cha: ngực, rồi từng đốt đã chỉnh */ const old = [0, 1, 2].map((i) => gq(X, B[i], new THREE.Quaternion())); let oldP = gq(X, I.spine_03, new THREE.Quaternion());
  for (let i = 0; i < 3; i++) { qT.copy(oldP).invert().multiply(old[i]); const k = o + i * 4; if (!fresh) { qX.set(j[k], j[k + 1], j[k + 2], j[k + 3]); const a = qX.angleTo(qT), m = VMAX[i] * Math.max(dt, .002); if (a > m) { qX.slerp(qT, m / a); qT.copy(qX); } } j[k] = qT.x; j[k + 1] = qT.y; j[k + 2] = qT.z; j[k + 3] = qT.w; oldP = old[i]; qC.multiply(qT).normalize(); X.set([qC.x, qC.y, qC.z, qC.w], B[i] * 4); if (i < 2) { n1.copy(gv(R, B[i + 1], n2)).sub(gv(R, B[i], n3)).applyQuaternion(qC).add(gv(P, B[i], n4)); P.set([n1.x, n1.y, n1.z], B[i + 1] * 3); } }
}
/** Như applyHold nhưng theo giải phẫu; gọi sau p.solve(). Mọi tư thế phải cho r, d; tay trái theo l, ld (hướng ngón cái khi tay không) hoặc two. */
export function applyNat(p: Pose, g: Grip, v: Float32Array, s: Nat, dt: number) {
  const I = p.m.idx, P = p.pos; gv(P, I.spine_03, O); const fresh = !s.ok; s.ok = true;
  // vị trí tay gắn vào lồng ngực; hướng vũ khí theo phía ngực quay tới, khi lộn nhào thì theo trọn thân
  gq(p.rot, I.spine_03, qP); T1.set(0, 0, 1).applyQuaternion(qP); T2.set(0, 1, 0).applyQuaternion(qP); const upr = ease(Math.min(1, Math.max(0, (T2.y - .05) / .4))); qD.setFromAxisAngle(T4.set(0, 1, 0), Math.atan2(T1.x, T1.z)); qV.copy(qP).slerp(qD, upr);
  T1.copy(O).add(T2.set(v[8], v[9], v[10]).applyQuaternion(qP)); T3.set(v[0], v[1], v[2]).normalize().applyQuaternion(qV); skim(T1, T3, g); s.r = limb(p, '_r', T1, g.tip, T3, s.r, dt, fresh); pace(p, '_r', s.j, 0, dt, fresh); gq(p.rot, I.hand_r, H); T4.fromArray(g.tip).normalize().applyQuaternion(H); s.off = Math.max(0, T4.angleTo(T3));
  T1.copy(O).add(T2.set(v[12], v[13], v[14]).applyQuaternion(qP)); const wl = Math.min(1, v[17]) * Math.min(1, v[17]) * (3 - 2 * Math.min(1, v[17])); const free = v[7] > .02 ? T3.set(v[4], v[5], v[6]).normalize().applyQuaternion(qV) : null;
  if (v[17] > .004) { // nắm cán: lòng bàn tay trái đặt lên trục thật của vũ khí
    shaft(p, g, T5).addScaledVector(T4, v[16]); const at = g.atL ?? PALM; let dir: THREE.Vector3 = new THREE.Vector3().copy(T4); if (g.set === 'xbow') dir.negate(); if (free && wl < 1) dir.lerp(free, 1 - wl).normalize(); const w0 = T1.clone(), W1 = new THREE.Vector3(); gq(p.rot, I.hand_r, H); let f = s.l; W1.copy(T5).sub(T2.fromArray(at).applyQuaternion(H)); for (let i = 0; i < 3; i++) { T1.copy(w0).lerp(W1, wl); f = limb(p, '_l', T1, THUMB, dir, s.l, i ? 0 : dt, fresh && !i); s.l = f; gq(p.rot, I.hand_l, H); W1.copy(T5).sub(T2.fromArray(at).applyQuaternion(H)); } pace(p, '_l', s.j, 12, dt, fresh); return;
  }
  if (g.tipL && free) skim(T1, free, g); s.l = limb(p, '_l', T1, g.tipL ?? THUMB, free, s.l, dt, fresh); pace(p, '_l', s.j, 12, dt, fresh);
}
/** Lưng, cổ và đầu không gập quá tầm: mỗi đốt chỉ lệch đốt dưới một góc. Gọi trước p.solve(). */
const CHAIN: [string, string, number][] = [['pelvis', 'spine_02', .5], ['spine_02', 'spine_03', .42], ['spine_03', 'neck_01', .62], ['neck_01', 'head', .62]];
export function spine(p: Pose) { const I = p.m.idx, q = p.q; for (const [a, b, m] of CHAIN) { const i = I[a], j = I[b]; if (i === undefined || j === undefined) continue; gq(q, i, qC); gq(q, j, qT); qX.copy(qC).invert().multiply(qT); if (qX.w < 0) qX.set(-qX.x, -qX.y, -qX.z, -qX.w); const an = 2 * Math.acos(Math.min(1, qX.w)); if (an <= m * .7) continue; const lim = m * .7 + m * .3 * Math.tanh((an - m * .7) / (m * .3)); /* tiến êm tới giới hạn */ qT.identity().slerp(qX, lim / an).premultiply(qC); q.set([qT.x, qT.y, qT.z, qT.w], j * 4); } }
/** Mũi hay đuôi vũ khí chọc xuống đất: nhấc tay lên, còn thiếu thì ngả vũ khí cho nằm trên mặt đất. */
function floor(p: Pose, sd: '_l' | '_r', g: Grip, tip: V3, at: V3, dir: THREE.Vector3) {
  const h = p.m.idx['hand' + sd], [e0, e1] = g.ext!, low = () => { gq(p.rot, h, H); return gv(p.pos, h, a1).y + b3.fromArray(at).applyQuaternion(H).y; }; let y = low(); const L = dir.y < 0 ? e0 : e1, d = Math.abs(dir.y) * L - y; if (d <= .004) return;
  gv(p.pos, h, G); G.y += Math.min(.16, d); arm(p, sd, 1); wrist(p, sd, tip, g.up, dir); y = Math.max(.02, low()); if (Math.abs(dir.y) * L > y + .004) { const s = Math.sign(dir.y), ny = Math.min(.98, y / L), f = Math.hypot(dir.x, dir.z); if (f < .05) { dir.z = 1; dir.x = 0; } const k = Math.sqrt(1 - ny * ny) / Math.hypot(dir.x, dir.z); dir.set(dir.x * k, s * ny, dir.z * k); wrist(p, sd, tip, g.up, dir); }
}
const PALM: V3 = [0, -.045, 0], C5 = new THREE.Vector3(), C6 = new THREE.Vector3();
const C2 = new THREE.Vector3(), C3 = new THREE.Vector3(), C4 = new THREE.Vector3(), TR: V3 = [0, 0, 1];
const thumbRest = (f: THREE.Vector3): V3 => { /* trục nắm của tay trái không vũ khí: hướng trước, vuông góc cẳng tay */ b1.set(0, 0, 1).addScaledVector(f, -f.z).normalize(); TR[0] = b1.x; TR[1] = b1.y; TR[2] = b1.z; return TR; };
/** điểm nắm (tâm lòng bàn tay phải trên trục vũ khí) trong hệ mô hình */
export function shaft(p: Pose, g: Grip, o: THREE.Vector3) { const i = p.m.idx.hand_r; gq(p.rot, i, H); return o.fromArray(g.at ?? [0, -.045, 0]).applyQuaternion(H).add(gv(p.pos, i, a1)); }
/** tâm lòng bàn tay trái */
export function palmL(p: Pose, g: Grip, o: THREE.Vector3) { const i = p.m.idx.hand_l; gq(p.rot, i, H); return o.fromArray(g.atL ?? PALM).applyQuaternion(H).add(gv(p.pos, i, a1)); }

// ── Bàn tay của sáu lớp tự dựng ──
// Tệp mô hình cuộn ngón bằng một hộp chung cho mọi bàn tay: phần ngón ngoài hộp đứng yên nên bị kéo thành thanh dài xuyên qua cán.
// Khi nạp: tính ngược để lấy lại ngón duỗi tự nhiên, rồi cuộn cả ngón quanh đúng trục và độ to của cán. Không đụng tới tệp mô hình.
/** giữa bàn tay theo chiều trước sau [trái, phải]; tâm cán cách giữa bàn tay về phía lòng [trái, phải]; bán kính cán; ranh ngón cái: u > a + b·s khi s < c; gốc và đầu ngón cái (s, u); tay trái và phải có nắm không (0 là để ngón tự nhiên) */
interface Fist { z: [number, number]; u: [number, number]; r: number; th: [number, number, number]; tb: [number, number, number, number]; k: [number, number]; skin?: boolean }
export const FIST: Record<string, Fist> = {
  knight: { z: [.0137, .0122], u: [.032, .032], r: .019, th: [.022, .3, .02], tb: [-.03, .022, .011, .048], k: [1, 1] },
  priestess: { z: [.0144, .014], u: [.027, .027], r: .013, th: [.007, .35, .022], tb: [-.022, .012, .017, .021], k: [1, 1] },
  frost: { z: [.0136, .013], u: [.031, .031], r: .0155, th: [.027, .2, .028], tb: [-.012, .024, .025, .036], k: [1, 1], skin: true },
  storm: { z: [-.0009, -.0025], u: [.022, .022], r: .016, th: [.006, .6, .012], tb: [-.022, .012, .008, .028], k: [1, 1] },
  hunter: { z: [.011, .009], u: [.024, .024], r: .0145, th: [.018, 0, .018], tb: [-.018, .024, .014, .036], k: [1, 1] },
  plague: { z: [.0114, .0091], u: [.034, .034], r: .015, th: [.025, 0, .01], tb: [-.025, .028, .002, .05], k: [0, 1] },
};
/** tâm cán so với xương bàn tay ở thế nghỉ (cùng điểm mà ngón tay cuộn quanh) */
const PIV = .042, S0 = .006;
export function gripAt(el: ArrayLike<number>, ha: ArrayLike<number>, u: number): V3 { const x = ha[0] - el[0], y = ha[1] - el[1], l = Math.hypot(x, y), sd = Math.sign(ha[0]), dx = x / l, dy = y / l, s = PIV + S0; return [dx * s + sd * dy * u, dy * s - sd * dx * u, 0]; }
export function fixHands(geo: THREE.BufferGeometry, key: string, idx: Record<string, number>, rest: (n: string) => ArrayLike<number>) {
  const F = FIST[key]; if (!F || geo.userData.fist) return; geo.userData.fist = true;
  const A = geo.attributes.position, N = geo.attributes.normal, n = A.count, ix = geo.index!, P = new Float32Array(n * 3), NN = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { P[i * 3] = A.getX(i); P[i * 3 + 1] = A.getY(i); P[i * 3 + 2] = A.getZ(i); NN[i * 3] = N.getX(i); NN[i * 3 + 1] = N.getY(i); NN[i * 3 + 2] = N.getZ(i); }
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, si = new Float32Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) { si[i] = SI.getComponent(i >> 2, i & 3); sw[i] = SW.getComponent(i >> 2, i & 3); }
  const L = .05, R = L / 2, ca = Math.cos(2), sa = Math.sin(2), sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const side of [0, 1]) {
    const sf = side ? '_r' : '_l', sd = side ? -1 : 1, el = rest('lowerarm' + sf), ha = rest('hand' + sf), hb = idx['hand' + sf], l0 = Math.hypot(ha[0] - el[0], ha[1] - el[1]), dx = (ha[0] - el[0]) / l0, dy = (ha[1] - el[1]) / l0, nx = sd * dy, ny = -sd * dx, px = ha[0] + dx * PIV, py = ha[1] + dy * PIV, pz = F.z[side], rz = ha[2];
    const id = new Map<string, number>(), of = new Map<number, number>(), q: number[][] = []; // gộp các đỉnh trùng chỗ (đường nối ảnh)
    for (let i = 0; i < n; i++) { const x = P[i * 3] - px, y = P[i * 3 + 1] - py, t = P[i * 3 + 2] - pz, s = x * dx + y * dy, u = x * nx + y * ny; if (s < -.04 || s > .12 || Math.abs(u) > .075 || Math.abs(t) > .075) continue;
      let h = 0; for (let c = 0; c < 4; c++) if (si[i * 4 + c] === hb || si[i * 4 + c] === idx['lowerarm' + sf]) h += sw[i * 4 + c]; if (h < .4) continue;
      const k = `${Math.round(s * 2e5)},${Math.round(u * 2e5)},${Math.round(t * 2e5)}`; let g = id.get(k); if (g === undefined) { g = q.length; id.set(k, g); q.push([s, u, t]); } of.set(i, g); }
    const tri: number[] = [], nb: Set<number>[] = q.map(() => new Set()); for (let i = 0; i < ix.count; i += 3) { const a = of.get(ix.getX(i)), b = of.get(ix.getX(i + 1)), c = of.get(ix.getX(i + 2)); if (a === undefined || b === undefined || c === undefined) continue; tri.push(a, b, c); nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
    // 1. duỗi lại: mỗi đỉnh có vài chỗ gốc khả dĩ, chọn chỗ gần các đỉnh kề nhất
    const cand = q.map(([s, u, t]) => { const o: number[][] = [], wide = Math.abs(t) > .03005; if (wide || s <= 0 || s > L * 1.5 || Math.abs(u) > .035) o.push([s, u, t]); if (wide) return o;
      const r = Math.hypot(s, R - u), th = Math.atan2(s, R - u); if (th > 0 && th <= 2) o.push([th * R, R - r, t]); const t2 = Math.atan2(-s, u - R); if (t2 > 0 && t2 <= 2 && R + r <= .0352) o.push([t2 * R, R + r, t]);
      const x = s - R * sa, y = u - R * (1 - ca), ov = x * ca + y * sa, u0 = -x * sa + y * ca; if (ov > 0 && ov <= L * .5 + 1e-4 && Math.abs(u0) <= .0352) o.push([L + ov, u0, t]); return o.length ? o.filter((c) => c[1] >= -.0352 || c[0] === s) : [[s, u, t]]; });
    let cur = cand.map((c) => c.length === 1 ? c[0] : null); const done = (g: number) => cur[g] !== null, cost = (c: number[], g: number) => { let w = 0; for (const m of nb[g]) { const o = cur[m]; if (o) w += Math.sqrt(Math.hypot(c[0] - o[0], c[1] - o[1], c[2] - o[2])); } return w; };
    const pick = (g: number) => { let b = cand[g][0] ?? q[g], w = 1e9; for (const c of cand[g]) { const e = cost(c, g); if (e < w) { w = e; b = c; } } return b; };
    for (let it = 0; it < 40; it++) { let ch = 0; const nx_ = cur.slice(); for (let g = 0; g < q.length; g++) { if (cand[g].length === 1) continue; if (!done(g) && ![...nb[g]].some(done)) { continue; } const b = pick(g); if (b !== cur[g]) { nx_[g] = b; ch++; } } cur = nx_; if (!ch) break; }
    const S = cur.map((c, g) => c ?? cand[g][0] ?? q[g]);
    for (let it = 0; it < 3; it++) for (let g = 0; g < S.length; g++) { // đỉnh lạc: xa hầu hết đỉnh kề thì kéo về giữa chúng
      const m = [...nb[g]]; if (m.length < 3 || S[g][0] < 0) continue; const e = m.map((o) => Math.hypot(S[o][0] - S[g][0], S[o][1] - S[g][1], S[o][2] - S[g][2])).sort((a, b) => a - b); if (e[Math.floor(m.length * .34)] < .011) continue; const md = (j: number) => m.map((o) => S[o][j]).sort((a, b) => a - b)[m.length >> 1]; S[g] = [md(0), md(1), md(2)]; }
    // 2. cuộn quanh cán: trục giữa của ngón đo theo từng nấc
    const cu = F.u[side], [ta, tb, tc] = F.th, [bs, bu, es, eu] = F.tb, tl = Math.hypot(es - bs, eu - bu), ts = (es - bs) / tl, tu = (eu - bu) / tl;
    // ngón cái: theo đường ranh; Sương Kiếm có ngón cái nằm sát ngón trỏ nên lần theo da từ đầu ngón (găng nhiều mảnh rời thì không lần được)
    const far = new Float32Array(S.length).fill(9), tip = S.reduce((b, c, g) => c[0] < tc && c[1] > ta + tb * Math.max(0, c[0]) && c[2] > 0 && nb[g].size && (b < 0 || (c[0] - bs) * ts + (c[1] - bu) * tu > (S[b][0] - bs) * ts + (S[b][1] - bu) * tu) ? g : b, -1);
    if (F.skin && tip >= 0) { far[tip] = 0; const st = [tip]; while (st.length) { const g = st.shift()!; for (const m of nb[g]) { const d = far[g] + Math.hypot(S[m][0] - S[g][0], S[m][1] - S[g][1], S[m][2] - S[g][2]); if (d < far[m] - 1e-6 && d < tl * 1.1) { far[m] = d; st.push(m); } } } }
    const line0 = (c: number[]) => c[1] - ta - tb * Math.max(0, c[0]), thumb = (g: number) => F.skin ? far[g] < tl : S[g][0] < tc && line0(S[g]) > 0, bin = Array.from({ length: 13 }, () => [9, -9]); S.forEach((c, g) => { if (!thumb(g) && c[0] > -.008 && c[0] < .09) { const b = bin[Math.round((c[0] + .005) / .008)]; if (b) { b[0] = Math.min(b[0], c[1]); b[1] = Math.max(b[1], c[1]); } } });
    const mid: number[] = []; for (const [a, b] of bin) mid.push(b > a ? (a + b) / 2 : mid.length > 1 ? mid[mid.length - 1] * 2 - mid[mid.length - 2] : 0); for (let i = 0; i < 2; i++) for (let j = 1; j < 12; j++) mid[j] = (mid[j - 1] + mid[j] * 2 + mid[j + 1]) / 4;
    const line = (s: number) => { const x = Math.min(11.99, Math.max(0, (s + .005) / .008)), j = Math.floor(x); return mid[j] + (mid[j + 1] - mid[j]) * (x - j); }, u00 = line(S0), full = F.k[side], rc = cu - u00, rw = Math.min(rc, F.r + .0085);
    const T = S.map((c, gi) => { const [s, u, t] = c, cs = S0 - .11 * (t + pz - rz); let o = [s, u, t]; if (full && s > cs && !thumb(gi)) { // ngón
        const e = .004, sl = Math.atan2(line(s + e) - line(s - e), 2 * e), off = (u - line(s)) * Math.cos(sl), a = s - cs + (u - line(s)) * Math.sin(sl) * .5; let arc = Math.max(0, a), th = 0, x = cs, y = u00; const st = .002; for (let z = 0; z < arc; z += st) { const h = Math.min(st, arc - z), rr = rc + (rw - rc) * sm(0, 1, th), sl2 = Math.min(1.25, 1 + .25 * sm(0, .03, z)); th += h * sl2 / rr; const rr2 = rc + (rw - rc) * sm(0, 1, th); x = cs + rr2 * Math.sin(th); y = cu - rr2 * Math.cos(th); }
        const g = [x - off * Math.sin(th), y + off * Math.cos(th)]; const w = sm(0, .004, s - cs); o = [s + (g[0] - s) * w, u + (g[1] - u) * w, t]; }
      return o; });
    // ngón cái: gốc giữ nguyên, thân uốn vòng ra ngoài cán, ngược chiều bốn ngón
    if (full) { const rt = F.r + .0075;
      S.forEach((c, g) => { if (!thumb(g)) return; const a = (c[0] - bs) * ts + (c[1] - bu) * tu, off = (c[1] - bu) * ts - (c[0] - bs) * tu; if (a <= 0) return; const cs = S0 - .11 * (c[2] + pz - rz), r0 = Math.hypot(cs - bs, bu - cu); let f = Math.atan2(bu - cu, cs - bs), r = r0; for (let z = 0; z < a; z += .002) { r = r0 + (rt - r0) * sm(0, tl * .5, z); f += Math.min(.002, a - z) / Math.max(r, rt); }
        r = r0 + (rt - r0) * sm(0, tl * .5, a) + off; const w = sm(0, .012, a) * (F.skin ? sm(0, tl * .25, tl - far[g]) : sm(0, .005, line0(c))); T[g] = [c[0] + (cs - r * Math.cos(f) - c[0]) * w, c[1] + (cu + r * Math.sin(f) - c[1]) * w, c[2]]; }); }
    // 3. ghi lại chỗ, pháp tuyến và cho cả ngón theo xương bàn tay
    const fn = q.map(() => [0, 0, 0]), W = T.map(([s, u, t]) => [px + dx * s + nx * u, py + dy * s + ny * u, pz + t]);
    for (let i = 0; i < tri.length; i += 3) { const a = W[tri[i]], b = W[tri[i + 1]], c = W[tri[i + 2]], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const v of [tri[i], tri[i + 1], tri[i + 2]]) for (let j = 0; j < 3; j++) fn[v][j] += m[j]; }
    for (const [i, g] of of) { const w = W[g], c = S[g]; if (c[0] < -.02 && Math.hypot(w[0] - P[i * 3], w[1] - P[i * 3 + 1]) < 1e-4) continue; P.set(w, i * 3); const m = fn[g], l = Math.hypot(m[0], m[1], m[2]); if (l > 1e-12) NN.set([m[0] / l, m[1] / l, m[2] / l], i * 3); if (c[0] > 0) { si.set([hb, 0, 0, 0], i * 4); sw.set([1, 0, 0, 0], i * 4); } }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(NN, 3)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
}
