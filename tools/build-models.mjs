// Dựng lại toàn bộ mô hình nhân vật: Blender gắn xương, sau đó nén texture sang webp 1024/512.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions'; import { textureCompress, prune, dedup, meshopt, quantize } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp';
// HI=1: bản nhìn gần của sáu lớp cho màn chọn nhân vật (public/models/hi): lưới đủ và chia nhỏ, texture 2048, nén meshopt không mất dữ liệu.
const HI = !!process.env.HI, DIR = HI ? 'public/models/hi' : 'public/models'; fs.mkdirSync(DIR, { recursive: true });
const RAW = process.env.RAW ?? '/tmp/dl/raw', TMP = process.env.TMP_RIG ?? (HI ? '/tmp/rig/hi' : '/tmp/rig/out'), only = process.argv.slice(2); if (HI && !only.length) only.push('knight', 'priestess', 'frost', 'storm', 'hunter', 'plague');
fs.mkdirSync(TMP, { recursive: true });
fs.writeFileSync('tools/rig/characters.json', execFileSync('node', ['tools/rig/characters.mjs']));
const out = execFileSync('/Applications/Blender.app/Contents/MacOS/Blender', ['-b', '--factory-startup', '--python', path.resolve('tools/rig/rig.py'), '--', RAW, TMP, path.resolve('tools/rig/characters.json'), ...only], { maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
console.log(out.split('\n').filter((l) => /RIG|khong|Error|Traceback|line/.test(l)).join('\n'));
await MeshoptEncoder.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const C = JSON.parse(fs.readFileSync('tools/rig/characters.json')); let tot = 0;
for (const k of Object.keys(C)) {
  if (only.length && !only.includes(k)) continue; const f = `${TMP}/${k}.glb`; if (!fs.existsSync(f)) { console.log('THIẾU', k); continue; }
  const d = await io.read(f), own = C[k].src.startsWith('gen/'), big = own ? (HI ? 3072 : 2048) : HI ? 2048 : (C[k].tris ?? 6000) > 8000 ? 1024 : 512, sub = own ? big / 2 : big, tc = (slots, n, quality) => textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [n, n], quality, slots }); // sáu lớp tự dựng: ảnh màu nét gấp đôi ảnh gồ và độ nhám
  await d.transform(prune({ keepAttributes: false }), dedup(), tc(/^(?=baseColor)/, big, own ? 88 : HI ? 88 : 82), tc(/^(?!baseColor)/, sub, HI ? 88 : 82)); if (HI) d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(`${DIR}/${k}.glb`, d); tot += fs.statSync(`${DIR}/${k}.glb`).size;
}
console.log('tổng', (tot / 1e6).toFixed(1), 'MB'); void meshopt; void quantize; void EXTTextureWebP;
