import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {experienceSearchData} from './experience-catalog.mjs';
const header=readFileSync(new URL('./header.html',import.meta.url),'utf8');
const script=header.match(/<script id="deskLibraryClient">([\s\S]*?)<\/script>/)[1];
const items=JSON.parse(experienceSearchData);
function setup(path='/',seed={},blocked=false){
 const store=new Map(Object.entries(seed)),events=[];
 class Element{
  constructor(){this.listeners={};this.attrs={};this.children=[];this.value='';this.dataset={};this.open=false}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}
  fire(name,event={}){for(const fn of this.listeners[name]||[])fn(event)}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]??null}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  focus(){events.push(this)}
  showModal(){this.open=true}
  close(){this.open=false;this.fire('close')}
  getClientRects(){return [1]}
 }
 const elements=Object.fromEntries(['Open','Dialog','Query','Results','Status','Data','Close'].map(id=>['deskLibrary'+id,new Element()]));
 const e=id=>elements['deskLibrary'+id];e('Data').textContent=experienceSearchData;
 const tabs=['all','favorites','recent'].map(scope=>Object.assign(new Element(),{dataset:{libraryScope:scope}}));
 e('Dialog').querySelectorAll=()=>tabs;
 const document=new Element(),window=new Element();document.getElementById=id=>elements[id];document.createElement=()=>new Element();document.querySelector=()=>document.otherDialog||null;document.querySelectorAll=()=>[];document.dispatchEvent=event=>events.push(event);
 const localStorage={getItem:k=>{if(blocked)throw Error('blocked');return store.get(k)??null},setItem:(k,v)=>{if(blocked)throw Error('blocked');store.set(k,v)}};
 const location=new URL('https://desk.test'+path);
 runInNewContext(script,{document,window,location,URL,localStorage,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}}});
 const click=el=>el.fire('click',{button:0,preventDefault(){this.prevented=true}});
 const paths=()=>Array.from(e('Results').children,row=>row.children[0].href);
 const visit=href=>document.fire('click',{button:0,target:{closest:()=>({getAttribute:()=>href})}});
 return {e,tabs,store,document,window,events,click,paths,visit};
}
const rk='mentor-desk-launch-recent-v1',fk='mentor-desk-library-favorites-v1';
test('catalog, normalized search, favorite add/remove, focus and keyboard',()=>{
 const a=setup();a.click(a.e('Open'));assert.equal(a.e('Dialog').open,true);assert.deepEqual(a.paths(),items.map(x=>x[0]));
 for(const [path,title,words] of items){a.e('Query').value=title;a.e('Query').fire('input');assert.ok(a.paths().includes(path))}
 a.e('Query').value='３Ｄ　箱庭';a.e('Query').fire('input');assert.deepEqual(a.paths(),['/sky-isle']);
 a.click(a.e('Results').children[0].children[1]);assert.deepEqual(JSON.parse(a.store.get(fk)),['/sky-isle']);
 a.click(a.tabs[1]);assert.deepEqual(a.paths(),['/sky-isle']);
 a.click(a.e('Results').children[0].children[1]);assert.deepEqual(a.paths(),[]);assert.equal(a.events.at(-1),a.e('Query'));
 a.click(a.e('Close'));assert.equal(a.e('Dialog').open,false);assert.equal(a.events.at(-1),a.e('Open'));
 a.document.fire('keydown',{ctrlKey:true,key:'k',preventDefault(){}});assert.equal(a.e('Dialog').open,true);
 a.e('Query').value='存在しない検索語';a.e('Query').fire('input');assert.deepEqual(a.paths(),[]);
});
test('direct entry and canonical links, unique bounded history, external and fragment exclusion',()=>{
 const a=setup('/aquarium.html');assert.deepEqual(JSON.parse(a.store.get(rk)),['/aquarium']);
 a.visit('https://elsewhere.test/train');a.visit('#a');assert.deepEqual(JSON.parse(a.store.get(rk)),['/aquarium']);
 for(const [path] of items)a.visit(path);
 assert.deepEqual(JSON.parse(a.store.get(rk)),items.slice(-12).map(x=>x[0]).reverse());
 a.visit('/aobane/index.html');assert.equal(JSON.parse(a.store.get(rk))[0],'/aobane/');
 a.click(a.e('Open'));a.click(a.tabs[2]);assert.deepEqual(a.paths(),JSON.parse(a.store.get(rk)));
 a.window.fire('pageshow',{persisted:true});assert.equal(JSON.parse(a.store.get(rk))[0],'/aquarium');
});
test('legacy data, invalid records, cross-tab refresh, storage denied and modal exclusion',()=>{
 const a=setup('/',{[rk]:'{bad',[fk]:JSON.stringify(['/stars','/stars','https://evil.test',null])});
 a.click(a.e('Open'));assert.deepEqual(a.paths(),['/stars']);
 a.store.set(fk,'["/train"]');a.window.fire('storage',{key:fk});assert.deepEqual(a.paths(),['/train']);
 a.click(a.e('Close'));a.document.otherDialog={};a.click(a.e('Open'));assert.equal(a.e('Dialog').open,false);
 const b=setup('/',{},true);b.click(b.e('Open'));b.click(b.e('Results').children[0].children[1]);b.click(b.tabs[1]);assert.deepEqual(b.paths(),['/bayshore']);
 b.visit('/train');b.click(b.tabs[2]);assert.deepEqual(b.paths(),['/train']);
});
test('worker supplies separate JSON markers and home uses shared history without duplicate writers',()=>{
 const worker=readFileSync(new URL('./worker.js',import.meta.url),'utf8'),home=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.match(worker,/replace\('<!-- DESK_LIBRARY_DATA -->', \(\) => experienceSearchData\)/);
 assert.match(worker,/replace\('<!-- EXPERIENCE_SEARCH_DATA -->', \(\) => experienceSearchData\)/);
 assert.match(home,/desk-library-recent/);
 assert.doesNotMatch(home,/localStorage\.setItem\(key,JSON\.stringify\(history\)\)/);
});
