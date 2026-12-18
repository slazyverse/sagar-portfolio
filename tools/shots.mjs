// Dev check: opens the site in headless Chrome on the real GPU, scrolls, clicks and saves screenshots.
// node tools/shots.mjs <outDir> <width>x<height> step,step,...   step = scroll position | open | close | move | wait:ms
import { chromium } from 'playwright-core';
const [out, size = '1600x900', steps = '0'] = process.argv.slice(2); const [width, height] = size.split('x').map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 500, isMobile: width < 500, deviceScaleFactor: width < 500 ? 2 : 1 });
const log = new Set(); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.add(`${m.type()}: ${m.text().slice(0, 1400)}`)); p.on('pageerror', (e) => log.add('pageerror: ' + e.stack));
const url = process.env.URL ?? 'http://localhost:5173/'; const t0 = Date.now();
let i = 0; if (process.env.LOADER) await p.route('**/*.mp4', async (r) => { await new Promise((k) => setTimeout(k, 700 + Math.random() * 1500)); await r.continue(); });
await p.goto(url); const shot = async (name) => { await p.screenshot({ path: `${out}/${String(i++).padStart(2, '0')}_${name}.jpg`, type: 'jpeg', quality: 88 }); };
if (process.env.LOADER) for (let k = 0; k < 9; k++) { await p.waitForTimeout(330); await shot('load'); }
const ok = await p.waitForFunction(() => !document.body.classList.contains('loading'), null, { timeout: 30000 }).then(() => true, () => false);
console.log(ok ? `ready in ${Date.now() - t0} ms` : 'NEVER FINISHED LOADING');
if (ok) { await p.waitForTimeout(process.env.IDLE ? 6500 : 2800);
  for (const s of steps.split(',')) {
    if (/^[\d.]+$/.test(s)) { await p.evaluate((y) => scrollTo(0, y * innerHeight), +s); await p.waitForTimeout(1500); await p.mouse.move(width * 0.62, height * 0.55, { steps: 12 }); await p.waitForTimeout(350); }
    else if (s === 'open') { await p.mouse.click(width * 0.5, height * 0.5); await p.waitForTimeout(3200); }
    else if (s === 'openmid') { await p.mouse.click(width * 0.5, height * 0.5); for (const ms of [420, 180, 180, 200, 250]) { await p.waitForTimeout(ms); await shot('openmid'); } await p.waitForTimeout(2500); }
    else if (s === 'close') { await p.mouse.wheel(0, 240); await p.waitForTimeout(1700); }
    else if (s === 'move') { for (let k = 0; k < 45; k++) { await p.mouse.move(width * (0.3 + 0.36 * (k / 45)), height * (0.5 + 0.12 * Math.sin(k / 7))); await p.waitForTimeout(14); } await p.waitForTimeout(60); }
    else if (s.startsWith('wait:')) await p.waitForTimeout(+s.slice(5));
    else if (s === 'fps') { const r = await p.evaluate(async () => { const d = []; let l = performance.now(); await new Promise((res) => { const f = (t) => { d.push(t - l); l = t; d.length > 180 ? res() : requestAnimationFrame(f); }; requestAnimationFrame(f); }); d.sort((a, b) => a - b); return { median: d[90].toFixed(1), p95: d[171].toFixed(1), max: d.at(-1).toFixed(1), scale: window.__site?.scale }; }); console.log('frame ms', JSON.stringify(r)); continue; }
    await shot(s.replace(/\W/g, '_'));
  } } else await shot('stuck');
console.log([...log].join('\n') || 'no console errors'); await b.close();
