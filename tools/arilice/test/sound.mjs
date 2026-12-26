// the sound must come back by itself, whatever stopped it, while one finger stays on the glass
import { boot } from './env.mjs'; import assert from 'node:assert';
const e = await boot({ nodraw: true }), S = () => e.api.sound; e.tap(200, 640); e.frames(60); const rest = e.audio.live; assert.equal(e.audio.now.state, 'running', 'the first touch starts it');
e.api.go(e.api.Play('alice', 0)); e.frames(30); e.fire('pointerdown', { clientX: 150, clientY: 560 }); let i = 0; const steer = n => e.frames(n, 1000 / 60, () => e.fire('pointermove', { clientX: 195 + 130 * Math.sin(i++ / 30), clientY: 560 })), tick = () => e.sleep(2);
steer(240); assert(e.log.length > 5, 'notes play');
e.audio.stop(); steer(1); assert.equal(e.audio.now.state, 'interrupted'); steer(30); await tick(); assert.equal(e.audio.now.state, 'running', 'back within half a second, finger still down');
let n = e.log.length; steer(240); assert(e.log.length > n + 5, 'and the notes with it');
e.audio.freeze(); const t = e.audio.now.currentTime; for (let k = 0; k < 40; k++) { steer(3); await tick(); } assert(e.audio.now.currentTime > t + .5, 'a clock that stood still moves again'); assert.equal(e.audio.made.length, 1);
e.audio.stuck = true; e.audio.freeze(); for (let k = 0; k < 220; k++) { steer(3); await tick(); } assert(e.audio.made.length === 2, 'nothing else helps: a new one, once: ' + e.audio.made.length); assert.equal(e.audio.now.state, 'running'); e.audio.stuck = false;
e.audio.deaf = true; e.audio.stop(); const a = e.audio.asked; steer(60 * 20); assert(e.audio.asked - a < 20 && e.audio.asked - a > 5, 'while the phone says no, ask now and then: ' + (e.audio.asked - a)); e.audio.deaf = false; steer(180); await tick(); assert.equal(e.audio.now.state, 'running', 'a call that ends');
steer(60 * 60); e.fire('pointerup', { clientX: 150, clientY: 560 }); e.api.go(e.api.Home()); e.frames(240); assert(e.audio.live <= rest * e.audio.made.length, 'nothing piles up: ' + e.audio.live + ' vs ' + rest);
S().on = false; n = e.log.length; S().tap(); assert.equal(e.log.length, n, 'off is silent'); S().on = true; S().tap(); assert(e.log.length > n, 'on plays'); console.log('sound ok'); process.exit(0);
