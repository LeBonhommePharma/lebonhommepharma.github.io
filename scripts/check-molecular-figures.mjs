// Verify every daily asset and remeasure the exported contact from its 3-D endpoints.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
const {rotation} = createRequire(import.meta.url)('../assets/dotd.js');
const root = new URL('../assets/hero-plate/', import.meta.url);
const json = name => JSON.parse(readFileSync(new URL(name,root),'utf8'));
const {drugs} = json('structures.json');
const index = json('posters/index.json');
const verified = new Set();
let withContact = 0;
for (const {slug,pdb} of rotation) {
  const id = pdb.toUpperCase();
  const d = drugs[slug];
  assert.equal(d.pdb,id,slug);
  const mark = index[id];
  assert.ok(Object.hasOwn(index,id),id);
  assert.equal(mark?.ligand ?? null,d.ligand ?? null,slug);
  if (verified.has(id)) continue;
  const m = json('posters/'+id+'.json');
  const image = suffix => assert.ok(statSync(new URL('posters/'+id+suffix+'.webp',root)).size>1024,id);
  image('');
  assert.ok(m.width>0 && m.chains.length && m.chains.every(c=>c.length>1 && c.every(v=>v.length===7 && v.every(Number.isFinite))),id);
  assert.equal(!!mark,!!m.contact,id);
  if(mark) {
    image('-contact');
    for (const [x,y] of [mark.point,mark.contact]) assert.ok(x>=0 && x<=1188 && y>=0 && y<=900,id);
    const [a,b] = m.contact.ends;
    const dist = (x,y)=>Math.hypot(...x.slice(0,3).map((v,i)=>v-y[i]));
    assert.ok(Math.abs(dist(a,b)-mark.distance)<.052,id);
    for(const [end,obj] of [[a,m.contact.lig],[b,m.contact.res]]) {
      assert.ok(obj.atoms.some(p=>dist(p,end)<.002),id);
      assert.ok(obj.bonds.every(([i,j])=>obj.atoms[i]&&obj.atoms[j]),id);
    }
    withContact++;
  }
  verified.add(id);
}
console.log(rotation.length+' entries, '+verified.size+' structures, '+withContact+' contacts verified.');
