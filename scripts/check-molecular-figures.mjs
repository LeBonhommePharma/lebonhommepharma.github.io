// Verify every daily asset and remeasure the exported contact from its 3-D endpoints.
// Recompute where the pointer names the ligand in each close-up.
// Then verify the dark-theme ink masks against the stills they were derived from.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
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
    // The homepage opens on the close-up and names the ligand there. `focus` is the ligand
    // atom nearest the ligand's centroid, projected into the pointer's 1188 x 900 frame
    // (scripts/derive-figure-focus.py). Recomputed here so it cannot drift from the geometry.
    const atoms = m.contact.lig.atoms;
    const centre = [0,1,2].map(k=>atoms.reduce((sum,p)=>sum+p[k],0)/atoms.length);
    let nearest = atoms[0], least = Infinity;
    for (const p of atoms) {
      const d = [0,1,2].reduce((sum,k)=>sum+(p[k]-centre[k])**2,0);
      if (d<least) { nearest = p; least = d; }
    }
    const scale = 1188/m.contact.width;
    assert.deepEqual(mark.focus,[Math.floor(594+nearest[0]*scale+.5),Math.floor(450-nearest[1]*scale+.5)],id+' focus is stale: run scripts/derive-figure-focus.py');
    assert.ok(['tl','tr','bl','br'].includes(mark.focusLabel),id+' focusLabel');
    withContact++;
  }
  verified.add(id);
}
// Figure ink. tokens.css draws ligand carbons in --fig-ink, which follows the text
// colour. The PyMOL stills were rendered once, for the light theme, so the page
// paints the token through a mask in the dark theme. A still with a ligand needs
// a mask, a ligand-free still must not have one, every close-up has one, and
// ink.json pins each mask to the exact still it was derived from
// (scripts/derive-figure-ink.py).
const ink = json('ink.json');
const sha = name => createHash('sha256').update(readFileSync(new URL(name,root))).digest('hex');
const stills = [...verified].map(id=>['posters/'+id+'.webp',!!index[id]])
  .concat([...verified].filter(id=>index[id]).map(id=>['posters/'+id+'-contact.webp',true]))
  .concat(['ribbon','surface','pocket'].map(view=>['1stp-'+view+'.webp',true]));
let masks = 0;
for (const [name,hasLigand] of stills) {
  const entry = ink[name];
  assert.ok(entry,name+' is missing from ink.json');
  assert.equal(entry.sha256,sha(name),name+' changed after its ink mask was derived');
  const maskName = name.replace(/\.webp$/,'.ink.webp');
  assert.equal(entry.ink,hasLigand?maskName:null,name);
  assert.equal(existsSync(new URL(maskName,root)),hasLigand,maskName);
  if (hasLigand) { assert.ok(statSync(new URL(maskName,root)).size>256,maskName); masks++; }
}
const page = readFileSync(new URL('../../index.html',root),'utf8');
for (const view of ['ribbon','surface','pocket'])
  assert.ok(page.includes('--ink:url(/assets/hero-plate/1stp-'+view+'.ink.webp)'),'index.html does not ink the '+view+' still');
assert.ok(page.includes("(zoomed()?'-contact':'')+'.ink.webp\")'"),'index.html does not ink the daily poster and its close-up');
assert.ok(page.includes('record.focus,name,record.focusLabel'),'index.html does not name the ligand at its close-up anchor');
console.log(rotation.length+' entries, '+verified.size+' structures, '+withContact+' contacts verified, '+masks+' ink masks current.');
