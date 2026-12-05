// Run: node --test tests/aquarium-roster.test.cjs
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','aquarium-client.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'..','aquarium.html'),'utf8');
test('resident filters, pagination, local camera handoff and sync',()=>{

const model=new Function(source.split("// RESIDENT_ROSTER_START\n")[1].split("// RESIDENT_ROSTER_END")[0]+"\nreturn {residentRoster,rosterDefaults}")();
let checks=0;const assert=(condition,msg)=>{checks++;if(!condition)throw Error(msg)};
const fixtures=Array.from({length:120},(_,i)=>({id:"f"+i,name:i===0?"ＡＢＣ":"魚"+i,species:"s"+(i%6),author:i%2?"さかな":"海",feeds:i,stage:["稚魚","成長中","おとな"][i%3],g:i/120,owner:i%4===0?"me":"other"}));
const ctx={speciesName:f=>"種類"+f.species,stage:f=>f.stage,growth:f=>f.g,owned:f=>f.owner==="me"};
const run=(filters={},fish=fixtures)=>model.residentRoster(fish,{...model.rosterDefaults(),...filters},ctx);
let a=run();assert(a.total===120&&a.count===120&&a.pages===10&&a.rows.length===12&&a.speciesCount===6&&a.adults===40&&a.owned===30,"metrics");
assert(run({query:"abc"}).rows[0].f.id==="f0","NFKC");
assert(run({query:"さかな"}).count===60,"author");
assert(run({stage:"おとな",owner:"mine"}).count===10,"combined");
assert(run({query:"種類s2"}).count===20,"species");
assert(run({sort:"feeds"}).rows[0].f.id==="f119","feeds sort");
assert(run({sort:"growth"}).rows[0].f.id==="f119","growth sort");
assert(run({sort:"name"}).rows.every((x,i,rows)=>!i||rows[i-1].name.localeCompare(x.name,"ja")<=0),"name sort");
assert(run({page:999}).page===9&&run({page:-4}).page===0,"clamp");
assert(run({page:7},fixtures.slice(0,5)).page===0,"shrink");
assert(run({},[]).pages===1&&run({},[]).rows.length===0,"empty");
assert(run({query:"not found"}).count===0,"empty search");
for(const stage of ["all","稚魚","成長中","おとな"])for(const owner of ["all","mine","others"])for(const sort of ["original","name","growth","feeds"]){
 const first=run({stage,owner,sort});const actual=[];
 for(let page=0;page<first.pages;page++){const res=run({stage,owner,sort,page});actual.push(...res.rows.map(x=>x.f.id));assert(res.rows.length<=12,"bounded page");assert(res.page===page,"page index")}
 assert(actual.length===first.count&&new Set(actual).size===actual.length,"no duplicates");
}
for(const id of ["residentTotal","residentSpeciesCount","residentAdults","residentOwned","residentSearch","residentStage","residentOwner","residentSort","residentResults","residentReset","residentPrev","residentNext","residentPage","residents"]){assert(html.split('id="'+id+'"').length===2,"unique id "+id)}
assert(source.includes("setInterval(sync,8000)")&&source.includes("setupLens();setupResidentRoster();updateControls();await sync();"),"sync preserved");
assert(source.includes("if(await act('feed'")&&source.includes("if(await act('create'")&&source.includes("if(await act('layout'"),"existing mutations");
assert(source.includes("const current=tankFish().find")&&source.includes("lensFocus=f.id;if(lensZoom===1)"),"fresh selection and lens handoff");
// Exercise the actual roster controller using a deliberately minimal DOM.
const doc={activeElement:null,createElement:tag=>new Node(tag),createDocumentFragment:()=>new Node("fragment")};
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.textContent='';this.value='';this.disabled=false;}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes.flatMap(n=>n.tag==="fragment"?n.children:[n])}
 setAttribute(k,v){this.attrs[k]=v}
 contains(n){return this===n||this.children.some(x=>x.contains(n))}
 querySelectorAll(){return this.children.flatMap(n=>[...(n.dataset.residentId?[n]:[]),...n.querySelectorAll()])}
 focus(){doc.activeElement=this}
 scrollIntoView(){this.scrolled=true}
}
const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,new Node(id));return elements.get(id)};
let fish=fixtures.slice(),mode="shared",visit=null,painted=0,opened=null,tracked=null;
const logic=source.slice(source.indexOf("// RESIDENT_ROSTER_START"),source.indexOf("function renderPanel(){"));
const harness=new Function("document","$","fishRef","species","stage","growth","paintCard","openFish","track",`
let mode='shared',visit=null,state={player:{id:'me'}},lensFocus='',lensZoom=1,reduced=true;
const tankFish=()=>fishRef(),refreshLens=()=>track(lensFocus,lensZoom);
function renderPanel(){renderResidentRoster()}
`+logic+`
return {setup:setupResidentRoster,render:renderResidentRoster,setMode:m=>{mode=m;renderResidentRoster()}}
`)(doc,get,()=>fish,id=>({name:"種類"+id}),ctx.stage,ctx.growth,()=>painted++,f=>opened=f,(id,z)=>tracked=[id,z]);
harness.setup();harness.render();
assert(get("residents").children.length===12&&painted===12,"first render bounded");
const first=get("residents").children[0].children[0];first.focus();harness.render();
assert(painted===12&&doc.activeElement===first,"unchanged sync retains nodes");
fish=fish.map((f,i)=>i?f:{...f,feeds:555});harness.render();
assert(doc.activeElement.dataset.residentId==="f0"&&doc.activeElement!==first,"focus restored");
get("residents").children[0].children[0].onclick();assert(opened.feeds===555,"fresh details");
get("residents").children[0].children[1].onclick();assert(tracked[0]==="f0"&&tracked[1]===1.8&&get("water").scrolled,"camera handoff");
get("residentNext").onclick();assert(get("residentPage").textContent==="2 / 10","next page");
get("residentSearch").value="abc";get("residentSearch").oninput();assert(get("residents").children.length===1&&get("residentPage").textContent==="1 / 1","search resets page");
get("residentReset").onclick();assert(get("residents").children.length===12,"reset");
harness.setMode("mine");assert(get("residentOwned").textContent==="120 匹"&&get("residentSearch").value==="","tank change");
fish=[];harness.render();assert(get("residents").children[0].className==="resident-empty"&&get("residentNext").disabled,"empty DOM");
console.log('Assertions:',checks);

});
