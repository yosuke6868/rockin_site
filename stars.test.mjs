import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const page=readFileSync(new URL('./stars.html',import.meta.url),'utf8');
const script=page.match(/<script>([\s\S]*?)<\/script>/)[1];
const m=vm.runInNewContext(script.slice(0,script.lastIndexOf('\nui(catalog'))+'\n({m:model(catalog,patterns,sites),catalog,patterns,sites})');
const t=Date.parse('2026-12-05T21:00:00+09:00');
assert.equal(m.catalog.length,41);
for(let i=0;i<m.sites.length;i++)for(let j=0;j<24;j++)for(const s of m.m.sky(t+j*3600000,i)){assert(s.alt>=-90&&s.alt<=90);assert(s.az>=0&&s.az<360);if(s.alt>=0){const p=m.m.project(s.alt,s.az);assert(Math.hypot(p.x-200,p.y-200)<=174.0001)}}
assert(Math.abs(m.m.sky(t,0).find(s=>s.id==='pol').alt-35.68)<1);assert(m.m.sky(t,3).find(s=>s.id==='pol').alt<0);assert(m.m.available(t,0));assert(!m.m.available(Date.parse('2026-12-05T12:00:00+09:00'),0));assert.equal(m.m.parseTime(m.m.formatTime(t)),t);assert(Number.isNaN(m.m.parseTime('2026-02-30T21:00')));assert.equal(m.m.restore('["sir","bad","sir"]').join(),'sir');assert.equal(m.m.add(['sir'],'sir').length,1);console.log('star model regression passed');
