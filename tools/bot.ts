// Bot tự chơi không giao diện để đo cân bằng: node tools/bot.ts [lớp] [độ khó] [số khu] [khu đầu]
import { newHero, xpNeed } from '../src/sim/hero.ts'; import { World } from '../src/sim/world.ts'; import { CLASSES, DIFFS, ZONES } from '../src/data/content.ts'; import { Brain, manage, smithy } from './brain.ts';
const [cls, diff, nz, sd] = [process.argv[2] ?? 0, process.argv[3] ?? 1, process.argv[4] ?? 5, process.argv[5] ?? 11].map(Number); const h = newHero(cls, 0, diff, 'Bot', sd + cls), dt = 1 / 30;
for (let z = 1; z <= nz; z++) {
  const w = new World(h, z), b = new Brain(w); let t = 0, deaths = 0, maxF = 0, bossT = 0, hurt = 0; const l0 = h.lvl;
  while (!w.bossDead && t < 1200) { t += dt; const p = w.pl; if (p.dead) { if (p.dt > 1.4) { deaths++; w.revive(); b.revived(); } } b.step(dt); if (w.bossOn) bossT += dt; const hp = p.hp; w.step(dt); if (p.hp < hp) hurt += (hp - p.hp) / p.max; w.ev.length = 0; maxF = Math.max(maxF, w.foes.filter((f) => !f.dead && f.aggro).length); }
  if (!w.bossDead) { const p = w.pl; console.log('KẸT ở', p.x.toFixed(1), p.y.toFixed(1), 'phòng', b.path[b.pi], 'boss', w.bossOn, 'route', JSON.stringify(b.route.slice(0, 2)), 'quái gần', w.foes.filter((f) => !f.dead && Math.hypot(f.x - p.x, f.y - p.y) < 16).map((f) => `${f.key}@${(f.x - p.x).toFixed(1)},${(f.y - p.y).toFixed(1)} ${f.st}`).join(' ')); }
  for (let k = 0; k < 90; k++) { w.input.held.fill(false); w.step(dt); w.ev.length = 0; } manage(w); smithy(h, () => w.rng.next()); h.run = null; h.nextSeed += 7;
  console.log(`${CLASSES[cls].name} ${DIFFS[diff].name} ${ZONES[z].name}: ${w.bossDead ? 'thắng' : 'KẸT'} ${(t / 60).toFixed(1)} phút, boss ${bossT.toFixed(0)}s, chết ${deaths}, cấp ${l0}→${h.lvl} (${Math.round(h.xp / xpNeed(h.lvl) * 100)}%), máu mất x${hurt.toFixed(1)}, đông nhất ${maxF}, vàng ${h.gold}`); if (!w.bossDead) break;
}
