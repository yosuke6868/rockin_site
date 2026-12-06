import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {experienceGroups,experienceHomeLinks,experienceJumpLinks,experienceSearchData,experienceSections} from './experience-catalog.mjs';
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const home=file('index.html'),page=file('catalog.html'),header=file('header.html');
const links=html=>[...html.matchAll(/ href="([^"]+)"/g)].map(m=>m[1]);
const categories=['vehicles','animals','small-plays','annex'];

test('home leads with 38F and Shibuya, with philosophy and the work areas visible',()=>{
  assert.deepEqual(links(home.match(/<section class="lab-hero"[\s\S]+?<\/section>/)[0]), ['#projects', '#philosophy', '/38f', '/shibuya/walk']);
  assert.ok(home.indexOf('href="/shibuya/walk"')<home.indexOf('<!-- VEHICLE_CARDS -->'));
  const cards=file('vehicle-cards.html');
  assert.deepEqual(links(cards),['/bayshore','/train','/flight']);
  assert.ok(!home.includes('class="projects-grid'));
  assert.deepEqual(links(experienceHomeLinks),categories.map(id=>'/catalog#'+id));
  assert.match(home,/<section class="mission" id="philosophy"/);
  assert.equal((header.match(/<details class="site-menu"/g)||[]).length,2);
  assert.ok(links(header).includes('/shibuya/walk'));
});

test('all former destination links still resolve from the same catalog and home search index',()=>{
  const paths=['/bayshore','/train','/flight','/ferry','/simulators/others','/aobane/','/shibuya/walk','/shibuya','/aquarium','/nereid/','/savanna','/stars','/beppan','/sky-isle','/chaos-roulette','/phase-lock','/game','/crab','/lab','/38f','/travel','/fortune','/cutie','/religion/'];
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
  const element=()=>({attributes:{},children:[],addEventListener(){},setAttribute(name,value){this.attributes[name]=value},append(child){this.children.push(child)}});
  const input={value:'',addEventListener(name,fn){assert.equal(name,'input');this.update=fn}};
  const tabs=['all','favorites','recent'].map(scope=>({...element(),dataset:{scope}}));
  const status={},jumps={querySelectorAll:()=>categories.map(()=>({dataset:{}}))},form={hidden:true,querySelectorAll:()=>tabs};
  const groupElements=experienceGroups.map(({items,title})=>{
    const rows=items.map(item=>({...element(),dataset:{search:[...item.slice(1),title].join(' ')},querySelector(selector){
      return {a:{getAttribute:name=>name==='href'?item[0]:null},strong:{textContent:item[1]},span:{textContent:item[2]}}[selector];
    }}));
    return {rows,querySelectorAll:()=>rows};
  });
  const els={'catalog-search':form,'catalog-query':input,'catalog-status':status,'catalog-jumps':jumps,
    'catalog-pick':{},'catalog-pick-link':{},'catalog-pick-description':{},'catalog-pick-next':element()};
  const document={getElementById:id=>els[id],querySelectorAll:()=>groupElements,createElement:element,addEventListener(){}};
  runInNewContext(page.match(/<script>([\s\S]*?)<\/script>/)[1],{document,window:{addEventListener(){}},localStorage:{getItem:()=>null}});
  assert.equal(form.hidden,false);
  assert.equal(tabs[0].attributes['aria-pressed'],'true');
  assert.ok(groupElements.every(group=>!group.hidden));
  input.value='都市 パズル';input.update();
  assert.match(status.textContent,/該当/);
  assert.ok(groupElements.every(group=>group.hidden));
  input.value='大喜利';input.update();
  assert.equal(status.textContent,'1件');
  assert.deepEqual(groupElements[2].rows.filter(row=>!row.hidden).map(row=>row.querySelector('a').getAttribute('href')),['/chaos-roulette']);
  assert.equal(groupElements[0].hidden,true);
  assert.equal(jumps.hidden,true);
  input.value='';input.update();
  assert.ok(groupElements.every(group=>!group.hidden));
  assert.equal(jumps.hidden,false);
});
