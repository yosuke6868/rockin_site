import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const html=readFileSync(new URL('../stars.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const cur=new Function(script.slice(0,script.lastIndexOf("\nui("))+";return {catalog,patterns,sites,model,ui}")();
test('observation desk planning and DOM integration',()=>{const old={...cur,model:cur.model};(function suite(old,cur,html){
 let count=0;function ok(v,msg){count++;if(!v)throw Error(msg)}
 const {catalog,patterns,sites,model,ui}=cur;const m=model(catalog,patterns,sites),prev=old.model(old.catalog,old.patterns,old.sites);
 for(const t of [Date.UTC(2026,11,5,10),Date.UTC(2027,5,21,3),Date.UTC(2000,0,1),Date.UTC(2099,11,31,19)]){
  for(let i=0;i<sites.length;i++){
   ok(JSON.stringify(m.sky(t,i))===JSON.stringify(prev.sky(t,i)),"sky regression");ok(m.available(t,i)===prev.available(t,i),"sun regression");
   for(const s of catalog){
    const p=m.plan(s[0],t,i);ok(p.slots.length===Math.min(24,Math.ceil((Date.UTC(2100,0,1)-t)/3600000)),"slot count");
    const n=p.slots.filter(x=>x.state==="night");ok(p.next===(n[0]||null),"next candidate");ok(p.best===(n.reduce((a,b)=>!a||b.alt>a.alt?b:a,null)),"best");
    for(const [j,slot] of p.slots.entries()){ok(slot.time===t+j*3600000,"slot clock");ok((slot.state==="night")===m.recordable({alt:slot.alt},slot.time,i),"recordability");const q=m.horizon(slot.alt,slot.az);ok(q.x>=20&&q.x<380&&q.y>=24&&q.y<=198,"horizon");}
   }
  }
 }
 ok(m.plan("no",Date.now(),0).slots.length===0,"invalid id");
 ok(m.restore('["sir","sir","bad"]').join()==="sir","old storage");
 class Node{constructor(){this.children=[];this.dataset={};this.attrs={};this.listeners={};this.style={setProperty(){}};this.checked=true;this.value="";this.textContent="";this.hidden=false;this.disabled=false;}append(...n){this.children.push(...n)}replaceChildren(...n){this.children=n}setAttribute(k,v){this.attrs[k]=v}addEventListener(k,f){this.listeners[k]=f}fire(k){this.listeners[k]?.()}focus(){}}
 const nodes=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new Node()]));const doc={getElementById:id=>{if(!nodes.has(id))throw Error("missing DOM id "+id);return nodes.get(id)},createElement:()=>new Node(),createElementNS:()=>new Node(),addEventListener(){}};const $=id=>doc.getElementById(id);
 let saved='["pol"]';const storage={getItem:()=>saved,setItem:(k,v)=>{saved=v}};const now=Date.UTC(2026,11,5,10);
 ui(catalog,patterns,sites,model,doc,storage,()=>now,{start:()=>1,clear(){}});
 ok($("star-log-count").textContent.startsWith("1 /"),"old record retained");ok($("plan-grid").children.length===24,"initial slots");ok($("star-target").children.length===catalog.length,"all targets");
 $("star-view-horizon").fire("click");ok($("star-chart").hidden&&!$("star-horizon").hidden,"horizon switch");ok($("star-horizon").children.length>10,"horizon rendered");
 $("star-view-polar").fire("click");ok(!$("star-chart").hidden&&$("star-horizon").hidden,"polar switch");
 $("star-target").value="pol";$("star-target").fire("change");ok($("star-detail").textContent.includes("北極星"),"target sync");
 const b=$("plan-grid").children[5];b.fire("click");ok($("star-time").value===m.formatTime(now+5*3600000),"slot jump");ok($("plan-grid").children[5]===b,"plan preserved");ok(b.attrs["aria-current"]==="true","active time");
 $("star-site").value="3";$("star-site").fire("change");ok($("plan-jump").disabled,"southern pole unavailable");
 $("star-site").value="0";$("star-site").fire("change");ok(!$("plan-jump").disabled,"best enabled");const p=m.plan("pol",now,0);$("plan-jump").fire("click");ok($("star-time").value===m.formatTime(p.best.time),"best jump");
 $("star-now").fire("click");ok($("star-time").value===m.formatTime(now),"now");
 return count;
})(old,cur,html)});
