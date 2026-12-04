import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./header.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const ids=[...html.matchAll(/id="([^"]+)"/g)].map(x=>x[1]);
const themeIds=[...html.matchAll(/data-choice="([^"]+)"/g)].map(x=>x[1]);
function setup({saved='american',fixed='',legacy=false,deny=false,path='/'}={}){
 class E {
  constructor(){this.dataset={};this.attrs={};this.handlers={};this.open=false;this.hidden=true;this.focused=false;}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f)}
  emit(k,event={preventDefault(){}}){for(const f of this.handlers[k]??[])f(event)}
  focus(){this.focused=true}
  close(){this.open=false;this.emit('close')}
  showModal(){this.open=true}
  contains(){return false}
  querySelector(){return this.summary}
 }
 const elements=Object.fromEntries(ids.map(id=>[id,new E()]));
 const get=id=>elements[id],root=new E(),doc=new E(),choices=themeIds.map(id=>Object.assign(new E(),{dataset:{choice:id}}));
 if(fixed)root.dataset.fixedTheme=fixed;
 const menus=ids.filter(x=>x.endsWith('Menu')).map(id=>Object.assign(get(id),{summary:new E()}));
 const links=[...html.matchAll(/<a[^>]*href="([^"]+)"/g)].map(m=>Object.assign(new E(),{attrs:{href:m[1]}}));
 get('siteHeader').querySelectorAll=q=>q==='a'?links:menus;
 get('deskThemeDialog').querySelectorAll=()=>choices;
 if(legacy)get('deskThemeDialog').showModal=undefined;
 doc.getElementById=get;doc.documentElement=root;
 let value=saved,writes=0;
 const storage={getItem(){if(deny)throw Error('denied');return value},setItem(k,v){if(deny)throw Error('denied');writes++;value=v}};
 new Function('document','location','localStorage',script)(doc,{pathname:path},storage);
 return {get,root,doc,choices,menus,links,storage:()=>({value,writes}),click:id=>get(id).emit('click')};
}
function run(){
 let n=0;const eq=(a,b)=>{assert.deepEqual(a,b);n++};
 eq(/<header id="siteHeader">[\s\S]*?<dialog id="deskThemeDialog"[\s\S]*?<\/dialog>\s*<\/header>/.test(html),true);eq(ids.length,new Set(ids).size);eq(themeIds.length,9);eq(new Set(themeIds).size,9);
 for(const id of themeIds){
  const a=setup({saved:id});eq(a.root.dataset.theme,id);eq(a.get('themeButton').hidden,false);
  a.menus[0].open=true;a.click('themeButton');eq(a.get('deskThemeDialog').open,true);eq(a.menus[0].open,false);
  eq(a.choices.filter(c=>c.attrs['aria-pressed']==='true').map(c=>c.dataset.choice),[id]);
  eq(a.choices.find(c=>c.dataset.choice===id).focused,true);
  const other=a.choices.find(c=>c.dataset.choice!==id),before=a.storage();
  other.emit('click');eq(a.root.dataset.theme,other.dataset.choice);eq(a.storage(),before);
  a.click('deskThemeCancel');eq(a.root.dataset.theme,id);eq(a.storage(),before);eq(a.get('deskThemeDialog').open,false);eq(a.get('themeButton').focused,true);
  a.click('themeButton');other.emit('click');a.click('deskThemeApply');eq(a.storage().value,other.dataset.choice);eq(a.root.dataset.theme,other.dataset.choice);eq(a.storage().writes,before.writes+1);
  a.click('themeButton');a.choices.find(c=>c.dataset.choice===id).emit('click');a.get('deskThemeDialog').emit('cancel');eq(a.root.dataset.theme,other.dataset.choice);
  a.click('themeButton');a.choices.find(c=>c.dataset.choice===id).emit('click');a.click('deskThemeClose');eq(a.root.dataset.theme,other.dataset.choice);
 }
 for(const fixed of ['pink','rail','ocean']){const a=setup({fixed});eq(a.root.dataset.theme,fixed);eq(a.get('themeButton').hidden,true);eq(a.storage().writes,0);a.click('themeButton');eq(a.get('deskThemeDialog').open,false)}
 const denied=setup({deny:true});denied.click('themeButton');denied.choices[2].emit('click');denied.click('deskThemeApply');eq(denied.root.dataset.theme,themeIds[2]);
 const invalid=setup({saved:'bad'});eq(invalid.root.dataset.theme,'american');
 const legacy=setup({legacy:true});legacy.click('themeButton');eq(legacy.root.dataset.theme,themeIds[1]);eq(legacy.storage().value,themeIds[1]);
 const nav=setup({path:'/train'});eq(nav.links.find(x=>x.attrs.href==='/train').attrs['aria-current'],'page');eq(nav.get('simulatorTab').dataset.categoryActive,'');nav.menus[0].open=true;nav.menus[1].open=true;nav.menus[1].emit('toggle');eq(nav.menus[0].open,false);nav.doc.emit('keydown',{key:'Escape',preventDefault(){}});eq(nav.menus[1].open,false);
 return n;
}
test('theme gallery, persistence, fixed themes and navigation',()=>{console.log(run()+' assertions')});
