const $=id=>document.getElementById(id);
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
let count=Number(read('kaiwai-count',0))||0;
function renderCount(){$('count').textContent=count;save('kaiwai-count',count)}
$('summon').onclick=()=>{count++;renderCount()};$('reset').onclick=()=>{count=0;renderCount()};renderCount();
let ideas=read('kaiwai-ideas',[]);if(!Array.isArray(ideas))ideas=[];
function renderIdeas(){$('list').replaceChildren(...ideas.map((idea,i)=>{const li=document.createElement('li'),b=document.createElement('button');li.textContent=idea;b.textContent='削除';b.onclick=()=>{ideas.splice(i,1);renderIdeas()};li.append(b);return li}));save('kaiwai-ideas',ideas)}
$('ideas').onsubmit=e=>{e.preventDefault();const value=$('idea').value.trim();if(value){ideas.push(value);$('idea').value='';renderIdeas()}};renderIdeas();
document.documentElement.classList.toggle('light',read('kaiwai-light',false));$('theme').onclick=()=>save('kaiwai-light',document.documentElement.classList.toggle('light'));
const clock=()=>{$('clock').textContent=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date())};clock();setInterval(clock,1000);
fetch('/api/status').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{$('status').textContent=d.ok?'● Worker API 接続成功':'接続エラー'}).catch(()=>{$('status').textContent='API 未接続'});
