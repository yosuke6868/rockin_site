import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('./header.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const expected=['american','wa','mario','mac','christmas','halloween','toy','comic','letter'];

function setup({saved, fixed, deny=false}={}){
 class Element {
  dataset={};
  attrs={};
  handlers={};
  hidden=true;
  open=false;
  setAttribute(key,value){this.attrs[key]=value}
  addEventListener(key,fn){(this.handlers[key]??=[]).push(fn)}
  click(){for(const fn of this.handlers.click??[])fn()}
 }
 const root=new Element(), button=new Element(), menu=new Element();
 if(fixed)root.dataset.fixedTheme=fixed;
 const elements={siteHeader:{querySelectorAll:query=>query==='a'?[]:[menu]},themeButton:button};
 const document={documentElement:root,getElementById:id=>elements[id],addEventListener(){}};
 let stored=saved;
 const storage={
  getItem(key){assert.equal(key,'mentor-desk-theme');if(deny)throw Error('unavailable');return stored},
  setItem(key,value){assert.equal(key,'mentor-desk-theme');if(deny)throw Error('unavailable');stored=value},
 };
 new Function('document','location','localStorage',script)(document,{pathname:'/'},storage);
 return {root,button,menu,stored:()=>stored};
}

test('theme button applies all nine themes in order without a dialog and wraps',()=>{
 const a=setup();
 assert.doesNotMatch(html,/id="deskThemeDialog"/);
 assert.equal(a.root.dataset.theme,'american');
 assert.equal(a.button.hidden,false);
 assert.equal(a.button.attrs['aria-haspopup'],undefined);
 a.menu.open=true;
 for(const id of [...expected.slice(1),expected[0]]){
  a.button.click();
  assert.equal(a.root.dataset.theme,id);
  assert.equal(a.stored(),id);
  assert.equal(a.menu.open,false);
 }
});

test('theme button resumes saved choices, respects fixed themes and works without storage',()=>{
 const saved=setup({saved:'comic'});
 assert.equal(saved.root.dataset.theme,'comic');
 saved.button.click();
 assert.equal(saved.root.dataset.theme,'letter');
 assert.match(saved.button.attrs['aria-label'],/おてがみ/);
 const fixed=setup({saved:'wa',fixed:'ocean'});
 fixed.button.click();
 assert.equal(fixed.button.hidden,true);
 assert.equal(fixed.root.dataset.theme,'ocean');
 assert.equal(fixed.stored(),'wa');
 for(const a of [setup({saved:'bad'}),setup({deny:true})]){
  assert.equal(a.root.dataset.theme,'american');
  a.button.click();
  assert.equal(a.root.dataset.theme,'wa');
 }
});
