import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {experienceGroups,experienceHomeLinks,experienceJumpLinks,experienceSearchData,experienceSections} from './experience-catalog.mjs';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const home=file('index.html'),page=file('catalog.html'),header=file('header.html');
const links=html=>[...html.matchAll(/ href="([^"]+)"/g)].map(m=>m[1]);
const categories=['vehicles','animals','small-plays','annex'];

test('home prioritizes the three transport experiences and Shibuya, not the old wall of cards',()=>{
  assert.ok(home.indexOf('<!-- VEHICLE_CARDS -->')<home.indexOf('href="/shibuya/walk"'));
  const cards=file('vehicle-cards.html');
  assert.deepEqual(links(cards),['/bayshore','/train','/flight']);
  assert.ok(!home.includes('class="projects-grid'));
  assert.deepEqual(links(experienceHomeLinks),categories.slice(1).map(id=>'/catalog#'+id));
  assert.match(home,/<details class="home-about shell" id="philosophy">/);
  assert.equal((header.match(/<details class="site-menu"/g)||[]).length,2);
  assert.ok(links(header).includes('/shibuya/walk'));
});

test('all former destination links still resolve from the same catalog and home search index',()=>{
  const paths=['/bayshore','/train','/flight','/ferry','/simulators/others','/aobane/','/shibuya/walk','/shibuya','/aquarium','/nereid/','/savanna','/stars','/sky-isle','/chaos-roulette','/phase-lock','/game','/crab','/lab','/travel','/fortune','/cutie','/religion/'];
  assert.deepEqual(links(experienceSections).sort(),paths.sort());
  assert.deepEqual(JSON.parse(experienceSearchData).map(row=>row[0]).sort(),paths);
  assert.equal(new Set(paths).size,paths.length);
  assert.deepEqual(links(experienceJumpLinks),categories.map(id=>'#'+id));
  for(const id of categories)assert.match(experienceSections,new RegExp('id="'+id+'"'));
  assert.match(page,/<!-- EXPERIENCE_SECTIONS -->/);
  assert.match(home,/<script id="experienceIndex" type="application\/json">/);
  assert.match(file('worker.js'),/return html\(catalog,env\)/);
});

test('catalog filters across groups, resets, and announces empty results',()=>{
  const input={value:'',addEventListener(name,fn){assert.equal(name,'input');this.update=fn}};
  const status={},jumps={},form={hidden:true};
  const groupElements=experienceGroups.map(({items,title})=>{
    const rows=items.map(item=>({dataset:{search:[...item.slice(1),title].join(' ')}}));
    return {rows,querySelectorAll:()=>rows};
  });
  const els={'catalog-search':form,'catalog-query':input,'catalog-status':status,'catalog-jumps':jumps};
  const document={getElementById:id=>els[id],querySelectorAll:()=>groupElements};
  runInNewContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],{document});
  assert.equal(form.hidden,false);
  assert.ok(groupElements.every(group=>!group.hidden));
  input.value='都市 パズル';input.update();
  assert.match(status.textContent,/該当/);
  assert.ok(groupElements.every(group=>group.hidden));
  input.value='大喜利';input.update();
  assert.equal(status.textContent,'1件');
  assert.equal(groupElements[2].rows[1].hidden,false);
  assert.equal(groupElements[0].hidden,true);
  assert.equal(jumps.hidden,true);
  input.value='';input.update();
  assert.ok(groupElements.every(group=>!group.hidden));
  assert.equal(jumps.hidden,false);
});
