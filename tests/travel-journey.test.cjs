const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');

function runTravel(html, stored={}, blocked=false){
 const src=html.match(/<script>([\s\S]*)<\/script>/)[1],nodes=new Map(),data=new Map(Object.entries(stored));
 class El{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.attributes={};this.dataset={};this.style={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.textContent='';}
  append(...xs){this.children.push(...xs)}
  replaceChildren(...xs){this.children=[...xs]}
  setAttribute(k,v){this.attributes[k]=String(v)}
  focus(){}
  get options(){return this.children.flatMap(x=>x.tagName==='optgroup'?x.children:x.tagName==='option'?[x]:[])}
  querySelectorAll(tag){return this.children.flatMap(c=>[...(c.tagName===tag?[c]:[]),...(c.querySelectorAll?c.querySelectorAll(tag):[])])}
 }
 for(const m of html.matchAll(/<([a-z][\w-]*)[^>]*\bid="([^"]+)"/g))nodes.set(m[2],new El(m[1]));
 nodes.get('region').value='all';nodes.get('repeat').value='avoid';
 const document={getElementById(id){if(nodes.has(id))return nodes.get(id);function find(e){if(e.id===id)return e;for(const child of e.children||[]){const f=find(child);if(f)return f}}for(const e of nodes.values()){const f=find(e);if(f)return f}return null},createElement:t=>new El(t),createTextNode:t=>({textContent:t}),querySelectorAll:()=>[],documentElement:{dataset:{}}};
 const localStorage={getItem:k=>{if(blocked)throw Error('blocked');return data.get(k)||null},setItem:(k,v)=>{if(blocked)throw Error('blocked');data.set(k,v)}};
 const get=new Function('document','localStorage','matchMedia','setTimeout',src+'\nreturn {all,tripFind,tripAdd,tripEdit,tripText,cleanTrip,getTrip:()=>trip,getVisited:()=>visited,getWishes:()=>wishes,pool,selectAtlas,update};');
 return {api:get(document,localStorage,()=>({matches:true}),()=>{throw Error('unexpected timer')}),nodes,data};
}
function verifyTravel(html,assert){
 const a=runTravel(html),{api,nodes,data}=a;let checks=0;
 const ok=(v,msg)=>{assert(v,msg);checks++};
 const el=id=>nodes.get(id),state=()=>api.getTrip();
 ok(api.all.length===47,'47 prefectures');ok(state().length===3,'default days');
 ok(el('tripDays').children.length===3,'3 day cards');ok(el('atlasGrid').children.length===8,'atlas still built');
 ok(api.pool().length===47,'unchanged initial draw pool');
 el('tripPref').value='東京都';el('tripDay').value='0';el('tripAdd').onclick();
 ok(api.tripFind('東京都').day===0,'direct add');
 ok(!api.tripAdd('東京都',1),'duplicate blocked');ok(!api.tripAdd('invalid',0),'invalid blocked');ok(!api.tripAdd('千葉県',7),'invalid day blocked');
 api.selectAtlas('千葉県');el('tripAtlas').onclick();ok(api.tripFind('千葉県').day===0,'atlas add');
 ok(api.tripEdit('千葉県','shift',-1),'shift up');ok(state().days[0][0].name==='千葉県','order changes');
 ok(!api.tripEdit('千葉県','shift',-1),'boundary blocked');
 ok(api.tripEdit('千葉県','note','海辺\nカフェ'),'note set');
 ok(api.tripText().includes('海辺\n     カフェ'),'multiline export');
 el('tripName').value='週末の旅';el('tripName').oninput();ok(api.tripText().startsWith('週末の旅'),'title export');
 ok(api.tripEdit('千葉県','moveDay',2),'move day');ok(api.tripFind('千葉県').day===2,'moved index');
 el('tripLength').value='1';el('tripLength').onchange();ok(state().length===3,'cannot truncate occupied day');
 el('tripLength').value='7';el('tripLength').onchange();ok(state().length===7,'grow length');
 el('tripDay').value='6';el('spin').onclick();const drawn=el('destination').textContent;
 if(!api.tripFind(drawn)){el('tripDraw').onclick();ok(api.tripFind(drawn).day===6,'draw result integration')}else ok(el('tripDraw').disabled,'duplicate draw disabled');
 ok(api.getVisited().size===0,'draw does not mark visited');
 el('atlasVisit').onclick();ok(api.getVisited().has(drawn),'visit toggle preserved');
 el('atlasWish').onclick();ok(api.getWishes().has(drawn),'wish toggle preserved');
 el('shortlistOnly').checked=true;api.update();ok(api.pool().length===1&&api.pool()[0]===drawn,'shortlist still works');
 const restored=runTravel(html,Object.fromEntries(data));
 ok(restored.api.getTrip().title==='週末の旅','title persisted');ok(restored.api.tripFind('千葉県').day===2,'day persisted');ok(restored.api.tripText().includes('海辺'),'note persisted');
 ok(restored.api.getVisited().has(drawn),'passport persisted');ok(restored.api.getWishes().has(drawn),'wishes persisted');
 ok(api.tripEdit('千葉県','remove'),'delete');ok(!api.tripFind('千葉県'),'removed');
 const dirty=api.cleanTrip({title:'x'.repeat(100),length:1,days:[[{name:'東京都',note:'a'.repeat(200)},{name:'unknown'}],[],[{name:'東京都'},{name:'大阪府'}]]});
 ok(dirty.title.length===60&&dirty.days[0][0].note.length===160,'sanitize lengths');
 ok(dirty.length===3&&dirty.days[0].length===1&&dirty.days[2].length===1,'sanitize bad names and duplicates; preserve occupied days');
 const b=runTravel(html,{},true);ok(b.api.tripAdd('北海道',0),'storage failure remains playable');ok(b.nodes.get('tripStorage').textContent.includes('保存できません'),'storage warning');
 return checks;
}

test('travel itinerary and passport integration',()=>{verifyTravel(readFileSync(join(__dirname,'../travel.html'),'utf8'),assert.ok)});
