import { webkit, chromium, devices } from 'playwright-core'; const port = process.argv[3], name = process.argv[2] + (port === '8099' ? ' NEW' : ' live'), phone = devices['iPhone 15 Pro'], wait = ms => new Promise(r => setTimeout(r, ms));
const say = (...a) => console.log('::notice title=sound::' + a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); const { width: w, height: h } = phone.viewport, W = Math.min(w, h * .68), u = Math.min(W / 390, h / 640), water = h * .53;
const b = await (/webkit/.test(name) ? webkit.launch() : chromium.launch({ executablePath: process.env.CHROME_BIN, args: ['--autoplay-policy=user-gesture-required'] })), p = await (await b.newContext({ ...phone })).newPage(); p.on('pageerror', e => say('page error', String(e)));
await p.goto('http://localhost:' + port + '/arilice/'); await wait(2500); await p.touchscreen.tap(W * .155 + (w - W) / 2, water - 62 * u); await wait(900); await p.touchscreen.tap(w * .27, h * .62); await wait(500);
await p.mouse.move(120, 520); await p.mouse.down(); for (let i = 0; i < 160; i++) { await p.mouse.move(w / 2 + Math.sin(i / 9) * w * .38, 520); await wait(220); }   // one finger, never lifted
const s = await p.evaluate(() => __snd.sum()); say(name, 'a whole carol with one finger held down:', s);
const r = await p.evaluate(() => __snd.rows.filter((_, i) => i > 400 && i < 560).map(x => x[3])); say(name, 'limiter, dB, every 20 ms:', r.join(' '));
await p.mouse.up(); await b.close(); process.exit(0);
