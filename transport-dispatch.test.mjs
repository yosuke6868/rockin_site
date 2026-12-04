import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('./simulators.html',import.meta.url),'utf8');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function harness({stored='[]',blocked=false,hash='',approve=true}={}){
 const make=()=>({dataset:{},hidden:false,disabled:false,children:[],textContent:'',href:'',attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,f){this.listeners[k]=f},append(...xs){this.children.push(...xs)},replaceChildren(){this.children=[]}});
 const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],make()]));
 const choices=[...html.matchAll(/data-dispatch-plan="([^"]+)"/g)].map(m=>Object.assign(make(),{dataset:{dispatchPlan:m[1]}}));
 let raw=stored,redirect='',pageshow;
 const storage={getItem(){if(blocked)throw Error('blocked');return raw},setItem(k,v){if(blocked)throw Error('blocked');raw=v},removeItem(){if(blocked)throw Error('blocked');raw='[]'}};
 const doc={getElementById:id=>ids.get(id),querySelectorAll:()=>choices,createElement:make};
 const loc={hash,search:'?x=1',replace(v){redirect=v}};
 new Function('document','localStorage','location','window','confirm',source)(doc,storage,loc,{addEventListener(k,f){pageshow=f}},()=>approve);
 const click=(id,href,card=false,prevented=false)=>ids.get('main').listeners.click({defaultPrevented:prevented,target:{closest:()=>({dataset:{launch:id},classList:{contains:()=>card},getAttribute:()=>href})}});
 return {ids,choices,click,read:()=>JSON.parse(raw),redirect:()=>redirect,pageshow:()=>pageshow({persisted:true}),setRaw:v=>{raw=v}};
}
const run=()=>{
 const h=harness(),g=id=>h.ids.get(id);
 assert.equal(h.choices.length,7);
 assert.equal(g('dispatch-interactive').hidden,false);
 assert.equal(g('dispatch-resume').hidden,true);
 for(const b of h.choices){b.listeners.click();assert.equal(b.attrs['aria-pressed'],'true');assert.equal(h.choices.filter(x=>x.attrs['aria-pressed']==='true').length,1);assert.ok(g('dispatch-name').textContent);assert.ok(['/bayshore','/bayshore#shutoNetwork','/train','/flight'].includes(g('dispatch-go').href));assert.equal(g('dispatch-go').dataset.launch,b.dataset.dispatchPlan);}
 h.click('road-map');h.click(undefined,'/train',true);h.click('air-gates');assert.equal(g('dispatch-count').textContent,'3 / 3');assert.equal(g('dispatch-resume-link').href,'/flight');assert.equal(g('dispatch-list').children.length,3);
 h.click('bogus');h.click('road-map',null,false,true);assert.equal(h.read().length,3);
 for(let i=0;i<12;i++)h.click('road-tour');assert.equal(h.read().length,8);assert.equal(g('dispatch-list').children.length,5);assert.equal(g('dispatch-count').textContent,'1 / 3');
 h.setRaw(JSON.stringify([{id:'rail-cab',at:100}]));h.pageshow();assert.equal(g('dispatch-resume-link').href,'/train');
 g('dispatch-clear').listeners.click();assert.equal(h.read().length,0);assert.equal(g('dispatch-resume').hidden,true);
 const invalid=harness({stored:'[null,{},{"id":"road-tour","at":-1},{"id":"road-map","at":100},{"id":"bad","at":100}]'});assert.equal(invalid.ids.get('dispatch-list').children.length,1);
 const corrupt=harness({stored:'bad json'});assert.equal(corrupt.ids.get('dispatch-empty').hidden,false);
 const blocked=harness({blocked:true});blocked.click('road-map');assert.equal(blocked.ids.get('dispatch-resume-link').href,'/bayshore#shutoNetwork');
 const cancel=harness({approve:false});cancel.click('rail-easy');cancel.ids.get('dispatch-clear').listeners.click();assert.equal(cancel.read().length,1);
 for(const hash of ['#studio-library','#drive','#operate','#play','#study'])assert.equal(harness({hash}).redirect(),'/simulators/others?x=1'+hash);
 assert.equal((html.match(/<!-- SHARED_HEADER -->/g)||[]).length,1);assert.equal((html.match(/<!-- VEHICLE_CARDS -->/g)||[]).length,1);
 assert.ok(html.includes('href="/simulators/others"'));
};
test('transport dispatch selection, links, history, storage, legacy redirects',run);
