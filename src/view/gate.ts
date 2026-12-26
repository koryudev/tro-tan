// Trang cổng kiểm: mỗi mô hình x các tư thế chính, góc camera trong game. Mở /gate.html?m=knight,frost
import * as THREE from 'three';
import { loadClips, loadGLB, RigModel, Pose, ActorBatch, boneData, boneTex, MAX_BONES } from './rig.ts';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const P = new URLSearchParams(location.search);
const ids = (P.get('m') ?? 'knight,frost,skeleton,ghoul').split(',');
const SETS: Record<string, [string, number][]> = {
  human: [['idle-sword', .5], ['run-anime', .1], ['run-anime', .45], ['two-handed-horizontal-swing', .3], ['two-handed-horizontal-swing', .55], ['two-handed-overhead-slam', .55], ['two-handed-overhead-slam', .85], ['roll', .6], ['zombie-walk', .5], ['death-b', 2]],
  kaiju: [['idle', .5], ['walk', .5], ['walk', 1.6], ['attack', .4], ['attack', .65], ['tail-attack', 1], ['tail-attack', 1.4], ['roar', 2.5], ['hit', .4], ['death', 4]],
  fox: [['idle', .5], ['run', .1], ['run', .3], ['walk', .3], ['bite', .2], ['bite', .5], ['jump', .4], ['howl', 1], ['trot', .3], ['death', 1.5]],
  spider: [['idle', .5], ['walk', .2], ['walk', .6], ['attack', .3], ['attack', .7], ['bite', .3], ['threat-display', .8], ['jump', .4], ['hit', .3], ['death', 1.5]],
};
const clipsParam = P.get('c'); // ví dụ c=two-handed-horizontal-swing:0.1:1.0
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#59606a'); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment()).texture;
const sun = new THREE.DirectionalLight('#fff', 3); sun.position.set(6, 12, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 14, bottom: -14 }); sc.add(sun);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#667' })); fl.receiveShadow = true; sc.add(fl);
await loadClips(); let row = 0; const N = 10;
const el = Number(P.get('el') ?? 52) * Math.PI / 180, yaw = Number(P.get('yaw') ?? 25) * Math.PI / 180;
for (const [mi, id] of ids.entries()) {
  const m = new RigModel(await loadGLB(`models/${id}.glb`), id), b = new ActorBatch(m, 16); sc.add(b.mesh); console.log(id, m.rig, 'groundY', m.groundY.toFixed(3), JSON.stringify(Object.fromEntries(Object.entries(m.stride).map(([k, v]) => [k, +v.toFixed(2)]))));
  let set = SETS[m.rig]; if (clipsParam) { const [c, a, z] = clipsParam.split(':'); set = Array.from({ length: N }, (_, i) => [c, +a + (i / (N - 1)) * (+z - +a)]); }
  b.begin();
  set.forEach(([c, t], i) => { const p = new Pose(m); p.sample(c, t, false); p.solve(); p.write(boneData, row); const s = 2; const M = new THREE.Matrix4().compose(new THREE.Vector3((i - (N - 1) / 2) * 2.6, 0, (mi - (ids.length - 1) / 2) * 3.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(s, s, s)); b.push(M, row, 0, 0, 0, [1.6, 1.6, 1.6], [0, 0, 0], 0); row++; });
  b.end();
}
boneTex.needsUpdate = true; void MAX_BONES;
const cam = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 1, 200); const D = Number(P.get('d') ?? 34); cam.position.set(0, Math.sin(el) * D, Math.cos(el) * D); cam.lookAt(0, .8, 0);
r.render(sc, cam); r.render(sc, cam); document.title = 'ready';
