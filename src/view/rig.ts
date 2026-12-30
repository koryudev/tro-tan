// Khung xương + chuyển động: retarget clip Mesh2Motion lên mô hình Mint, vẽ gộp bằng instancing, xương nằm trong một texture.
import * as THREE from 'three';
import { tex } from './mats.ts';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const MAX_BONES = 40, MAX_ACTORS = 256;
interface ClipInfo { o: number; n: number; d: number }
interface RigClips { bones: string[]; rest: Record<string, number[]>; clips: Record<string, ClipInfo> }
let CLIPS: Record<string, RigClips>; let BIN: Int16Array;
export async function loadClips() {
  const [j, b] = await Promise.all([fetch('models/clips.json').then((r) => r.json()), fetch('models/clips.bin').then((r) => r.arrayBuffer())]);
  CLIPS = j; BIN = new Int16Array(b); for (const R of Object.values(CLIPS)) for (const [k, c] of Object.entries(R.clips)) if (/idle|walk|run|jog|sprint|trot|crawl/.test(k)) closeLoop(R, c);
}
/** Clip lặp thường hở ở chỗ nối (chân lệch tới 29°): rải phần lệch đều ra cả vòng để khung cuối trùng khung đầu. */
function closeLoop(R: RigClips, c: ClipInfo) {
  const nb = R.bones.length, st = nb * 4 + 3, N = c.n - 1; if (N < 4) return; const A = new THREE.Quaternion(), B = new THREE.Quaternion(), D = new THREE.Quaternion(), I = new THREE.Quaternion(), at = (f: number, i: number, q: THREE.Quaternion) => { const o = c.o + f * st + 3 + i * 4; return q.set(BIN[o], BIN[o + 1], BIN[o + 2], BIN[o + 3]).normalize(); };
  for (let i = 0; i < nb; i++) { at(0, i, A); at(N, i, B); if (A.dot(B) < 0) B.set(-B.x, -B.y, -B.z, -B.w); D.copy(A).multiply(B.invert()); if (D.w < 0) D.set(-D.x, -D.y, -D.z, -D.w); for (let f = 0; f <= N; f++) { I.identity().slerp(D, f / N - .5); at(f, i, B).premultiply(I); const o = c.o + f * st + 3 + i * 4; BIN[o] = Math.round(B.x * 32767); BIN[o + 1] = Math.round(B.y * 32767); BIN[o + 2] = Math.round(B.z * 32767); BIN[o + 3] = Math.round(B.w * 32767); } }
  for (let q = 0; q < 3; q++) { const d = BIN[c.o + q] - BIN[c.o + N * st + q]; for (let f = 0; f <= N; f++) BIN[c.o + f * st + q] += Math.round(d * (f / N - .5)); }
}
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
export const loadGLB = (url: string) => loader.loadAsync(url);

const PARENT: Record<string, Record<string, string>> = {
  human: { spine_02: 'pelvis', spine_03: 'spine_02', neck_01: 'spine_03', head: 'neck_01', clavicle: 'spine_03', upperarm: 'clavicle', lowerarm: 'upperarm', hand: 'lowerarm', thigh: 'pelvis', calf: 'thigh', foot: 'calf' },
  kaiju: { spine_1: 'hips', spine_3: 'spine_1', spine_5: 'spine_3', head: 'spine_5', front_leg_upper: 'spine_3', front_leg_lower: 'front_leg_upper', hand: 'front_leg_lower', back_leg_upper: 'hips', back_leg_lower: 'back_leg_upper', back_leg_ankle: 'back_leg_lower', back_leg_foot: 'back_leg_ankle' },
  fox: { spine_2: 'hips', spine_4: 'spine_2', head: 'spine_4', front_leg_upper: 'spine_2', front_leg_lower: 'front_leg_upper', front_leg_ankle: 'front_leg_lower', back_leg_upper: 'hips', back_leg_lower: 'back_leg_upper', back_leg_ankle: 'back_leg_lower', back_leg_foot: 'back_leg_ankle' },
  spider: Object.fromEntries([['spine_1', 'hips'], ['head', 'spine_1'], ...'abcd'.split('').flatMap((k) => [[`leg_${k}_1`, 'spine_1'], [`leg_${k}_2`, `leg_${k}_1`], [`leg_${k}_3`, `leg_${k}_2`]])]),
};
// khớp con dùng để xác định hướng xương khi căn tư thế nghỉ
const AIM: Record<string, Record<string, string>> = {
  human: { spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'head', upperarm: 'lowerarm', lowerarm: 'hand', hand: '<lowerarm', thigh: 'calf', calf: 'foot' },
  kaiju: { spine_1: 'spine_3', spine_3: 'spine_5', spine_5: 'head', front_leg_upper: 'front_leg_lower', front_leg_lower: 'hand', hand: '<front_leg_lower', back_leg_upper: 'back_leg_lower', back_leg_lower: 'back_leg_ankle', back_leg_ankle: 'back_leg_foot' },
  fox: { front_leg_upper: 'front_leg_lower', front_leg_lower: 'front_leg_ankle', back_leg_upper: 'back_leg_lower', back_leg_lower: 'back_leg_ankle', back_leg_ankle: 'back_leg_foot' },
  spider: Object.fromEntries('abcd'.split('').flatMap((k) => [[`leg_${k}_1`, `leg_${k}_2`], [`leg_${k}_2`, `leg_${k}_3`]])),
};
const FEET: Record<string, string[]> = { human: ['foot_l', 'foot_r'], kaiju: ['back_leg_foot_l', 'back_leg_foot_r'], fox: ['front_leg_ankle_l', 'back_leg_foot_l', 'front_leg_ankle_r', 'back_leg_foot_r'], spider: ['leg_a_3_l', 'leg_c_3_l', 'leg_a_3_r', 'leg_d_3_r'] };
const UPPER = new Set(['spine_02', 'spine_03', 'neck_01', 'head', 'clavicle', 'upperarm', 'lowerarm', 'hand']);
const base = (n: string) => n.replace(/_[lr]$/, '');
const sfx = (n: string) => (/_[lr]$/.test(n) ? n.slice(-2) : '');

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _e = new THREE.Euler();

export interface ModelOpts { spineAlign?: number; armor?: number; cloth?: number }

export class RigModel {
  rig: string; geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial;
  names: string[]; idx: Record<string, number> = {}; parent: Int16Array; rest: Float32Array; align: Float32Array; src: Int16Array; upper: Uint8Array;
  nb: number; hipH: number; groundY = 0; srcRig: RigClips; extra: number[] = []; droop: Float32Array; cloth: Uint8Array; /** véc-tơ từ gốc tới đầu mút của xương vải */ tail: Float32Array; stride: Record<string, number> = {}; feet: number[];
  constructor(gltf: any, public key: string, opts: ModelOpts = {}) {
    let mesh!: THREE.SkinnedMesh;
    gltf.scene.traverse((o: any) => { if (o.isSkinnedMesh) mesh = o; });
    this.geo = mesh.geometry; this.mat = mesh.material as THREE.MeshStandardMaterial;
    const bones = mesh.skeleton.bones, inv = mesh.skeleton.boneInverses;
    this.nb = bones.length; this.droop = new Float32Array(this.nb); this.cloth = new Uint8Array(this.nb); this.tail = new Float32Array(this.nb * 3); this.names = bones.map((b) => b.name); this.names.forEach((n, i) => (this.idx[n] = i));
    this.rig = this.idx.pelvis !== undefined ? 'human' : this.idx.leg_a_1_l !== undefined ? 'spider' : this.idx.front_leg_ankle_l !== undefined ? 'fox' : 'kaiju';
    this.srcRig = CLIPS[this.rig];
    this.parent = new Int16Array(this.nb).fill(-1); this.rest = new Float32Array(this.nb * 3); this.align = new Float32Array(this.nb * 4); this.src = new Int16Array(this.nb).fill(-1); this.upper = new Uint8Array(this.nb);
    // vị trí nghỉ lấy từ ma trận nghịch, nhân với bindMatrix để về hệ của mesh
    for (let i = 0; i < this.nb; i++) { const m = inv[i].clone().invert(); _v.setFromMatrixPosition(m); this.rest.set([_v.x, _v.y, _v.z], i * 3); }
    const P = PARENT[this.rig];
    for (let i = 0; i < this.nb; i++) {
      const n = this.names[i], b = base(n), s = sfx(n);
      const pb = P[b] ?? P[n];
      if (pb) this.parent[i] = this.idx[pb + s] ?? this.idx[pb]; else if (bones[i].parent && (bones[i].parent as any).isBone) this.parent[i] = this.idx[bones[i].parent!.name];
      this.src[i] = this.srcRig.bones.indexOf(n); if (this.src[i] < 0) { this.extra.push(i); this.droop[i] = b === 'sleeve' ? .88 : 0; }
      if (this.rig === 'human' && UPPER.has(b)) this.upper[i] = 1;
      _q.identity();
      const aim = AIM[this.rig][b] ?? AIM[this.rig][n];
      if (aim && this.src[i] >= 0) {
        const back = aim[0] === '<', o = (back ? aim.slice(1) : aim), on = this.idx[o + s] !== undefined ? o + s : o;
        const a = this.restOf(n), c = this.restOf(on), sa = this.srcRig.rest[n], sc = this.srcRig.rest[on];
        _v.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(); _v2.set(sc[0] - sa[0], sc[1] - sa[1], sc[2] - sa[2]).normalize();
        if (back) { _v.negate(); _v2.negate(); }
        _q.setFromUnitVectors(_v, _v2);
        if (!s) _q.slerp(_q2.identity(), 1 - (opts.spineAlign ?? .5));
      }
      this.align.set([_q.x, _q.y, _q.z, _q.w], i * 4);
    }
    for (let i = 0; i < this.nb; i++) if (/^(cape|sleeve)/.test(this.names[i])) { this.cloth[i] = 1; const n = +(this.names[i].match(/^cape_(\d)/)?.[1] ?? 0), a = this.rest, c = n ? this.idx['cape_' + (n + 1)] : undefined, p = c === undefined && n > 1 ? this.idx['cape_' + (n - 1)] : -1; for (let q = 0; q < 3; q++) this.tail[i * 3 + q] = c !== undefined ? a[c * 3 + q] - a[i * 3 + q] : p >= 0 ? (a[i * 3 + q] - a[p * 3 + q]) : [0, -.28, 0][q]; }
    for (let i = 0; i < this.nb; i++) { const k = this.names[i].match(/^(k(?:f|b)?[lr])_(\d)$/); if (!k) continue; this.cloth[i] = 1; const a = this.idx[k[1] + '_1'] * 3, c = this.idx[k[1] + '_2'] * 3; for (let q = 0; q < 3; q++) this.tail[i * 3 + q] = this.rest[c + q] - this.rest[a + q]; }
    // thứ tự cha trước con đã được Blender bảo đảm với xương chính; xương phụ xử lý sau
    this.hipH = this.restOf(this.srcRig.bones[0])[1];
    const rest = new Pose(this); rest.evalRest(); const ft = FEET[this.rig].map((f) => this.idx[f]); this.feet = ft;
    this.groundY = Math.min(...ft.map((f) => this.rest[f * 3 + 1])) - Math.min(...ft.map((f) => rest.pos[f * 3 + 1]));
    for (const c of Object.keys(this.srcRig.clips)) if (/walk|run|jog|sprint|trot|crawl/.test(c)) this.stride[c] = this.measure(c, rest, ft);
  }
  restOf(n: string) { const i = this.idx[n] * 3; return [this.rest[i], this.rest[i + 1], this.rest[i + 2]]; }
  /** tốc độ chân trụ lùi về sau, tính theo chiều cao mô hình mỗi giây, để chân không trượt */
  private measure(clip: string, p: Pose, ft: number[]) {
    const c = this.srcRig.clips[clip], N = 24, sp: number[] = []; const last = ft.map(() => 0), ly = ft.map(() => 0);
    for (let k = 0; k <= N; k++) {
      p.sample(clip, (k / N) * c.d, true); p.solve();
      let lo = 0; ft.forEach((f, i) => { if (p.pos[f * 3 + 1] < p.pos[ft[lo] * 3 + 1]) lo = i; });
      if (k) { const v = -(p.pos[ft[lo] * 3 + 2] - last[lo]) / (c.d / N); if (v > 0 && ly[lo] < .2) sp.push(v); }
      ft.forEach((f, i) => { last[i] = p.pos[f * 3 + 2]; ly[i] = p.pos[f * 3 + 1]; });
    }
    sp.sort((a, b) => a - b); return Math.max(.35, sp[Math.floor(sp.length * .6)] ?? 1);
  }
  /** texture sắc khi nhìn xiên và nhìn gần */
  sharp(n: number) { for (const t of [this.mat.map, this.mat.normalMap, this.mat.roughnessMap, this.mat.metalnessMap]) if (t && t.anisotropy !== n) { t.anisotropy = n; t.needsUpdate = true; } }
  dur(clip: string) { return this.srcRig.clips[clip]?.d ?? 1; }
}

/** Tư thế một nhân vật: xoay thế giới từng xương + vị trí. */
export class Pose {
  q: Float32Array; pos: Float32Array; hip = [0, 0, 0]; from: Float32Array; fromHip = [0, 0, 0]; mix = 1; rot: Float32Array;
  /** nội suy bậc ba giữa các khung 30 hình/giây: cho nhân vật nhìn gần */ cubic = false; /** độ nắm cán của tay trái và tỉ lệ bám mỗi khung (1 là bám ngay) */ grip = 0; ease = 1;
  /** góc lò xo cho xương phụ: pitch, roll và vận tốc */ sp: Float32Array;
  constructor(public m: RigModel) { this.q = new Float32Array(m.nb * 4); this.from = new Float32Array(m.nb * 4); this.pos = new Float32Array(m.nb * 3); this.rot = new Float32Array(m.nb * 4); this.sp = new Float32Array(m.nb * 4); for (let i = 0; i < m.nb; i++) this.q[i * 4 + 3] = this.from[i * 4 + 3] = 1; }
  evalRest() { for (let i = 0; i < this.m.nb; i++) this.q.set([0, 0, 0, 1], i * 4); this.hip = [0, 0, 0]; this.solve(); }
  snapshot() { this.from.set(this.q); this.fromHip = [...this.hip]; this.mix = 0; }
  /** mask: 0 mọi xương, 1 chỉ thân trên, 2 chỉ thân dưới */
  sample(clip: string, t: number, loop: boolean, mask = 0, w = 1) {
    const m = this.m, S = m.srcRig, c = S.clips[clip] ?? S.clips[Object.keys(S.clips)[0]]; const nb = S.bones.length, st = nb * 4 + 3;
    let f = loop ? (((t % c.d) + c.d) % c.d) / c.d * (c.n - 1) : Math.min(Math.max(0, t), c.d) * 30; if (f > c.n - 1) f = c.n - 1;
    const f0 = Math.floor(f), f1 = Math.min(c.n - 1, f0 + 1), k = f - f0, o0 = c.o + f0 * st, o1 = c.o + f1 * st, N1 = c.n - 1, cub = this.cubic && c.n > 4, oa = c.o + (f0 > 0 ? f0 - 1 : loop ? N1 - 1 : 0) * st, ob = c.o + (f1 < N1 ? f1 + 1 : loop ? 1 : N1) * st, k2 = k * k, k3 = k2 * k, ca = (-k3 + 2 * k2 - k) / 2, cb = (3 * k3 - 5 * k2 + 2) / 2, cc = (-3 * k3 + 4 * k2 + k) / 2, cd = (k3 - k2) / 2;
    if (mask !== 1) for (let i = 0; i < 3; i++) { const v = ((cub ? BIN[oa + i] * ca + BIN[o0 + i] * cb + BIN[o1 + i] * cc + BIN[ob + i] * cd : BIN[o0 + i] * (1 - k) + BIN[o1 + i] * k) / 8192) * m.hipH; this.hip[i] = w >= 1 ? v : this.hip[i] * (1 - w) + v * w; } if (m.rig === 'spider') { this.hip[0] = this.hip[2] = 0; this.hip[1] = Math.max(-.1, Math.min(.12, this.hip[1] * .15)); } // gói clip nhện dời cả thân ra khỏi chỗ đứng: chỉ giữ một chút nhún
    const q = this.q;
    for (let i = 0; i < m.nb; i++) {
      const s = m.src[i]; if (s < 0 || (mask === 1 && !m.upper[i]) || (mask === 2 && m.upper[i])) continue;
      const a = o0 + 3 + s * 4, b = o1 + 3 + s * 4; let x0 = BIN[a], y0 = BIN[a + 1], z0 = BIN[a + 2], w0 = BIN[a + 3], x1 = BIN[b], y1 = BIN[b + 1], z1 = BIN[b + 2], w1 = BIN[b + 3];
      if (x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0) { x1 = -x1; y1 = -y1; z1 = -z1; w1 = -w1; }
      let x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, z = z0 + (z1 - z0) * k, ww = w0 + (w1 - w0) * k; const j = i * 4;
      if (cub) { const A = oa + 3 + s * 4, B = ob + 3 + s * 4, sa = BIN[A] * x0 + BIN[A + 1] * y0 + BIN[A + 2] * z0 + BIN[A + 3] * w0 < 0 ? -ca : ca, sb = BIN[B] * x1 + BIN[B + 1] * y1 + BIN[B + 2] * z1 + BIN[B + 3] * w1 < 0 ? -cd : cd; x = BIN[A] * sa + x0 * cb + x1 * cc + BIN[B] * sb; y = BIN[A + 1] * sa + y0 * cb + y1 * cc + BIN[B + 1] * sb; z = BIN[A + 2] * sa + z0 * cb + z1 * cc + BIN[B + 2] * sb; ww = BIN[A + 3] * sa + w0 * cb + w1 * cc + BIN[B + 3] * sb; }
      let l = 1 / Math.hypot(x, y, z, ww); x *= l; y *= l; z *= l; ww *= l;
      if (w < 1) { let ox = q[j], oy = q[j + 1], oz = q[j + 2], ow = q[j + 3]; if (ox * x + oy * y + oz * z + ow * ww < 0) { ox = -ox; oy = -oy; oz = -oz; ow = -ow; } x = ox + (x - ox) * w; y = oy + (y - oy) * w; z = oz + (z - oz) * w; ww = ow + (ww - ow) * w; l = 1 / Math.hypot(x, y, z, ww); x *= l; y *= l; z *= l; ww *= l; }
      q[j] = x; q[j + 1] = y; q[j + 2] = z; q[j + 3] = ww;
    }
  }
  /** trộn từ tư thế chụp lại (chuyển clip mượt) */
  fade(dt: number, dur: number) {
    if (this.mix >= 1) return; this.mix = Math.min(1, this.mix + dt / dur); const w = this.mix * this.mix * (3 - 2 * this.mix), q = this.q, f = this.from;
    for (let j = 0; j < q.length; j += 4) { let s = q[j] * f[j] + q[j + 1] * f[j + 1] + q[j + 2] * f[j + 2] + q[j + 3] * f[j + 3] < 0 ? -1 : 1; let x = s * f[j] * (1 - w) + q[j] * w, y = s * f[j + 1] * (1 - w) + q[j + 1] * w, z = s * f[j + 2] * (1 - w) + q[j + 2] * w, ww = s * f[j + 3] * (1 - w) + q[j + 3] * w; const l = 1 / Math.hypot(x, y, z, ww); q[j] = x * l; q[j + 1] = y * l; q[j + 2] = z * l; q[j + 3] = ww * l; }
    for (let i = 0; i < 3; i++) this.hip[i] = this.fromHip[i] * (1 - w) + this.hip[i] * w;
  }
  /** xoay thêm một xương trong hệ mô hình (nghiêng người, giật khi trúng đòn) */
  twist(name: string, x: number, y: number, z: number) { const i = this.m.idx[name]; if (i === undefined) return; _q.setFromEuler(_e.set(x, y, z)); const j = i * 4; _q2.set(this.q[j], this.q[j + 1], this.q[j + 2], this.q[j + 3]).premultiply(_q); this.q.set([_q2.x, _q2.y, _q2.z, _q2.w], j); }
  /** dựng thẳng thân trên quanh hông: ngả lại một góc so với clip gốc */
  upright(a: number) { const s = Math.sin(-a / 2), c = Math.cos(a / 2), q = this.q, m = this.m; for (let i = 0; i < m.nb; i++) { if (!m.upper[i] || m.src[i] < 0) continue; const j = i * 4, x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; q[j] = c * x + s * w; q[j + 1] = c * y - s * z; q[j + 2] = c * z + s * y; q[j + 3] = c * w - s * x; } }
  /** xoay thân trên quanh trục đứng (dương: vai phải tới trước) và cúi; đầu vẫn nhìn mục tiêu */
  turn(yaw: number, pit: number) { const m = this.m; for (let i = 0; i < m.nb; i++) { if (!m.upper[i] || m.src[i] < 0) continue; const n = m.names[i], w = n === 'head' ? .15 : n === 'spine_02' || n === 'neck_01' ? .55 : 1; _q.setFromEuler(_e.set(pit * w, yaw * w, 0, 'YXZ')); const j = i * 4; _q2.set(this.q[j], this.q[j + 1], this.q[j + 2], this.q[j + 3]).premultiply(_q); this.q[j] = _q2.x; this.q[j + 1] = _q2.y; this.q[j + 2] = _q2.z; this.q[j + 3] = _q2.w; } _e.order = 'XYZ'; }
  /** quay W[j] để hướng "xuống" lúc nghỉ trở lại phía đất, theo tỉ lệ k (vải rủ xuống thay vì cứng theo tay, theo lưng) */
  private droop(j: number, k: number) { const W = this.rot; _q2.set(W[j], W[j + 1], W[j + 2], W[j + 3]); _v.set(0, -1, 0).applyQuaternion(_q2); const a = Math.acos(Math.max(-1, Math.min(1, -_v.y))); if (a < .02) return; _v2.set(0, -1, 0); _v.cross(_v2); if (_v.lengthSq() < 1e-6) return; _q.setFromAxisAngle(_v.normalize(), a * k); _q2.premultiply(_q); W[j] = _q2.x; W[j + 1] = _q2.y; W[j + 2] = _q2.z; W[j + 3] = _q2.w; }
  /** áo choàng không chìm dưới sàn: đầu vải thấp hơn mặt đất thì bẻ xương lên cho nằm trên mặt đất */
  private lay(i: number) { const m = this.m, W = this.rot, j = i * 4, L = m.tail, k = i * 3; _q2.set(W[j], W[j + 1], W[j + 2], W[j + 3]); _v.set(L[k], L[k + 1], L[k + 2]).applyQuaternion(_q2); const need = .012 - this.pos[k + 1]; if (_v.y >= need) return; const l = _v.length(), y = Math.min(l * .5, Math.max(need, -l)), h = Math.hypot(_v.x, _v.z), r = Math.sqrt(l * l - y * y); _v2.set(h > .004 ? _v.x / h * r : 0, y, h > .004 ? _v.z / h * r : -r).normalize(); _q.setFromUnitVectors(_v.normalize(), _v2); _q2.premultiply(_q); W[j] = _q2.x; W[j + 1] = _q2.y; W[j + 2] = _q2.z; W[j + 3] = _q2.w; }
  solve() {
    const m = this.m, q = this.q, a = m.align, P = this.pos, R = m.rest, W = this.rot;
    for (let i = 0; i < m.nb; i++) {
      const p = m.parent[i], j = i * 4, k = i * 3;
      if (m.src[i] < 0) { // xương phụ: theo cha + góc lò xo
        const pj = p * 4; _q.set(W[pj], W[pj + 1], W[pj + 2], W[pj + 3]); _q2.setFromEuler(_e.set(this.sp[j], 0, this.sp[j + 1])); _q.multiply(_q2); W[j] = _q.x; W[j + 1] = _q.y; W[j + 2] = _q.z; W[j + 3] = _q.w; if (m.droop[i]) this.droop(j, m.droop[i]);
      } else {
        const x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3], X = a[j], Y = a[j + 1], Z = a[j + 2], S = a[j + 3];
        W[j] = w * X + x * S + y * Z - z * Y; W[j + 1] = w * Y - x * Z + y * S + z * X; W[j + 2] = w * Z + x * Y - y * X + z * S; W[j + 3] = w * S - x * X - y * Y - z * Z;
      }
      if (p < 0) { P[k] = R[k] + this.hip[0]; P[k + 1] = R[k + 1] + this.hip[1] + m.groundY; P[k + 2] = R[k + 2] + this.hip[2]; continue; }
      const pk = p * 3, pj = p * 4, vx = R[k] - R[pk], vy = R[k + 1] - R[pk + 1], vz = R[k + 2] - R[pk + 2], qx = W[pj], qy = W[pj + 1], qz = W[pj + 2], qw = W[pj + 3];
      const tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
      P[k] = P[pk] + vx + qw * tx + qy * tz - qz * ty; P[k + 1] = P[pk + 1] + vy + qw * ty + qz * tx - qx * tz; P[k + 2] = P[pk + 2] + vz + qw * tz + qx * ty - qy * tx; if (m.cloth[i]) this.lay(i);
    }
  }
  write(out: Float32Array, row: number) {
    const m = this.m, W = this.rot, P = this.pos, R = m.rest; let o = row * MAX_BONES * 12;
    for (let i = 0; i < m.nb; i++) {
      const j = i * 4, k = i * 3, x = W[j], y = W[j + 1], z = W[j + 2], w = W[j + 3], x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const a = 1 - yy - zz, b = xy - wz, c = xz + wy, d = xy + wz, e = 1 - xx - zz, f = yz - wx, g = xz - wy, h = yz + wx, l = 1 - xx - yy, rx = R[k], ry = R[k + 1], rz = R[k + 2];
      out[o++] = a; out[o++] = b; out[o++] = c; out[o++] = P[k] - (a * rx + b * ry + c * rz);
      out[o++] = d; out[o++] = e; out[o++] = f; out[o++] = P[k + 1] - (d * rx + e * ry + f * rz);
      out[o++] = g; out[o++] = h; out[o++] = l; out[o++] = P[k + 2] - (g * rx + h * ry + l * rz);
    }
  }
  /** ma trận của một xương trong hệ mô hình, dùng gắn vũ khí */
  boneMatrix(name: string, out: THREE.Matrix4) { const i = this.m.idx[name], j = i * 4, k = i * 3; return out.compose(_v.set(this.pos[k], this.pos[k + 1], this.pos[k + 2]), _q.set(this.rot[j], this.rot[j + 1], this.rot[j + 2], this.rot[j + 3]), _v2.set(1, 1, 1)); }
}

export const boneData = new Float32Array(MAX_BONES * 12 * MAX_ACTORS);
export const boneTex = new THREE.DataTexture(boneData, MAX_BONES * 3, MAX_ACTORS, THREE.RGBAFormat, THREE.FloatType);
boneTex.minFilter = boneTex.magFilter = THREE.NearestFilter; boneTex.needsUpdate = true;
export const rigTime = { value: 0 };

const SKIN_PARS = /* glsl */ `
uniform sampler2D uBones; attribute vec4 iFx; attribute vec4 iTint; attribute vec4 iGlow; attribute vec4 skinIndex; attribute vec4 skinWeight;
varying vec4 vFx; varying vec3 vTintC; varying vec4 vGlowC; varying vec3 vObj; varying vec3 vObN; varying float vDet;
mat4 rigBone(float b){ int r=int(iFx.x+.001), c=int(b+.5)*3; vec4 a0=texelFetch(uBones,ivec2(c,r),0),a1=texelFetch(uBones,ivec2(c+1,r),0),a2=texelFetch(uBones,ivec2(c+2,r),0);
 return mat4(a0.x,a1.x,a2.x,0., a0.y,a1.y,a2.y,0., a0.z,a1.z,a2.z,0., a0.w,a1.w,a2.w,1.); }
uniform vec2 uCape; uniform float uTm;
// áo choàng: nếp gấp dọc và sóng gió, mạnh dần về gấu áo; trả về (độ dời, đạo hàm theo x, theo y)
vec3 capeWave(vec3 p){ if(uCape.y<.5) return vec3(0.); vec4 i=(skinIndex-uCape.x+1.)/uCape.y; vec4 on=step(vec4(.01),i)*step(i,vec4(1.001)); float d=dot(on*i,skinWeight); if(d<=0.) return vec3(0.); float fl=fract(iFx.x); float ph=iFx.x*3.;
 float a=.010*d, b=(.009+.034*fl)*d; float u=p.x*46.+sin(p.y*7.)*1.4, v=uTm*(3.2+8.*fl)+p.y*13.+p.x*6.+ph, w2=uTm*(5.1+9.*fl)+p.y*24.-p.x*15.;
 return vec3(a*sin(u)+b*sin(v)+b*.4*sin(w2), a*46.*cos(u)+b*6.*cos(v)-b*6.*cos(w2), b*13.*cos(v)+b*9.6*cos(w2)); }
`;
const SKIN_MAT = `mat4 sk = skinWeight.x*rigBone(skinIndex.x)+skinWeight.y*rigBone(skinIndex.y)+skinWeight.z*rigBone(skinIndex.z)+skinWeight.w*rigBone(skinIndex.w); vFx=iFx; vTintC=iTint.rgb; vGlowC=iGlow; vObj=position; vDet=iTint.w; vObN=vec3(0.,1.,0.);`;
const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

/** Biến thể bề mặt: màu, độ gồ, độ bóng, phần tự sáng. */
const BUMP = 'vec3 bumpN(vec3 N,float h){vec3 P=-vViewPosition,dx=dFdx(P),dy=dFdy(P),r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*N-g);}';
/** sáu lớp tự dựng: màu đã đúng, không chỉnh thêm */ const HERO = /^(knight|priestess|frost|storm|hunter|plague)$/;
const FLESH = /^(ghoul|crawler|zombie|tentacle)$/;
const SKINS: Record<string, { c: string; e?: string }> = {
  // đồng cổ xỉn, vải bám cát, da đá bazan nứt; chỉ trùm (vDet lớn) lộ than nắng trong khe nứt
  anubis: { c: `{ vec3 k=diffuseColor.rgb; float l=dot(k,vec3(.33)), mxk=max(k.r,max(k.g,k.b)), mnk=min(k.r,min(k.g,k.b)), sat=(mxk-mnk)/(mxk+.01); float au=smoothstep(.35,.6,sat)*smoothstep(.02,.10,k.r-k.b), wh=smoothstep(.16,.34,l)*(1.-au)*smoothstep(.45,.2,sat), bl=smoothstep(.3,.6,sat)*smoothstep(.01,.05,k.b-k.r);
    float a=n3(vObj*13.), b=n3(vObj*41.), pat=smoothstep(.45,.75,a+b*.3-.05); vec3 bz=mix(vec3(.23,.145,.062),vec3(.085,.12,.095),pat)*(.55+l*1.1)*(.7+.6*b); vec3 cl=mix(vec3(.30,.245,.17),vec3(.12,.085,.055),smoothstep(.35,.75,a))*(.5+l*.7); vec3 bs=vec3(.052,.043,.037)*(.6+b*.9)+l*.25;
    diffuseColor.rgb=mix(bs,bz,au); diffuseColor.rgb=mix(diffuseColor.rgb,cl,wh); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.062,.066)*(.6+b),bl*(1.-au));
    float w=n3(vObj*24.)*.35, cr=abs(n3(vObj*vec3(8.,9.5,8.)+w)-.5), ma=smoothstep(.40,.60,n3(vObj*3.1+5.)); gHorn=max(au,wh)*.0; gHot=smoothstep(.022,.004,cr)*ma*(1.-wh); diffuseColor.rgb*=1.-.75*gHot; gBump=(a*.5+b*.6)*.006-smoothstep(.05,.0,cr)*ma*.012; gRough=mix(.82,.58,au*(1.-pat)); gMet=au*(1.-pat)*.55; }`, e: 'float bo=smoothstep(.32,.44,vDet), pu=.75+.25*sin(uTime*1.3+vObj.y*6.); totalEmissiveRadiance+=vec3(2.3,.95,.16)*gHot*bo*pu+vec3(.16,.12,.06)*fr*bo;' },
  // da khô nứt nẻ, gân tím, mảng thịt trần còn ướt và máu khô ở tay, miệng, bụng
  flesh: { c: `{ vec3 k=diffuseColor.rgb; float l=dot(k,vec3(.33)); float w=n3(vObj*9.), f=n3(vObj*34.+w*2.), v0=abs(n3(vObj*vec3(11.,6.,11.)+w*1.3)-.5), v1=abs(n3(vObj*vec3(23.,17.,23.)+f*.5+4.)-.5), cr=abs(n3(vObj*vec3(30.,38.,30.)+w)-.5); float raw=smoothstep(.54,.68,n3(vObj*4.7+2.)*.8+f*.22), dry=smoothstep(.50,.70,n3(vObj*6.3+11.)*.75+f*.3+smoothstep(.42,.12,vObj.y)*.10+smoothstep(.12,.30,abs(vObj.x))*.14);
    float vein=smoothstep(.075,.0,v0)*(1.-raw), crk=smoothstep(.045,.0,cr)*smoothstep(.45,.65,w)*(1.-raw); vec3 skin=mix(vec3(.255,.262,.235),vec3(.135,.125,.125),smoothstep(.3,.7,w))*(.4+l*1.2)*(.8+f*.4); skin=mix(skin,vec3(.07,.05,.085),vein*.5); skin*=1.-.5*crk; vec3 meat=mix(vec3(.062,.017,.018),vec3(.15,.075,.058),smoothstep(.12,.02,v1))*(.6+f*.7); vec3 c=mix(skin,meat,raw); c=mix(c,vec3(.034,.012,.010)*(.7+f),dry*.85);
    diffuseColor.rgb=c; gBump=vein*.006+f*.004-crk*.009-raw*.008+smoothstep(.10,.0,v1)*raw*.008+dry*f*.006; gRough=mix(mix(.74,.30,raw),.66,dry); gMet=0.; }` },
  // băng vải cũ quấn vòng quanh thân và tay, mép chồng nhau, ố bẩn; chỗ rách lộ da khô đen
  mummy: { c: `{ vec3 k=diffuseColor.rgb; float l=dot(k,vec3(.33)); float w=n3(vObj*7.), f=n3(vObj*46.), am=smoothstep(.13,.19,abs(vObj.x))*smoothstep(.45,.6,vObj.y); float t=mix(vObj.y+vObj.x*.32*sin(vObj.y*11.)+vObj.z*.12,abs(vObj.x)+vObj.y*.35,am)+(w-.5)*.030; float q=t*31., id=floor(q), e=fract(q); float h=h31(vec3(id,floor(am+.5),3.)), h2=h31(vec3(id,7.,1.));
    float gap=smoothstep(.60,.68,n3(vObj*5.3+id*.37)*.8+h*.22), edge=smoothstep(.0,.13,e)*smoothstep(1.,.90,e), th=.5+.5*sin((am>.5?vObj.y:vObj.x+vObj.z)*420.+f*4.); vec3 cl=mix(vec3(.33,.285,.21),vec3(.17,.135,.095),smoothstep(.25,.8,w*.6+h2*.5))*(.62+f*.5+th*.10); cl=mix(cl,vec3(.052,.030,.018),smoothstep(.50,.74,n3(vObj*4.1+9.)+smoothstep(.34,.05,vObj.y)*.22)*.8); cl*=mix(.30,1.,edge); vec3 sk=vec3(.040,.030,.025)*(.6+f*.8);
    diffuseColor.rgb=mix(cl,sk,gap)*(.55+l*.85); gBump=(1.-gap)*(.008*smoothstep(.0,.16,e)-e*.003+th*.0006)+f*.002; gRough=mix(.92,.7,gap); gMet=0.; }` },
};
const skinOf = (k: string) => SKINS[FLESH.test(k) ? 'flesh' : k];
/** Một loại mô hình = một lượt vẽ (cộng một lượt đổ bóng). */
export class ActorBatch {
  cape = new THREE.Vector2();
  mesh: THREE.InstancedMesh; fx: THREE.InstancedBufferAttribute; tint: THREE.InstancedBufferAttribute; glow: THREE.InstancedBufferAttribute; n = 0;
  constructor(public model: RigModel, public max = 64) {
    const g = model.geo.clone(); // chia sẻ bộ đệm đỉnh, riêng thuộc tính instance
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.glow = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.fx, this.tint, this.glow]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iFx', this.fx); g.setAttribute('iTint', this.tint); g.setAttribute('iGlow', this.glow);
    const mat = model.mat.clone(); mat.side = THREE.FrontSide; mat.envMapIntensity = .8;
    const ci = model.names.map((n, i) => (n.startsWith('cape_') ? i : -1)).filter((i) => i >= 0), cape = new THREE.Vector2(ci.length ? Math.min(...ci) : 0, ci.length); this.cape = cape;
    const hook = (s: any) => { s.uniforms.tDn = { value: tex('tex/dark_rock_02_n.webp', false) }; s.uniforms.tDc = { value: tex('tex/dark_rock_02_c.webp') }; s.uniforms.uBones = { value: boneTex }; s.uniforms.uTime = rigTime; s.uniforms.uTm = rigTime; s.uniforms.uCape = { value: cape }; };
    mat.onBeforeCompile = (s) => {
      hook(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_PARS)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${SKIN_MAT}\nvec3 cw=capeWave(position); if(cw.x!=0.){ objectNormal=normalize(objectNormal-vec3(cw.yz,0.)*sign(objectNormal.z)*.8); } vObN=objectNormal; objectNormal = mat3(sk)*objectNormal;\n#ifdef USE_TANGENT\nobjectTangent = mat3(sk)*objectTangent;\n#endif`)
        .replace('#include <begin_vertex>', 'vec3 transformed = (sk*vec4(position+vec3(0.,0.,cw.x),1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform sampler2D tDn,tDc; varying vec4 vFx; varying vec3 vTintC; varying vec4 vGlowC; varying vec3 vObj; varying vec3 vObN; varying float vDet; vec3 gDw; vec2 gDp; float gHot=0., gHorn=0., gBump=0., gRough=.7, gMet=0.;\n${NOISE}${skinOf(model.key) ? BUMP : ''}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          ${HERO.test(model.key) ? '' : '{ float mx=max(diffuseColor.g,diffuseColor.b), rd=smoothstep(1.7,3.2,diffuseColor.r/(mx+.004)); diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.34,.42),rd); }'} ${model.key === 'colossus' ? `{ vec3 k=diffuseColor.rgb; float vn0=abs(n3(vObj*vec3(9.,11.,9.)+n3(vObj*23.)*.35)-.5), hot=max(smoothstep(.02,.09,k.r-max(k.g,k.b)*1.5), smoothstep(.015,.004,vn0)*smoothstep(.53,.62,n3(vObj*4.3+7.))*.7), l=dot(k,vec3(.33)); float horn=smoothstep(.10,.22,l)*smoothstep(.02,.07,k.r-k.b); gHot=hot; gHorn=horn; diffuseColor.rgb=mix(vec3(l)*vec3(.92,1.02,1.2)*2.7+.022, vec3(.16,.34,.5)+l*.35, horn); hot*=1.-horn; gHot=hot; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.05,.08),hot); }` : ''} ${model.key === 'demonlord' ? `{ vec3 k=diffuseColor.rgb; float l=dot(k,vec3(.33)); float w=n3(vObj*21.)*.4, vn0=abs(n3(vObj*vec3(6.5,8.,6.5)+w)-.5), vn1=abs(n3(vObj*15.+w+9.)-.5); float mk=smoothstep(.46,.64,n3(vObj*2.9+3.)); gHot=max(smoothstep(.028,.006,vn0),smoothstep(.02,.005,vn1)*.55)*mk; gHorn=mk*smoothstep(.13,.0,vn0); diffuseColor.rgb=mix(vec3(l)*vec3(1.15,.98,1.05),k,.22)*1.9+.012; diffuseColor.rgb*=1.-.8*gHot; }` : ''} ${skinOf(model.key)?.c ?? ''} diffuseColor.rgb *= vTintC; float dn=0.;
          if(vDet>.01){ vec3 n0=normalize(vObN); gDw=pow(abs(n0),vec3(4.)); gDw/=gDw.x+gDw.y+gDw.z; vec3 P=vObj*2.1; vec3 dc=texture2D(tDc,P.zy).rgb*gDw.x+texture2D(tDc,P.xz).rgb*gDw.y+texture2D(tDc,P.xy).rgb*gDw.z; float dl=dot(dc,vec3(.33)); diffuseColor.rgb*=mix(1.,clamp(.55+dl*4.,.5,2.4),vDet); }
          if(vFx.w>0.){ dn = n3(vObj*vec3(26.,18.,26.))*.6+n3(vObj*70.)*.25+(1.-vObj.y)*.15; if(dn<vFx.w) discard; }
          if(vFx.z>0.){ float ic=n3(vObj*22.); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.38,.62,.82),vec3(.85,.95,1.),ic*ic), vFx.z*.82); }`)
        .replace('#include <opaque_fragment>', model.key === 'colossus' ? 'float oL=dot(outgoingLight,vec3(.33)); outgoingLight=mix(outgoingLight,oL*vec3(.74,.96,1.28),.72*(1.-gHot)*(1.-gHorn))/(1.+oL*.45);\n#include <opaque_fragment>' : '#include <opaque_fragment>')
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(max(roughnessFactor,.28), .12, vFx.z); ${skinOf(model.key) ? 'roughnessFactor=mix(gRough,.12,vFx.z);' : 'roughnessFactor=mix(roughnessFactor,.12,gHorn);'}`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor = ${skinOf(model.key) ? 'gMet' : 'min(metalnessFactor,.75)'}*(1.-vFx.z);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if(vDet>.01){ vec3 P=vObj*2.1; vec2 q=(texture2D(tDn,P.zy).xy-.5)*gDw.x+(texture2D(tDn,P.xz).xy-.5)*gDw.y+(texture2D(tDn,P.xy).xy-.5)*gDw.z; vec3 T=normalize(cross(normal,vec3(.03,1.,.01))+1e-4),B=cross(normal,T); normal=normalize(normal+(T*q.x+B*q.y)*1.9*vDet); } ${skinOf(model.key) ? 'normal=bumpN(normal,gBump*3.2);' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 vd=normalize(vViewPosition); float fr=pow(1.-clamp(dot(vd,normal),0.,1.),3.); float upn=.3+.7*smoothstep(-.3,.8,dot(normal,normalize((viewMatrix*vec4(-.5,.7,-.55,0.)).xyz))); totalEmissiveRadiance += vGlowC.rgb*vGlowC.a*(min(fr,.42)*upn + .03);
            totalEmissiveRadiance += vec3(1.,.93,.82)*vFx.y*(.10+fr*.9); totalEmissiveRadiance += vec3(.2,.5,.8)*vFx.z*fr*.9;
            ${skinOf(model.key)?.e ?? ''}
            ${model.key === 'demonlord' ? 'float pu=.7+.3*sin(uTime*1.7+vObj.y*7.); totalEmissiveRadiance += vec3(2.6,.62,.07)*gHot*pu + vec3(.42,.06,.008)*gHorn*pu*.6 + vec3(.30,.20,.42)*fr*.5;' : ''}
            ${model.key === 'colossus' ? 'float pu=.65+.35*sin(uTime*2.1+vObj.y*9.); totalEmissiveRadiance += vec3(.16,1.0,1.9)*gHot*1.5*pu + vec3(.25,.7,1.1)*gHorn*(.10+fr*1.3+.35*pow(n3(vObj*34.),3.));' : ''}
            if(vFx.w>0.) totalEmissiveRadiance += vec3(4.,1.1,.18)*smoothstep(.09,.0,dn-vFx.w)*step(.001,vFx.w)*1.6; }`);
    };
    mat.customProgramCacheKey = () => 'rig-' + (HERO.test(model.key) ? 'hero' : '') + (/^(colossus|demonlord)$/.test(model.key) || SKINS[model.key] ? model.key : FLESH.test(model.key) ? 'flesh' : '') + !!mat.map + !!mat.normalMap;
    const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dep.onBeforeCompile = (s) => {
      hook(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_PARS).replace('#include <begin_vertex>', `${SKIN_MAT}\nvec3 transformed = (sk*vec4(position+vec3(0.,0.,capeWave(position).x),1.)).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vFx; varying vec3 vObj;\n${NOISE}`).replace('#include <map_fragment>', `if(vFx.w>.02 && n3(vObj*vec3(26.,18.,26.))*.85<vFx.w) discard;`);
    };
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.customDepthMaterial = dep; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  /** Lớp viền sáng chỉ hiện ở phần thân bị vật khác che (người chơi sau lưng trùm, sau cột). */
  xray?: THREE.InstancedMesh; hull: THREE.InstancedMesh[] = [];
  addXray() {
    const c = this.cape, m = new THREE.ShaderMaterial({ depthFunc: THREE.GreaterDepth, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uBones: { value: boneTex }, uTm: rigTime, uCape: { value: c } },
      vertexShader: `${SKIN_PARS}\nvarying vec3 vN,vP; void main(){ ${SKIN_MAT} vec4 w=modelViewMatrix*instanceMatrix*(sk*vec4(position+vec3(0.,0.,capeWave(position).x),1.)); vP=w.xyz; vN=normalMatrix*mat3(instanceMatrix)*mat3(sk)*normal; gl_Position=projectionMatrix*w; }`,
      fragmentShader: 'varying vec3 vN,vP; varying vec4 vFx; void main(){ if(vFx.w>.02) discard; float f=1.-abs(dot(normalize(vN),normalize(vP))); float r=smoothstep(.38,.66,f); gl_FragColor=vec4(mix(vec3(.02,.016,.022),vec3(1.7,1.4,.95),r),mix(.8,1.,r)); }' });
    this.xray = new THREE.InstancedMesh(this.mesh.geometry, m, this.max); this.xray.instanceMatrix = this.mesh.instanceMatrix; this.xray.frustumCulled = false; this.xray.count = 0; this.xray.renderOrder = 1; this.mesh.renderOrder = 2; return this.xray;
  }
  /** Viền ngà trọn thân: vẽ thân phồng thêm vài điểm ảnh, sau quái và trước người chơi, nên luôn còn lại một đường bao kể cả khi bị vây kín. */
  addHull() {
    this.hull = ([[9.5, .4, [.012, .009, .012], .8], [5, .5, [1.6, 1.3, .88], 1]] as const).map(([px, order, col, al]) => {
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, uniforms: { uBones: { value: boneTex }, uTm: rigTime, uCape: { value: this.cape }, uC: { value: 0 }, uR: { value: new THREE.Vector2(1920, 1080) } },
      vertexShader: `${SKIN_PARS}\nuniform vec2 uR; void main(){ ${SKIN_MAT} gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*(sk*vec4(position+vec3(0.,0.,capeWave(position).x),1.)); vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*mat3(sk)*normal); gl_Position.xy+=n.xy/max(length(n.xy),.3)*${px.toFixed(1)}/uR*gl_Position.w; }`,
      fragmentShader: 'uniform float uC; varying vec4 vFx; void main(){ if(vFx.w>.02||uC<.02) discard; gl_FragColor=vec4(' + col.map((x) => x.toFixed(3)).join() + ',uC*' + al.toFixed(2) + '); }' });
    const h = new THREE.InstancedMesh(this.mesh.geometry, m, 1); h.instanceMatrix = this.mesh.instanceMatrix; h.frustumCulled = false; h.count = 0; h.renderOrder = order; return h; }); return this.hull;
  }
  begin() { this.n = 0; }
  push(m: THREE.Matrix4, row: number, flash: number, freeze: number, dissolve: number, t: number[], g: number[], ga: number, det = 0) {
    if (this.n >= this.max) return; const i = this.n++, k = i * 4; m.toArray(this.mesh.instanceMatrix.array, i * 16);
    this.fx.array.set([row, flash, freeze, dissolve], k); this.tint.array.set([t[0], t[1], t[2], det], k); this.glow.array.set([g[0], g[1], g[2], ga], k);
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.xray) { this.xray.count = this.n; this.xray.visible = this.n > 0; } for (const h of this.hull) { h.count = Math.min(1, this.n); h.visible = this.n > 0 && (h.material as THREE.ShaderMaterial).uniforms.uC.value > .02; } if (this.n) { this.mesh.instanceMatrix.needsUpdate = this.fx.needsUpdate = this.tint.needsUpdate = this.glow.needsUpdate = true; } }
}
