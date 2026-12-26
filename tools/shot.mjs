// node tools/shot.mjs <url> <ra.png> [rộng] [cao]: chụp trang khi document.title = ready
import { chromium } from 'playwright';
const [url, out, w = 1920, h = 1080] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => console.log(m.type(), m.text())); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(url); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }); await p.screenshot({ path: out }); await b.close();
