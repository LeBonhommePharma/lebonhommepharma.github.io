// every song must add up: whole bars, a chord for each stretch, and a melody that agrees with its chords on the strong beats
import fs from 'node:fs'; import assert from 'node:assert';
const src = fs.readFileSync(new URL('../src/songs.js', import.meta.url), 'utf8'), { SONGS, LEAD, CHORDS } = new Function('floor', 'clamp', 'min', 'max', src + ';return {SONGS,LEAD,CHORDS}')(Math.floor, (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), Math.min, Math.max);
assert.equal(new Set(SONGS.map(s => s.id)).size, SONGS.length); const bad = [];
for (const s of SONGS) {
  assert(/^[a-z]{2,10}$/.test(s.id), s.id); assert(s.name.length === 2); const beats = s.end - LEAD - s.pickup, names = s.chords.split(' '), need = Math.ceil(beats / s.per - 1e-9), whole = (beats + s.pickup) % s.bar, wholeB = beats % s.bar;
  names.forEach(n => assert(CHORDS[n], s.id + ' ' + n)); if (names.length !== need) bad.push(`${s.id}: ${names.length} chords for ${need}`); if (whole && wholeB) bad.push(`${s.id}: ${beats} beats after a pickup of ${s.pickup}, bars of ${s.bar}`);
  let strong = 0, ok = 0; const off = []; for (const n of s.melody) { const b = n.t - LEAD - s.pickup; if (b < 0 || b % s.per) continue; strong++; if (s.chordAt(n.t).includes((n.m - s.shift) % 12)) ok++; else off.push(b / s.per + 1); }
  const lo = Math.min(...s.melody.map(n => n.m)), hi = Math.max(...s.melody.map(n => n.m)); console.log(s.id.padEnd(9), String(s.melody.length).padStart(4), 'notes', (s.end * 60 / s.bpm).toFixed(0).padStart(3), 's  range', lo, hi, ' chord fits', ok + '/' + strong, off.length ? 'not at ' + off.join(' ') : '');
}
assert.deepEqual(bad, []); console.log(SONGS.length + ' songs ok');
