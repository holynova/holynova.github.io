import assert from 'node:assert/strict';
import { readFile,stat } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const catalog = JSON.parse(await readFile(new URL('data/repos.json',root),'utf8'));
const projects = catalog.categories.flatMap(c => c.repos);
const safe = (value,prefix) => typeof value==='string' && value.startsWith(prefix + '/') &&
  /^[\w./-]+$/.test(value) && !value.split('/').includes('..');
async function asset(path,prefix) {
  assert.ok(safe(path,prefix), 'Unsafe local media path: ' + path);
  assert.ok((await stat(new URL(path,root))).size > 0,'Empty media: ' + path);
}
let portraits=0,videos=0,interactive=0;
for(const p of projects) {
  const m=p.media;
  if(!m)continue;
  if(m.width !== undefined || m.height !== undefined) {
    assert.ok(Number.isInteger(m.width) && m.width>0 && Number.isInteger(m.height) && m.height>0,p.name+' invalid dimensions');
    portraits+=Number(m.height>m.width);
  }
  if(m.mobilePoster)await asset(m.mobilePoster,'screenshots');
  if(!m.preview)continue;
  assert.ok(p.cover||p.screenshot,p.name+' requires a poster');
  if(m.preview.type==='video') {
    assert.ok(m.preview.src.endsWith('.mp4'),p.name+' requires MP4');
    await asset(m.preview.src,'previews');
    assert.ok(m.preview.duration>0&&m.preview.duration<=12,p.name+' preview duration outside 1–12s');
    videos++;
  } else {
    assert.equal(m.preview.type,'interactive');
    assert.equal(m.preview.id,'falling-text');
    interactive++;
  }
}
console.log('Card media verified: '+portraits+' portrait dimensions, '+videos+' video previews, '+interactive+' mini demos.');
