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

// Daily fictional fortune, shared by date in Japan.
const dailyShinsuke=[['大吉 ✨','今日のラッキーアクションは、ふごふごすること。'],['中吉','新しいアイデアをひとつ書いてみよう。'],['小吉','お茶を飲んでのんびり過ごそう。'],['ふご吉','今日は謎の界隈感を楽しもう。'],['召喚吉','召喚カウンターをひとつ増やしてみよう。'],['末吉','小さな発見を大切に。'],['超吉','みんなで何かをつくると楽しい日。']];
const shinsukeDateFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
function renderShinsuke(){const p=Object.fromEntries(shinsukeDateFormat.formatToParts(new Date()).map(x=>[x.type,x.value]));const day=Math.floor(Date.UTC(+p.year,+p.month-1,+p.day)/86400000);const [luck,message]=dailyShinsuke[((day%dailyShinsuke.length)+dailyShinsuke.length)%dailyShinsuke.length];$('shinsuke-date').textContent=p.year+'年'+Number(p.month)+'月'+Number(p.day)+'日';$('shinsuke-luck').textContent='伸介運：'+luck;$('shinsuke-message').textContent=message;}
renderShinsuke();setInterval(renderShinsuke,1000);
