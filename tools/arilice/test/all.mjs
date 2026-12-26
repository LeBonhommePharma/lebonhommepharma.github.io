/* every test of this page, side by side.   node test/all.mjs [words to look for in a test's name]
   LIVE=file is the page as it is online now: a save it wrote has to open in this one with every decoration in place. Without it those tests are not run, and that is said.
   The database file has its own: store.sh. */
import { spawn } from 'node:child_process'; import os from 'node:os'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url)), want = process.argv.slice(2), live = process.env.LIVE, list = {
  voice: ['close', 'live', 'silent', 'boost', 'dodge', 'two', 'mic'], songs: [''], sound: [''], logic: ['songs', 'misc'], save: ['site', 'late', 'link', 'old'], tabs: ['one', 'two', 'poorer', 'late', 'start', 'said'], roster: ['names', 'alone'],
  new: ['who', 'mine', 'trees', 'wait', 'carry', 'score', 'gifts', 'power', 'worlds', 'touch', 'match', 'apart', 'clear 0', 'clear 1', 'clear 2', 'clear 3'], board: ['show', 'look', 'cheat'],
  pair: ['live', 'join', 'first', 'alone', 'race', 'drop', 'half', 'stale'], both: ['pay', 'gifts', 'shine', 'chance'],
  turn: ['song', 'play', 'screens', 'smooth'], tilt: ['lean', 'hold', 'turn', 'finger', 'ask', 'first', 'play'], feel: ['buzz', 'burst', 'sound', 'steady', 'voice', 'slow'],
  careful: ['oldtab', 'starts', 'clock', 'strange', 'mate', 'line', 'again', 'copy', 'mic', 'asked', 'lean', 'fingers', 'blank'],
};
const jobs = Object.entries(list).flatMap(([f, parts]) => parts.map(p => ({ f, p, name: (f + ' ' + p).trim() }))).filter(j => !want.length || want.some(w => j.name.includes(w)));
/* a part that is in a file and not in the list above would never be run */
for (const [f, parts] of Object.entries(list)) for (const [, p] of fs.readFileSync(path.join(here, f + '.mjs'), 'utf8').matchAll(/part === '(\w+)'/g)) if (!parts.some(q => q.split(' ')[0] === p)) { console.error(`${f} ${p} is not in the list`); process.exit(1); }
let bad = 0, ran = 0; const skipped = [], t0 = Date.now(), one = j => new Promise(done => { const t = Date.now(), out = [], c = spawn(process.execPath, [path.join(here, j.f + '.mjs'), ...j.p.split(' ').filter(Boolean)], { env: process.env }), stop = setTimeout(() => { out.push('stopped after 240 seconds'); c.kill('SIGKILL'); }, 240e3); for (const s of [c.stdout, c.stderr]) s.on('data', d => out.push(d)); c.on('close', code => { clearTimeout(stop); ran++; const text = out.join(''), oks = text.trim().split('\n'); if (code || !text.trim()) { bad++; console.log(`FAILED ${j.name}\n${text.slice(-3000)}`); } else console.log(`passed ${j.name} (${((Date.now() - t) / 1000).toFixed(1)} s)${process.env.TELL ? '\n   ' + oks.join('\n   ') : ''}`); done(); }); });
const queue = jobs.filter(j => { const needs = fs.readFileSync(path.join(here, j.f + '.mjs'), 'utf8').includes('process.env.LIVE'); if (needs && !live) skipped.push(j.name); return !needs || live; }); await Promise.all(Array.from({ length: +process.env.HANDS || os.availableParallelism() }, async () => { while (queue.length) await one(queue.shift()); }));
if (skipped.length) console.log('NOT RUN, no LIVE page given:', skipped.join(', ')); console.log(`${ran - bad} of ${ran} passed in ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad || !ran ? 1 : 0);
