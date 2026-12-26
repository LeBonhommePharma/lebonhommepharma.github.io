// every carol, for each player, start to end. Run one part at a time: node test/logic.mjs songs|alice|ariel|duo|misc
import { boot } from './env.mjs'; import { player } from './bot.mjs'; import assert from 'node:assert/strict'; const part = process.argv[2];
const slow = { speed: 300, lag: .28, miss: 10 }, mid = { speed: 550, lag: .18, miss: 8 }, fast = { speed: 1600, lag: .02 };
if (part === 'songs') {
  const e = await boot({ nodraw: true }); for (const s of e.api.SONGS) {
    const beats = s.end - e.api.LEAD, bars = s.chords.split(' ').length * s.per, gaps = s.melody.map((n, i) => n.m - s.harmony[i].m); assert(beats % s.bar === 0); assert(Math.abs(bars - beats) <= s.per);
    console.log(s.id, 'notes', s.melody.length, 'beats', beats, 'sec', (beats * s.spb).toFixed(0), 'second voice gap', Math.min(...gaps), '-', Math.max(...gaps));
  }
}
export async function hangAll(e, who) {                       // open and hang whatever is waiting, until the tree is back
  let c = 0, hung = 0; while (e.api.scene.name !== 'home' && c++ < 4000) {
    if (e.api.scene.state === 'gift') { e.frames(20); e.tap(195, 300); } else if (e.api.scene.state === 'hang') { const y = who === 'ariel' && e.api.scene.present.id < 8 ? 450 : 250; e.drag([195, 260], [180 + hung * 20, y]); hung++; } e.frames(1);
  } assert.equal(e.api.scene.name, 'home'); return hung;
}
async function playAll(who, k, skill) {
  const e = await boot({ nodraw: true }); e.api.go(e.api.Play(who, k)); const p = skill ? player(e, skill) : null, l = e.api.scene.lanes; let c = 0; while (e.api.scene.name === 'play' && c++ < 9000) e.frames(1, 17, p);
  assert.equal(e.api.scene.name, 'lights', who + k); assert(l.every(x => x.res.every(r => r > 0))); const all = l.every(x => x.res.every(r => r === 1)); const hung = await hangAll(e, who);
  const s = JSON.parse(e.store.get('arilice.v1')); assert.equal(s.run, null); assert.equal(s.gifts.length, 0); const won = s.orn.filter(o => [28, 29, 30, 31, 32].includes(o.id)).length; assert(won <= (who === 'duo' ? 1 : 0), `${who}: ${won} of the kinds won only together`); assert.equal(hung, (all ? 2 : 1) + won); assert.equal(s.orn.length, (all ? 2 : 1) + won); assert.equal(s.plays[who], 1); return l.map(x => Math.round(100 * x.res.filter(r => r === 1).length / x.res.length)).join('/');
}
if (['alice', 'ariel', 'duo'].includes(part)) for (let k = 0; k < 4; k++) console.log(part, 'song', k + 1, '% caught, first time [no hands | slow | medium | quick]:', (await Promise.all([null, slow, mid, fast].map(s => playAll(part, k, s)))).join(' | '));
if (part === 'misc') {
  { const e = await boot({ nodraw: true }); e.frames(1); e.press('duo'); e.frames(2); e.press('s0'); e.frames(2); const [a, b] = e.api.scene.lanes; e.fire('pointerdown', { clientX: 80, clientY: 150, pointerId: 7 }); e.fire('pointerdown', { clientX: 300, clientY: 550, pointerId: 8 }); e.frames(30); assert(a.x < .2 && b.x > .75); e.fire('pointermove', { clientX: 300, clientY: 150, pointerId: 7 }); e.frames(30); assert(a.x > .75 && b.x > .75); e.fire('pointermove', { clientX: 90, clientY: 100, pointerId: 8 }); e.frames(30); assert(a.x > .75 && b.x < .2, 'a finger keeps its own girl even over the line'); console.log('two fingers: ok'); }
  { const e = await boot({ nodraw: true }); e.frames(5); e.press('sound'); assert.equal(e.api.sound.on, false); e.frames(1); e.press('sound'); e.press('ariel'); e.frames(2); e.press('hair'); e.press('hair'); e.press('skin'); assert.deepEqual(e.api.save.style.ariel, { hat: 0, hair: 2, skin: 1 }); e.frames(1); assert(!e.api.hits.find(h => h.id === 'hat')); e.press('s3'); e.frames(60); e.press('pause'); e.frames(2); e.press('quit'); e.frames(2); assert.equal(e.api.scene.name, 'home'); console.log('buttons: ok');
    e.press('alice'); e.frames(2); e.press('s0'); e.frames(20); e.env.window.innerWidth = 844; e.env.window.innerHeight = 390; const was = { s: e.api.scene, t: e.api.scene.run.t, score: e.api.scene.run.score }; e.fire('resize'); e.frames(3); assert.equal(e.api.scene, was.s); assert(!e.api.scene.run.paused); assert(e.api.scene.run.t > was.t); assert(e.api.scene.run.score >= was.score); e.env.window.innerWidth = 390; e.env.window.innerHeight = 664; e.fire('resize'); e.frames(3); assert(!e.api.scene.run.paused); e.press('pause'); e.frames(3); assert(e.api.scene.run.paused); e.press('resume'); e.frames(3); assert(!e.api.scene.run.paused); console.log('turning the phone: ok'); }
  { const e = await boot({ nodraw: true, saved: { v: 1, lit: { 'alice:jingle': '1'.repeat(40) }, done: { 'alice:jingle': 1 }, orn: [{ id: 0, x: -.5, y: -.2 }], run: null } }); assert.equal(e.api.save.orn[0].g, 0); e.api.go(e.api.Play('alice', 0)); let c = 0; while (e.api.scene.name === 'play' && c++ < 9000) e.frames(1); assert(e.api.save.lit['alice:jingle'].startsWith('1'.repeat(40))); await hangAll(e, 'alice'); assert.equal(e.api.save.orn.length, 1); assert.deepEqual([e.api.save.orn[0].g, e.api.save.orn[0].x, e.api.save.orn[0].y], [1, -.5, -.2]); console.log('a replay keeps the lights and makes that decoration richer where it hangs: ok'); }
}
