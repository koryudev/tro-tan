// Lấy clip CC0 của Mesh2Motion (commit 342da14), lấy mẫu 30 hình/giây và lưu xoay thế giới so với tư thế nghỉ.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer';
import * as T from 'three'; import fs from 'node:fs';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const SRC = process.argv[2] ?? '/tmp/dl/m2m/static/assets';
const side = (l) => l.flatMap((x) => [x + '_l', x + '_r']);
const RIGS = {
  human: { hip: 'pelvis', bones: ['pelvis', 'spine_02', 'spine_03', 'neck_01', 'head', ...side(['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot'])],
    clips: 'idle-a idle-sword idle-subtle idle-lantern idle-torch polearm-idle one-hand-weapon-idle run-anime jog sprint run-stealth polearm-run walk walk-large walk-relaxed two-handed-horizontal-swing two-handed-overhead-slam attack-ground-pound jump-attack sword-regular-a sword-regular-b sword-regular-c sword-attack sword-block dual-wield-combo dual-wield-cross-slash dagger-stab knife-throw staff-combo staff-spin spear-thrust spear-throw spell-simple-shoot spell-simple-idle two-hand-blast power-burst levitate-idle bow-pull bow-release bow-pull-hold dodge-back roll hit-chest hit-head hit-knockback death-a death-b death-c death-d zombie-walk zombie-walk-2 zombie-walk-3 zombie-run zombie-scratch zombie-rise zombie-yell zombie-idle crawl melee-hook overhandthrow kneel idle-talking rifle-idle rifle-fire rifle-run shield-oneshot kick-front fighting-idle punch-cross'.split(' ') },
  kaiju: { hip: 'hips', bones: ['hips', 'spine_1', 'spine_3', 'spine_5', 'head', ...side(['front_leg_upper', 'front_leg_lower', 'hand', 'back_leg_upper', 'back_leg_lower', 'back_leg_ankle', 'back_leg_foot'])], clips: ['attack', 'death', 'hit', 'idle', 'roar', 'tail-attack', 'walk'] },
  fox: { hip: 'hips', bones: ['hips', 'spine_2', 'spine_4', 'head', ...side(['front_leg_upper', 'front_leg_lower', 'front_leg_ankle', 'back_leg_upper', 'back_leg_lower', 'back_leg_ankle', 'back_leg_foot'])], clips: ['bite', 'death', 'howl', 'idle-alert', 'idle', 'jump', 'run', 'trot', 'walk'] },
  spider: { hip: 'hips', bones: ['hips', 'spine_1', 'head', ...side('abcd'.split('').flatMap((k) => [1, 2, 3].map((i) => `leg_${k}_${i}`)))], clips: ['attack', 'bite', 'death', 'hit', 'idle', 'jump', 'threat-display', 'walk'] },
};
const FPS = 30; const head = {}; const chunks = []; let off = 0;
for (const [rig, R] of Object.entries(RIGS)) {
  const H = (head[rig] = { bones: R.bones, rest: {}, clips: {} });
  for (const clip of ['rest-pose', ...R.clips]) {
    const root = (await io.read(`${SRC}/${rig}/animations/${clip}.glb`)).getRoot();
    const obj = new Map(); const mk = (n) => { const o = new T.Object3D(); o.name = n.getName(); o.position.fromArray(n.getTranslation()); o.quaternion.fromArray(n.getRotation()); o.scale.fromArray(n.getScale()); obj.set(n, o); n.listChildren().forEach((c) => o.add(mk(c))); return o; };
    const top = new T.Object3D(); root.listScenes()[0].listChildren().forEach((n) => top.add(mk(n)));
    const by = Object.fromEntries([...obj.values()].map((o) => [o.name, o]));
    const an = root.listAnimations()[0]; const tr = [];
    for (const ch of an.listChannels()) {
      const o = obj.get(ch.getTargetNode()), s = ch.getSampler(), p = ch.getTargetPath(); if (!o || p === 'weights') continue;
      const tm = s.getInput().getArray(), acc = s.getOutput(), n = p === 'rotation' ? 4 : 3, val = new Float32Array(acc.getCount() * n), e = [];
      for (let i = 0; i < acc.getCount(); i++) { acc.getElement(i, e); val.set(e, i * n); }
      tr.push([o, p, p === 'rotation' ? new T.QuaternionLinearInterpolant(tm, val, 4) : new T.LinearInterpolant(tm, val, 3)]);
    }
    const dur = Math.max(...an.listSamplers().map((s) => s.getInput().getArray().at(-1)));
    const pose = (t) => { for (const [o, p, it] of tr) { const v = it.evaluate(t); (p === 'rotation' ? o.quaternion : p === 'translation' ? o.position : o.scale).fromArray(v); } top.updateMatrixWorld(true); };
    pose(0);
    if (clip === 'rest-pose') {
      for (const o of obj.values()) { const v = new T.Vector3(), q = new T.Quaternion(); o.matrixWorld.decompose(v, q, new T.Vector3()); H.rest[o.name] = { p: v.toArray(), q }; }
      continue;
    }
    const n = Math.max(2, Math.round(dur * FPS) + 1), B = R.bones.length, buf = new Int16Array(n * (B * 4 + 3)); let k = 0; const speed = []; let last = null;
    const hy = H.rest[R.hip].p[1];
    for (let f = 0; f < n; f++) {
      pose(Math.min(dur, f / FPS)); const v = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
      by[R.hip].matrixWorld.decompose(v, q, s); const rp = H.rest[R.hip].p;
      for (let i = 0; i < 3; i++) buf[k++] = Math.round(Math.max(-3.9, Math.min(3.9, (v.getComponent(i) - rp[i]) / hy)) * 8192);
      for (const b of R.bones) { if (!by[b]) throw new Error(rig + ' ' + b); by[b].matrixWorld.decompose(v, q, s); q.multiply(H.rest[b].q.clone().invert()); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); buf[k++] = q.x * 32767; buf[k++] = q.y * 32767; buf[k++] = q.z * 32767; buf[k++] = q.w * 32767; }
      if (by.hand_r) { const p = by.hand_r.getWorldPosition(new T.Vector3()); if (last) speed.push(p.distanceTo(last) * FPS); last = p; }
    }
    H.clips[clip] = { o: off / 2, n, d: +dur.toFixed(3) }; chunks.push(Buffer.from(buf.buffer)); off += buf.byteLength;
    if (speed.length) { const m = Math.max(...speed); console.log(clip.padEnd(30), dur.toFixed(2), 'đỉnh tay', ((speed.indexOf(m) + 1) / FPS).toFixed(2), m.toFixed(1)); }
  }
  for (const k in H.rest) H.rest[k] = H.rest[k].p.map((x) => +x.toFixed(4));
}
fs.writeFileSync('public/models/clips.bin', Buffer.concat(chunks)); fs.writeFileSync('public/models/clips.json', JSON.stringify(head)); console.log(off / 1024, 'KB');
