// Dựng lại toàn bộ mô hình nhân vật: Blender gắn xương, sau đó nén texture sang webp 1024/512.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'; import { textureCompress, prune, dedup, meshopt, quantize } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
const RAW = process.env.RAW ?? '/tmp/dl/raw', TMP = process.env.TMP_RIG ?? '/tmp/rig/out', only = process.argv.slice(2);
fs.mkdirSync(TMP, { recursive: true });
fs.writeFileSync('tools/rig/characters.json', execFileSync('node', ['tools/rig/characters.mjs']));
const out = execFileSync('/Applications/Blender.app/Contents/MacOS/Blender', ['-b', '--factory-startup', '--python', path.resolve('tools/rig/rig.py'), '--', RAW, TMP, path.resolve('tools/rig/characters.json'), ...only], { maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
console.log(out.split('\n').filter((l) => /RIG|khong|Error|Traceback|line/.test(l)).join('\n'));
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const C = JSON.parse(fs.readFileSync('tools/rig/characters.json')); let tot = 0;
for (const k of Object.keys(C)) {
  if (only.length && !only.includes(k)) continue; const f = `${TMP}/${k}.glb`; if (!fs.existsSync(f)) { console.log('THIẾU', k); continue; }
  const d = await io.read(f); const big = (C[k].tris ?? 6000) > 8000 ? 1024 : 512;
  await d.transform(prune({ keepAttributes: false }), dedup(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [big, big], quality: 82 }));
  await io.write(`public/models/${k}.glb`, d); tot += fs.statSync(`public/models/${k}.glb`).size;
}
console.log('tổng', (tot / 1e6).toFixed(1), 'MB'); void meshopt; void quantize; void EXTTextureWebP;
