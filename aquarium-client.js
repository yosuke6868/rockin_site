import {connectObservationWatch} from '/observation.js';
import { SPECIES, DECOR, HABITATS, ACHIEVEMENTS } from '/aquarium-data.js';
const $=id=>document.getElementById(id), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const species=id=>SPECIES.find(s=>s.id===id)||SPECIES[0];
let key,storageOK=true;
try{key=localStorage.getItem('sakana-ocean-key');if(!/^[a-f0-9-]{36,80}$/.test(key||'')){key=crypto.randomUUID()+crypto.randomUUID();localStorage.setItem('sakana-ocean-key',key)}}catch{storageOK=false;key=crypto.randomUUID()+crypto.randomUUID()}
let state=null,online=false,busy=false,reading=false,mode='shared',panel='fish',bookFilter='all',visit=null,draft=null,selectedItem=-1,dirty=false,timeOffset=0,scene='day',animationTime=0,toastTimer,previewFish=null,food=[],selectedFish=null;
let stateEpoch=0,profileDirty=false;
let pending=null;try{pending=JSON.parse(sessionStorage.getItem('sakana-ocean-pending')||'null')}catch{}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas=$('ocean'),ctx=canvas.getContext('2d');let W=1000,H=500,positions=new Map(),frame=0,lastFrame=0;
// CAMERA_MATH_START
function lensCamera(w,h,zoom,target){
 const z=[1,1.8,2.5].includes(zoom)?zoom:1;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const x=clamp(target?.x??w/2,w/(2*z),w-w/(2*z));
 const y=clamp(target?.y??h/2,h/(2*z),h-h/(2*z));
 return {z,x:w/2-x*z,y:h/2-y*z};
}
function lensWorld(camera,x,y){return {x:(x-camera.x)/camera.z,y:(y-camera.y)/camera.z}}
function lensStep(paused,dt){return paused?0:dt}
function lensSummary(fish,stageOf){return {species:new Set(fish.map(f=>f.species)).size,adults:fish.filter(f=>stageOf(f)==='おとな').length}}
// CAMERA_MATH_END
let lensZoom=1,lensFocus='',lensPaused=false,lensSignature='',paintedCamera={z:1,x:0,y:0},lensHasFrame=false;
function resetLens(){lensZoom=1;lensFocus='';paintedCamera={z:1,x:0,y:0};lensHasFrame=false;refreshLens()}
function refreshLens(){
 const list=tankFish(),select=$('lensTarget'),editing=panel==='decorate';
 if(lensFocus&&!list.some(f=>f.id===lensFocus)){lensFocus='';lensZoom=1}
 const signature=JSON.stringify(list.map(f=>[f.id,f.name]));
 if(signature!==lensSignature){
  const options=[new Option('追跡なし',''),...list.map(f=>new Option(f.name,f.id))];
  select.replaceChildren(...options);lensSignature=signature;
 }
 select.value=lensFocus;select.disabled=editing||!list.length;
 document.querySelectorAll('[data-lens]').forEach(b=>{b.disabled=editing;b.setAttribute('aria-pressed',String(Number(b.dataset.lens)===lensZoom))});
 $('lensMode').textContent=editing?'編集 · 全景':(lensZoom===1?'全景':lensZoom===1.8?'接近':'マクロ')+' · '+lensZoom+'×';
 const f=list.find(f=>f.id===lensFocus);
 $('lensName').textContent=f?f.name:'水槽全体';
 $('lensDescription').textContent=f?species(f.species).name+' · '+stage(f)+' · ごはん '+(f.feeds||0)+'回':'倍率を選び、泳ぐ魚に近づこう。';
 const stats=lensSummary(list,stage);
 $('lensSpeciesCount').textContent=state?stats.species+' 種':'—';
 $('lensAdultCount').textContent=state?stats.adults+' 匹':'—';
}
function setupLens(){
 document.querySelectorAll('[data-lens]').forEach(b=>b.onclick=()=>{lensZoom=Number(b.dataset.lens);if(lensZoom===1)lensFocus='';refreshLens()});
 $('lensTarget').onchange=()=>{lensFocus=$('lensTarget').value;if(lensFocus&&lensZoom===1)lensZoom=1.8;refreshLens()};
 $('lensPause').onclick=()=>{lensPaused=!lensPaused;$('lensPause').setAttribute('aria-pressed',String(lensPaused));$('lensPause').textContent=lensPaused?'再生':'一時停止'};
 $('lensPhoto').onclick=()=>{if(!lensHasFrame){tell('水槽が描画されてから保存してください');return}try{canvas.toBlob(blob=>{if(!blob){tell('写真を保存できませんでした');return}const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='sakana-ocean-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);tell('写真の保存を開始しました')},'image/png')}catch{tell('このブラウザでは写真を保存できません')}};
 refreshLens();
}

function tell(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,6000)}
function growth(f){return Math.min(1,(Math.max(0,Date.now()+timeOffset-f.born)/3600000+(f.feeds||0)*.4)/24)}
function stage(f){const g=growth(f);return g<.25?'稚魚':g<.7?'成長中':'おとな'}
function tankFish(){return mode==='shared'?state?.shared||[]:mode==='visit'?state?.guest?.fish||[]:state?.player.fish||[]}
function tankDecor(){return mode==='shared'?[{id:'grass',x:.15,y:.88,size:1.4},{id:'coral',x:.85,y:.85,size:1.2},{id:'rock',x:.76,y:.9,size:1.2},{id:'fan',x:.08,y:.85,size:1.5},{id:'shell',x:.45,y:.9,size:.8}]:mode==='visit'?state?.guest?.decor||[]:draft??state?.player.decor??[]}
async function api(body){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);try{const response=await fetch('/api/aquarium'+(!body&&visit?'?visit='+encodeURIComponent(visit):''),{method:body?'POST':'GET',headers:{'X-Aquarium-Key':key,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:controller.signal,cache:'no-store'});let data;try{data=await response.json()}catch{throw Error('水族館に接続できません。少し待って更新してください。')}if(!response.ok){const error=Error(data.error||'接続できませんでした');error.status=response.status;throw error}return data}finally{clearTimeout(timeout)}}
function ingest(data){state=data;timeOffset=data.serverTime-Date.now();online=true;$('sync').textContent='共有中 · 約8秒ごとに同期';render();}
async function sync(){if(reading||busy||document.hidden)return;reading=true;const epoch=stateEpoch;try{const data=await api();if(!busy&&epoch===stateEpoch)ingest(data)}catch{online=false;$('sync').textContent='接続待ち · 再接続します';updateControls()}finally{reading=false}}
async function act(action,payload={}){
 if(busy)return false;
 if(pending&&pending.action!==action){tell('前の操作の保存確認が必要です。先に「保存を再試行」を押してください。');showRetry();return false}
 busy=true;stateEpoch++;updateControls();const body=pending||{action,...payload,op:crypto.randomUUID()};pending=body;try{sessionStorage.setItem('sakana-ocean-pending',JSON.stringify(body))}catch{}
 try{const data=await api(body);pending=null;try{sessionStorage.removeItem('sakana-ocean-pending')}catch{}ingest(data);tell(data.message);if(action==='claimDive'){$('diveResult').textContent=data.message;$('diveResult').hidden=false}return true}
 catch(e){if(e.status&&e.status<500){pending=null;try{sessionStorage.removeItem('sakana-ocean-pending')}catch{}}else{online=false;showRetry()}tell(e.message||'保存を確認できません。再試行できます。');return false}
 finally{busy=false;updateControls();if(visit)sync()}
}
function showRetry(){if($('retrySave'))return;const b=document.createElement('button');b.id='retrySave';b.textContent='保存を再試行';b.onclick=async()=>{if(pending)await act(pending.action);if(!pending)b.remove()};$('careHint').after(b)}
function updateControls(){document.querySelectorAll('[data-action],#createForm button[type=submit],#profileForm button[type=submit],#saveLayout,#gift,#claimDive').forEach(b=>b.disabled=busy||!online);$('feed').disabled=busy||!online||mode==='visit'||!tankFish().length||Date.now()+timeOffset-(state?.player.lastFeed||0)<20000;const wait=Math.ceil((20000-(Date.now()+timeOffset-(state?.player.lastFeed||0)))/1000);$('feed').innerHTML=wait>0?'ごはんまで '+wait+'秒':'ごはんをあげる <small>＋5 ◈</small>';$('gift').disabled=busy||!online||state?.player.daily===state?.today;$('gift').textContent=state?.player.daily===state?.today?'本日受取済み':'本日のギフト';if(state?.player.dive){const seconds=Math.max(0,Math.ceil((state.player.dive.ready-Date.now()-timeOffset)/1000));$('diveTimer').textContent=seconds?'調査完了まで '+seconds+' 秒':'調査が完了しました。結果を回収しよう。';$('claimDive').disabled=seconds>0||busy||!online}if(!pending)$('retrySave')?.remove()}
function showPanel(next,scroll=true){if(panel==='decorate'&&next!=='decorate'&&dirty&&!confirm('未保存の配置があります。変更を破棄しますか？'))return; if(panel==='decorate'&&next!=='decorate'){draft=null;dirty=false}panel=next;if(next==='decorate'){lensPaused=false;$('lensPause').textContent='一時停止';$('lensPause').setAttribute('aria-pressed','false');resetLens()}else refreshLens();document.querySelectorAll('[data-panel]').forEach(b=>{if(b.dataset.panel===next)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});document.querySelectorAll('[data-view]').forEach(v=>v.hidden=v.dataset.view!==next);if(next==='decorate'){mode='mine';visit=null;resetLens();draft??=structuredClone(state?.player.decor||[]);renderTank();renderDecor()}renderPanel();if(scroll)$('workbench').scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'})}
function changeTank(next){if(panel==='decorate'&&dirty&&!confirm('配置のプレビューを終了しますか？ 未保存の変更は破棄されます。'))return;draft=null;dirty=false;stateEpoch++;mode=next;visit=null;resetLens();if(panel==='decorate')showPanel('fish',false);renderTank();renderPanel();}
function render(){const p=state.player;$('coins').textContent=p.coins.toLocaleString();$('communityNumber').textContent=state.community.feeds+' / 100';$('communityProgress').value=Math.min(100,state.community.feeds);$('communityText').textContent=state.community.feeds>=100?'達成！ 今日の海がきらめいています':'みんなで100回ごはんを届けよう';renderTank();renderPanel();updateControls()}
function renderTank(){document.querySelectorAll('[data-tank]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tank===mode)));$('tankTitle').textContent=mode==='shared'?'みんなの大水槽':mode==='visit'?state?.guest?.title||'公開が終了した水槽':state?.player.title||'わたしの小さな海';$('tankSub').textContent=mode==='shared'?'ここは、みんなの魚が暮らす海。':mode==='visit'?(state?.guest?.name||'')+' の水槽を鑑賞中':'あなたが育てる、あなただけの景色。';$('fishCount').textContent=tankFish().length+' 匹';$('empty').hidden=tankFish().length>0||!online||mode==='visit';$('careHint').textContent=mode==='visit'?'公開水槽を鑑賞中。「自分の水槽」で自分の海へ戻れます。':'20秒に1回。魚はごはんと時間で成長します。';refreshLens();updateControls()}
function cardCanvases(root){root.querySelectorAll('canvas[data-species]').forEach(c=>{const s=species(c.dataset.species),f=c._fish||{species:s.id,color:s.color,pattern:'stripe',born:0,feeds:99};paintCard(c,f)})}
// RESIDENT_ROSTER_START
const RESIDENT_PAGE_SIZE=12;
const rosterDefaults=()=>({query:'',stage:'all',owner:'all',sort:'original',page:0});
const normalizeRosterText=v=>String(v??'').normalize('NFKC').toLocaleLowerCase('ja').trim();
function residentRoster(fish,filters,context){
 const rows=fish.map((f,index)=>({f,index,name:String(f.name??''),speciesName:context.speciesName(f),stage:context.stage(f),growth:Math.round(context.growth(f)*100),owned:context.owned(f),feeds:Number(f.feeds)||0}));
 const query=normalizeRosterText(filters.query);
 const matches=rows.filter(row=>(!query||[row.name,row.speciesName,row.f.author].some(v=>normalizeRosterText(v).includes(query)))&&(filters.stage==='all'||filters.stage===row.stage)&&(filters.owner==='all'||(filters.owner==='mine'?row.owned:!row.owned)));
 if(filters.sort==='name')matches.sort((a,b)=>a.name.localeCompare(b.name,'ja')||a.index-b.index);
 if(filters.sort==='growth')matches.sort((a,b)=>b.growth-a.growth||a.index-b.index);
 if(filters.sort==='feeds')matches.sort((a,b)=>b.feeds-a.feeds||a.index-b.index);
 const pages=Math.max(1,Math.ceil(matches.length/RESIDENT_PAGE_SIZE)),page=Math.max(0,Math.min(pages-1,Math.trunc(Number(filters.page)||0)));
 return {total:rows.length,speciesCount:new Set(fish.map(f=>f.species)).size,adults:rows.filter(r=>r.stage==='おとな').length,owned:rows.filter(r=>r.owned).length,count:matches.length,pages,page,rows:matches.slice(page*RESIDENT_PAGE_SIZE,(page+1)*RESIDENT_PAGE_SIZE)};
}
// RESIDENT_ROSTER_END
let rosterFilters=rosterDefaults(),rosterTank=null,rosterSignature='';
const rosterFields={residentSearch:'query',residentStage:'stage',residentOwner:'owner',residentSort:'sort'};
function syncRosterFields(){for(const [id,field] of Object.entries(rosterFields))$(id).value=rosterFilters[field]}
function setupResidentRoster(){
 for(const [id,field] of Object.entries(rosterFields)){
  $(id)[field==='query'?'oninput':'onchange']=()=>{rosterFilters[field]=$(id).value;rosterFilters.page=0;renderPanel()};
 }
 $('residentReset').onclick=()=>{rosterFilters=rosterDefaults();syncRosterFields();renderPanel()};
 $('residentPrev').onclick=()=>{rosterFilters.page--;renderPanel()};
 $('residentNext').onclick=()=>{rosterFilters.page++;renderPanel()};
}
function followResident(id){
 const f=tankFish().find(f=>f.id===id);if(!f)return;
 lensFocus=f.id;if(lensZoom===1)lensZoom=1.8;refreshLens();
 $('lensTarget').focus({preventScroll:true});$('water').scrollIntoView({behavior:reduced?'instant':'smooth',block:'center'});
}
function renderResidentRoster(){
 const tankKey=JSON.stringify([mode,visit]);if(tankKey!==rosterTank){rosterTank=tankKey;rosterFilters=rosterDefaults();syncRosterFields();rosterSignature=''}
 const roster=residentRoster(tankFish(),rosterFilters,{speciesName:f=>species(f.species).name,stage,growth,owned:f=>mode==='mine'||(mode==='shared'&&f.owner===state.player.id)});
 rosterFilters.page=roster.page;
 const values={residentTotal:roster.total+' 匹',residentSpeciesCount:roster.speciesCount+' 種',residentAdults:roster.adults+' 匹',residentOwned:roster.owned+' 匹',residentResults:roster.count+' / '+roster.total+' 匹'+(roster.count?' · '+(roster.page*RESIDENT_PAGE_SIZE+1)+'〜'+Math.min((roster.page+1)*RESIDENT_PAGE_SIZE,roster.count)+' 匹目':''),residentPage:(roster.page+1)+' / '+roster.pages};
 for(const [id,value] of Object.entries(values))if($(id).textContent!==value)$(id).textContent=value;
 $('residentPrev').disabled=roster.page===0;$('residentNext').disabled=roster.page+1===roster.pages;
 const root=$('residents'),signature=JSON.stringify([tankKey,roster.rows.map(r=>[r.f.id,r.name,r.speciesName,r.stage,r.growth,r.owned,r.feeds,r.f.color,r.f.pattern,r.f.personality,r.f.author]),roster.total===0]);
 if(signature===rosterSignature)return;
 const active=document.activeElement,focusId=root.contains(active)?active.dataset.residentId:null,focusAction=focusId?active.dataset.residentAction:null;
 const fragment=document.createDocumentFragment();
 const el=(tag,cls,copy)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(copy!==undefined)node.textContent=copy;return node};
 for(const row of roster.rows){
  const f=row.f,card=el('article','resident-card'),detail=el('button','resident-detail'),thumb=el('canvas','resident-thumb'),copy=el('span','resident-copy'),title=el('strong','',row.name),meta=el('small','',row.speciesName+' · '+row.stage),extra=el('small','',(row.owned?'自分の魚 · ':'')+'ごはん '+row.feeds+' 回'),bar=el('progress','resident-growth'),follow=el('button','resident-follow','追跡');
  detail.type=follow.type='button';detail.dataset.residentId=follow.dataset.residentId=String(f.id);detail.dataset.residentAction='detail';follow.dataset.residentAction='follow';
  detail.setAttribute('aria-label',row.name+' の詳細');follow.setAttribute('aria-label',row.name+' を水中カメラで追跡');
  thumb.setAttribute('aria-hidden','true');bar.max=100;bar.value=row.growth;bar.setAttribute('aria-label','成長度 '+row.growth+'%');
  copy.append(title,meta,extra,bar);detail.append(thumb,copy);card.append(detail,follow);fragment.append(card);
  detail.onclick=()=>{const current=tankFish().find(item=>item.id===f.id);if(current)openFish(current)};
  follow.onclick=()=>followResident(f.id);paintCard(thumb,f);
 }
 if(!roster.rows.length)fragment.append(el('p','resident-empty',roster.total?'条件に合う魚がいません。検索条件を変えてみよう。':'まだ魚がいません。「つくる」から最初の仲間を迎えよう。'));
 root.replaceChildren(fragment);rosterSignature=signature;
 if(focusId){const buttons=Array.from(root.querySelectorAll('[data-resident-id]'));const next=buttons.find(b=>b.dataset.residentId===focusId&&b.dataset.residentAction===focusAction);(next||$('residentSearch')).focus({preventScroll:true})}
}

function renderPanel(){if(!state)return;const p=state.player;
 if(panel==='fish'){
  renderResidentRoster();
 }else if(panel==='create'){
  const value=$('speciesSelect').value;const signature=p.book.join(',');if($('speciesSelect').dataset.signature!==signature){$('speciesSelect').innerHTML=SPECIES.filter(s=>p.book.includes(s.id)).map(s=>`<option value="${s.id}">${s.name}</option>`).join('');$('speciesSelect').dataset.signature=signature;if(p.book.includes(value))$('speciesSelect').value=value}drawCreator();
 }else if(panel==='explore'){
  $('discoveryCount').textContent=p.book.length+' / 24 種発見';$('habitats').innerHTML=HABITATS.map((h,i)=>`<article class="habitat"><div class="habitat-art" style="--sea:${h.color}55"><span>${h.depth}</span></div><div class="habitat-copy"><h3>${h.name}</h3><p>${h.text}</p><button data-dive="${i}" ${p.book.length<h.need||p.dive?'disabled':''}>${p.book.length<h.need?'あと'+(h.need-p.book.length)+'種で解放':p.dive?'別の海を調査中':'探索する · '+h.cost+' ◈'}</button></div></article>`).join('');$('habitats').querySelectorAll('[data-dive]').forEach(b=>b.onclick=()=>act('dive',{habitat:Number(b.dataset.dive)}));$('expedition').hidden=!p.dive;if(p.dive)$('diveTitle').textContent=HABITATS[p.dive.habitat].name+'を探索中';
 }else if(panel==='book'){
  $('bookProgress').textContent=p.book.length+' / 24 種';$('bookGrid').innerHTML=SPECIES.filter(s=>bookFilter==='all'||bookFilter==='found'&&p.book.includes(s.id)||String(s.habitat)===bookFilter).map(s=>{const found=p.book.includes(s.id);return `<article class="book-card ${found?'':'locked'}">${found?`<canvas data-species="${s.id}" aria-hidden="true"></canvas>`:'<div class="unknown">?</div>'}<h3>${found?s.name:'未発見の生き物'}</h3><span class="pill ${s.rare?'rare':''}">${s.zone}${s.rare?' · レア':''}</span><p>${found?s.note:s.zone+'を探索すると出会えるかも。'}</p></article>`}).join('');cardCanvases($('bookGrid'));
 }else if(panel==='decorate'){if(!$('decorShop').children.length)renderDecor()}
 else if(panel==='awards'){
  $('awardCount').textContent=p.awards.length+' / '+ACHIEVEMENTS.length+' 達成';$('awardsGrid').innerHTML=ACHIEVEMENTS.map(a=>{const value=a.key==='book'?p.book.length:p.stats[a.key]||0,done=p.awards.includes(a.id);return `<article class="award"><h3>${done?'✧ ':''}${a.name}</h3><p>${a.text}</p><progress max="${a.target}" value="${value}"></progress><div class="award-bottom"><span>${Math.min(a.target,value)} / ${a.target}</span><button data-award="${a.id}" ${value<a.target||done?'disabled':''}>${done?'受取済み':a.reward+' ◈ を受け取る'}</button></div></article>`}).join('');$('awardsGrid').querySelectorAll('[data-award]').forEach(b=>b.onclick=()=>act('award',{id:b.dataset.award}));
 }else if(panel==='gallery'){
  if(!profileDirty){$('ownerName').value=p.name;$('aquariumName').value=p.title;$('publicTank').checked=p.public}
  $('galleryGrid').innerHTML=state.gallery.length?state.gallery.map(g=>`<button class="gallery-card" data-visit="${g.id}"><h3>${esc(g.title)}</h3><p>${esc(g.name)} · ${g.count} 匹</p><span>水槽を見に行く</span></button>`).join(''):'<p class="muted">最初の開館を待っています。あなたの水槽を公開してみよう。</p>';$('galleryGrid').querySelectorAll('[data-visit]').forEach(b=>b.onclick=async()=>{stateEpoch++;visit=b.dataset.visit;mode='visit';resetLens();await sync();renderTank();$('water').scrollIntoView({behavior:'smooth',block:'center'})});
 }
}
function renderDecor(){if(!state)return;const p=state.player;draft??=structuredClone(p.decor);
 $('decorShop').innerHTML=DECOR.map(d=>`<article class="decor-card"><canvas data-decor="${d.id}" aria-hidden="true"></canvas><h3>${d.name}</h3><button data-item="${d.id}">${p.owned.includes(d.id)?'配置する':d.cost+' ◈ で解放'}</button></article>`).join('');
 $('decorShop').querySelectorAll('canvas').forEach(c=>{c.width=220;c.height=140;drawDecor(c.getContext('2d'),DECOR.find(d=>d.id===c.dataset.decor),110,118,65,0)});
 $('decorShop').querySelectorAll('[data-item]').forEach(b=>b.onclick=async()=>{const id=b.dataset.item;if(!p.owned.includes(id)){if(await act('buy',{item:id}))renderDecor();return}if(draft.length>=24){tell('装飾は24個まで置けます');return}draft.push({id,x:.25+Math.random()*.5,y:.85,size:1});dirty=true;selectedItem=draft.length-1;renderPlacement()});renderPlacement()
}
function renderPlacement(){$('placedItems').innerHTML=(draft||[]).map((d,i)=>`<button data-placed="${i}" aria-pressed="${i===selectedItem}">${DECOR.find(x=>x.id===d.id).name} ${i+1}</button>`).join('')||'<p class="muted">装飾を選んで配置しよう。</p>';$('placedItems').querySelectorAll('button').forEach(b=>b.onclick=()=>{selectedItem=Number(b.dataset.placed);renderPlacement()});const d=draft?.[selectedItem];$('placement').hidden=!d;if(d){$('placementTitle').textContent=DECOR.find(x=>x.id===d.id).name;$('positionX').value=Math.round(d.x*100);$('positionY').value=Math.round(d.y*100);$('positionSize').value=Math.round(d.size*100)}$('layoutStatus').textContent=dirty?'未保存のプレビュー':'配置は保存済みです'}
function openFish(f){selectedFish=f;const s=species(f.species),mine=mode==='mine'||mode==='shared'&&f.owner===state.player.id;$('fishDetail').innerHTML=`<canvas id="detailCanvas" aria-hidden="true"></canvas><p class="eyebrow">${s.zone} / ${s.rare?'RARE':'RESIDENT'}</p><h2>${esc(f.name)}</h2><p>${s.name} · ${s.note}</p><div class="stats"><div><strong>${stage(f)}</strong>成長</div><div><strong>${f.feeds||0}</strong>ごはんの回数</div><div><strong>${({calm:'のんびり',curious:'好奇心',school:'仲間好き'})[f.personality]||'のんびり'}</strong>性格</div></div><p>${mode==='shared'?'育てた人：'+esc(f.author||'海の旅人'):mode==='visit'?'公開水槽の魚です':'あなたの魚です'} · 成長 ${Math.round(growth(f)*100)}%</p>${mine?`<div class="dialog-actions"><button class="primary" id="moveFish">${mode==='shared'?'自分の水槽に戻す':'みんなの海に放す'}</button></div>`:''}`;paintCard($('detailCanvas'),f);if(mine)$('moveFish').onclick=async()=>{if(await act(mode==='shared'?'recall':'share',{fish:f.id}))$('detailDialog').close()};$('detailDialog').showModal()}
function drawCreator(){const s=species($('speciesSelect').value);previewFish={species:s.id,color:$('fishColor').value,pattern:$('pattern').value,personality:$('personality').value,born:0,feeds:100};paintCard($('fishPreview'),previewFish);$('previewSpecies').textContent=s.name+' · '+s.zone}
function paintCard(c,f){const width=c.id==='fishPreview'?440:400,height=c.id==='fishPreview'?300:c.id==='detailCanvas'?230:180;c.width=width;c.height=height;const cx=c.getContext('2d');cx.clearRect(0,0,width,height);drawFish(cx,f,width/2,height/2,width*.17,1,0,true)}
function drawFish(c,f,x,y,size,dir,t,card=false){const s=species(f.species);c.save();c.translate(x,y);c.scale(dir,1);const sway=Math.sin(t*3+x*.03)*.12;c.rotate(Math.sin(t+x*.01)*.035);c.fillStyle=f.color||s.color;c.strokeStyle='#f0fffa66';c.lineWidth=1;const shape=s.shape;
 if(shape==='jelly'){c.globalAlpha=.75;for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*size*.2,0);c.bezierCurveTo(i*size*.3+Math.sin(t+i)*size*.2,size*.5,i*size*.2-size*.2,size*.7,i*size*.3+Math.sin(t*2+i)*size*.1,size);c.strokeStyle=f.color;c.lineWidth=2;c.stroke()}c.beginPath();c.ellipse(0,0,size*.65,size*.5,0,Math.PI,0);c.quadraticCurveTo(0,size*.3,-size*.65,0);c.fill();c.strokeStyle='#fff8';c.stroke();c.restore();return}
 if(shape==='ray'){c.beginPath();c.moveTo(size*.8,0);c.quadraticCurveTo(size*.1,-size*.3,size*-.25,-size*(.75+sway));c.quadraticCurveTo(-size*.6,-size*.2,-size*.45,0);c.quadraticCurveTo(-size*.6,size*.2,-size*.25,size*(.75+sway));c.quadraticCurveTo(size*.1,size*.3,size*.8,0);c.fill();c.stroke();c.beginPath();c.moveTo(-size*.4,0);c.quadraticCurveTo(-size,Math.sin(t)*size*.1,-size*1.5,size*.1);c.strokeStyle=f.color;c.lineWidth=3;c.stroke()}
 else{const ry=shape==='slim'?.27:shape==='round'?.58:shape==='diamond'?.67:.42;c.save();c.translate(-size*.65,0);c.rotate(sway);c.beginPath();c.moveTo(0,0);c.lineTo(-size*.65,-size*.43);c.quadraticCurveTo(-size*.35,0,-size*.65,size*.43);c.closePath();c.globalAlpha=.8;c.fill();c.stroke();c.restore();c.beginPath();c.moveTo(-size*.25,-size*ry*.8);c.quadraticCurveTo(-size*.1,-size*(ry+.35),size*.35,-size*ry*.7);c.globalAlpha=.7;c.fill();c.globalAlpha=1;c.beginPath();if(shape==='diamond'){c.moveTo(size*.85,0);c.quadraticCurveTo(size*.2,-size*.1,-size*.1,-size*ry);c.quadraticCurveTo(-size*.65,-size*.4,-size*.7,0);c.quadraticCurveTo(-size*.65,size*.4,-size*.1,size*ry);c.quadraticCurveTo(size*.2,size*.1,size*.85,0)}else c.ellipse(0,0,size*.82,size*ry,0,0,Math.PI*2);c.fill();c.save();c.clip();const g=c.createLinearGradient(0,-size,0,size);g.addColorStop(0,'#ffffff55');g.addColorStop(.5,'#ffffff00');g.addColorStop(1,'#001c4355');c.fillStyle=g;c.fillRect(-size,-size,size*2,size*2);c.strokeStyle='#fff7';c.fillStyle='#fff7';c.lineWidth=size*.09;if(f.pattern==='stripe'){for(let i=-2;i<2;i++){c.beginPath();c.moveTo(i*size*.27,-size);c.lineTo(i*size*.27+size*.16,size);c.stroke()}}else if(f.pattern==='spot'){for(let i=0;i<6;i++){c.beginPath();c.arc((i%3-1)*size*.32,(Math.floor(i/3)-.5)*size*.3,size*.07,0,7);c.fill()}}else if(f.pattern==='ring'){c.beginPath();c.ellipse(-size*.13,0,size*.27,size*.3,0,0,7);c.stroke()}c.restore();c.beginPath();c.moveTo(-size*.1,0);c.quadraticCurveTo(-size*.35,size*.4,size*.15,size*.25);c.fillStyle='#ffffff66';c.fill()}
 c.fillStyle='#e8ffff';c.beginPath();c.arc(size*.47,-size*.11,size*.105,0,7);c.fill();c.fillStyle='#092433';c.beginPath();c.arc(size*.5,-size*.11,size*.05,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(size*.51,-size*.13,size*.018,0,7);c.fill();if(s.rare){c.fillStyle='#f9edba';c.beginPath();c.arc(size*.1,-size*.16,size*.04,0,7);c.fill()}c.restore()}
function drawDecor(c,d,x,y,size,t){if(!d)return;c.save();c.translate(x,y);c.fillStyle=d.color;c.strokeStyle=d.color;c.lineCap='round';c.lineWidth=Math.max(2,size*.05);const id=d.id;
 if(['grass','kelp','coral','fan','anemone','garden'].includes(id)){const n=id==='grass'||id==='kelp'?5:9;for(let i=0;i<n;i++){const a=(i/(n-1)-.5),h=size*(.6+.4*Math.sin(i*3+1)**2),endX=a*size+Math.sin(t+i)*size*.04;c.beginPath();c.moveTo(a*size*.12,0);c.bezierCurveTo(-size*.12,-h*.35,endX+size*.15,-h*.7,endX,-h);c.lineWidth=id==='anemone'?size*.09:id==='grass'?size*.035:size*.055;c.stroke();if(['coral','fan','garden'].includes(id)){for(let j=1;j<4;j++){c.beginPath();c.moveTo(endX*j/4,-h*j/4);c.lineTo(endX*j/4+(i%2?1:-1)*size*.2,-h*j/4-size*.22);c.lineWidth=size*.03;c.stroke()}}}}
 else if(id==='rock'||id==='moonstone'){c.beginPath();c.ellipse(0,-size*.25,size*.6,size*.32,-.15,0,7);c.fill();c.fillStyle='#ffffff15';c.beginPath();c.ellipse(-size*.1,-size*.35,size*.33,size*.1,-.2,0,7);c.fill()}
 else if(id==='shell'){c.beginPath();c.moveTo(0,0);c.arc(0,-size*.1,size*.45,Math.PI,0);c.closePath();c.fill();c.strokeStyle='#805e6866';for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(0,0);c.lineTo(i*size*.17,-size*.42);c.stroke()}}
 else if(id==='arch'){c.lineWidth=size*.18;c.beginPath();c.moveTo(-size*.5,0);c.bezierCurveTo(-size*.6,-size, size*.6,-size,size*.5,0);c.stroke()}
 else if(id==='star'){c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=size*(i%2?.2:.45);c.lineTo(Math.cos(a)*r,Math.sin(a)*r-size*.2)}c.closePath();c.fill()}
 else if(id==='crystal'){c.beginPath();c.moveTo(-size*.35,0);c.lineTo(-size*.22,-size*.55);c.lineTo(0,-size);c.lineTo(size*.3,-size*.5);c.lineTo(size*.4,0);c.closePath();c.fill();c.strokeStyle='#fff9';c.beginPath();c.moveTo(0,-size);c.lineTo(size*.04,0);c.stroke()}
 else if(id==='pearl'||id==='lamp'){const g=c.createRadialGradient(0,-size*.3,0,0,-size*.3,size*.6);g.addColorStop(0,d.color+'aa');g.addColorStop(1,d.color+'00');c.fillStyle=g;c.fillRect(-size,-size*1.3,size*2,size*2);c.fillStyle=d.color;c.beginPath();c.arc(0,-size*.25,size*.2,0,7);c.fill();if(id==='lamp'){c.fillRect(-size*.04,-size*.2,size*.08,size*.2)}}
 else if(id==='ruin'||id==='vent'){for(let i=0;i<3;i++){c.fillRect((i-1)*size*.3,-size*(.5+i*.2),size*.22,size*(.5+i*.2));c.fillStyle='#ffffff18';c.fillRect((i-1)*size*.3,-size*(.5+i*.2),size*.06,size*(.5+i*.2));c.fillStyle=d.color}}
 else if(id==='chest'){c.fillRect(-size*.45,-size*.5,size*.9,size*.5);c.strokeStyle='#eacb87';c.strokeRect(-size*.45,-size*.5,size*.9,size*.5);c.fillStyle='#eacb87';c.fillRect(-size*.06,-size*.38,size*.12,size*.18)}
 else if(id==='bottle'){c.save();c.rotate(.25);c.globalAlpha=.65;c.fillRect(-size*.18,-size*.6,size*.36,size*.6);c.fillRect(-size*.08,-size*.82,size*.16,size*.3);c.restore()}c.restore()}
// Keep fish and food in the same relative location when the viewport changes.
function resize(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;const dpr=Math.min(devicePixelRatio||1,2),nw=r.width,nh=r.height;if(nw!==W||nh!==H){lensHasFrame=false;for(const p of [...positions.values(),...food]){p.x*=nw/W;p.y*=nh/H}W=nw;H=nh}const bw=Math.max(1,Math.round(W*dpr)),bh=Math.max(1,Math.round(H*dpr));if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}ctx.setTransform(bw/W,0,0,bh/H,0,0)}new ResizeObserver(resize).observe(canvas);
// The editor's live preview still needs the source canvas even if it is offscreen.
let canvasVisible=true,previewVisible=true;
if('IntersectionObserver' in window){const viewportObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.target===canvas)canvasVisible=entry.isIntersecting;else previewVisible=entry.isIntersecting}});viewportObserver.observe(canvas);viewportObserver.observe($('layoutPreview'))}
function background(t){const colors=scene==='day'?['#1b6c78','#0a4559','#042c41']:scene==='dusk'?['#755e78','#34485f','#14283f']:['#101e47','#07243e','#041224'];const g=ctx.createLinearGradient(0,0,0,H);colors.forEach((color,i)=>g.addColorStop(i/2,color));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.save();ctx.globalCompositeOperation='screen';for(let i=0;i<6;i++){const x=(i/5)*W+Math.sin(t*.1+i)*30;const r=ctx.createLinearGradient(x,0,x+H*.3,H);r.addColorStop(0,scene==='dusk'?'#ffbea012':'#a7f8ed18');r.addColorStop(1,'#9debe000');ctx.fillStyle=r;ctx.beginPath();ctx.moveTo(x-50,0);ctx.lineTo(x+20,0);ctx.lineTo(x+H*.6,H);ctx.lineTo(x+H*.25,H);ctx.closePath();ctx.fill()}ctx.restore();ctx.save();ctx.globalCompositeOperation='screen';for(let i=0;i<9;i++){const y=H*(.12+i*.055);ctx.strokeStyle=scene==='deep'?'#73b8f008':scene==='dusk'?'#ffe0ae0c':'#b9fff011';ctx.lineWidth=1;ctx.beginPath();for(let j=0;j<=18;j++){const x=W*j/18,yy=y+Math.sin(j*.9+i+t*.35)*H*.018+Math.cos(j*.4-i+t*.18)*H*.009;if(!j)ctx.moveTo(x,yy);else ctx.lineTo(x,yy)}ctx.stroke()}ctx.restore();for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(0,H);for(let x=0;x<=W+20;x+=20)ctx.lineTo(x,H*(.72+i*.065)+Math.sin(x/W*7+i*2)*H*.035);ctx.lineTo(W,H);ctx.fillStyle=['#082f4480','#0a364a88','#104354aa','#295a6099'][i];ctx.fill()}ctx.save();ctx.fillStyle=scene==='dusk'?'#14203290':'#062833a0';for(let i=0;i<13;i++){const x=W*(i+.5)/13,h=H*(.025+(i*7%9)*.009);ctx.beginPath();ctx.moveTo(x-4,H);ctx.quadraticCurveTo(x-12+Math.sin(t*.8+i)*5,H-h*.6,x+Math.sin(t*.5+i)*7,H-h);ctx.quadraticCurveTo(x+10,H-h*.3,x+4,H);ctx.fill()}ctx.restore();for(let i=0;i<36;i++){const x=(i*139.7+Math.sin(t*.35+i)*12)%W,y=H-((i*47.5+t*(5+i%4))%H);ctx.strokeStyle='#cefff328';ctx.lineWidth=.6;ctx.beginPath();ctx.arc(x,y,1+i%3,0,7);ctx.stroke()}if((state?.community.feeds||0)>=100){for(let i=0;i<16;i++){ctx.fillStyle='#e4ffbbaa';ctx.fillRect((i*173)%W,H*.2+(Math.sin(t*.4+i)+1)*H*.3,2,2)}}}
function tick(timestamp){requestAnimationFrame(tick);if(document.hidden||(!canvasVisible&&!(panel==='decorate'&&previewVisible))){lastFrame=0;return}if(lastFrame&&timestamp-lastFrame<(reduced?200:32))return;const elapsed=lastFrame?Math.min(.06,(timestamp-lastFrame)/1000):.03;const dt=lensStep(lensPaused,elapsed);lastFrame=timestamp;animationTime+=lensStep(lensPaused,reduced?.015:dt);const t=animationTime;const zoom=panel==='decorate'?1:lensZoom;paintedCamera=lensCamera(W,H,zoom,positions.get(lensFocus));ctx.save();ctx.translate(paintedCamera.x,paintedCamera.y);ctx.scale(paintedCamera.z,paintedCamera.z);background(t);for(const d of tankDecor())drawDecor(ctx,DECOR.find(x=>x.id===d.id),W*d.x,H*d.y,Math.min(W*.08,65)*d.size,t);
 const fish=tankFish();const ids=new Set(fish.map(f=>f.id));for(const id of positions.keys())if(!ids.has(id))positions.delete(id);
 fish.forEach((f,i)=>{let p=positions.get(f.id);if(!p){p={x:(.15+(i*.173)% .7)*W,y:(.37+(i*.117)%.35)*H,dir:i%2?1:-1,phase:i*2.8};positions.set(f.id,p)}const s=species(f.species),size=Math.min(W<600?28:48,Math.max(18,W*.05))*(.7+growth(f)*.65),speed=s.speed*(f.personality==='calm'?.5:f.personality==='curious'?1.35:1);if(!reduced&&!lensPaused){const target=food[0];if(target){p.dir=target.x>p.x?1:-1;p.x+=Math.sign(target.x-p.x)*dt*30*speed;p.y+=(target.y-p.y)*dt*.8}else{p.x+=p.dir*dt*22*speed;p.y+=Math.sin(t*.6+p.phase)*dt*5;if(f.personality==='school')p.y+=(H*.48+Math.sin(t*.25)*H*.12-p.y)*dt*.08}if(p.x>W-size*2){p.dir=-1;p.x=W-size*2}if(p.x<size*2){p.dir=1;p.x=size*2}p.y=Math.max(H*.16,Math.min(H*.84,p.y))}drawFish(ctx,f,p.x,p.y,size,p.dir,t);p.size=size});
 food=food.filter(f=>f.life>0);for(const f of food){f.life-=dt;f.y+=dt*10;ctx.fillStyle='#edc985';ctx.beginPath();ctx.arc(f.x,f.y,2.2,0,7);ctx.fill()}
 ctx.restore();const glass=ctx.createRadialGradient(W*.5,H*.46,Math.min(W,H)*.24,W*.5,H*.46,Math.max(W,H)*.72);glass.addColorStop(0,'#00152200');glass.addColorStop(.72,'#00152212');glass.addColorStop(1,'#00152277');ctx.fillStyle=glass;ctx.fillRect(0,0,W,H);lensHasFrame=true;
 if(panel==='decorate'){const mini=$('layoutPreview'),mc=mini.getContext('2d');mc.clearRect(0,0,mini.width,mini.height);mc.drawImage(canvas,0,0,mini.width,mini.height)}
}
requestAnimationFrame(tick);
canvas.addEventListener('click',event=>{if(!lensHasFrame)return;const r=canvas.getBoundingClientRect(),{x,y}=lensWorld(paintedCamera,event.clientX-r.left,event.clientY-r.top);const found=tankFish().map(f=>({f,p:positions.get(f.id)})).filter(v=>v.p).sort((a,b)=>Math.hypot(a.p.x-x,a.p.y-y)-Math.hypot(b.p.x-x,b.p.y-y))[0];if(found&&Math.hypot(found.p.x-x,found.p.y-y)<found.p.size*1.8)openFish(found.f)});
let audioCtx=null,audioGain=null,audioOn=false;
function setAudio(on){if(on&&!audioCtx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC){tell('このブラウザは環境音に対応していません');return}audioCtx=new AC();audioGain=audioCtx.createGain();audioGain.gain.value=0;audioGain.connect(audioCtx.destination);const length=audioCtx.sampleRate*4,buffer=audioCtx.createBuffer(1,length,audioCtx.sampleRate),channel=buffer.getChannelData(0);let last=0;for(let i=0;i<length;i++){last=(last+(.02*(Math.random()*2-1)))/1.02;channel[i]=last*3.5}const source=audioCtx.createBufferSource();source.buffer=buffer;source.loop=true;const filter=audioCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=450;source.connect(filter);filter.connect(audioGain);source.start()}audioOn=on;if(audioCtx){if(on)audioCtx.resume();audioGain.gain.setTargetAtTime(on?.2:0,audioCtx.currentTime,.3)}$('sound').textContent=on?'音 ON':'音 OFF';$('sound').setAttribute('aria-pressed',String(on))}
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>showPanel(b.dataset.panel));document.querySelectorAll('[data-tank]').forEach(b=>b.onclick=()=>changeTank(b.dataset.tank));$('scene').onclick=()=>{scene=['day','dusk','deep'][(['day','dusk','deep'].indexOf(scene)+1)%3];document.documentElement.dataset.sea=scene;$('scene').textContent=({day:'昼の海',dusk:'夕暮れ',deep:'深海'})[scene]};$('sound').onclick=()=>setAudio(!audioOn);connectObservationWatch($('aquariumApp'));$('help').onclick=()=>$('helpDialog').showModal();$('begin').onclick=()=>$('helpDialog').close();document.querySelectorAll('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close());$('firstFish').onclick=()=>showPanel('create');$('refresh').onclick=sync;$('gift').onclick=()=>act('daily');$('claimDive').onclick=()=>act('claimDive');$('feed').onclick=async()=>{if(await act('feed',{tank:mode})){food=Array.from({length:14},()=>({x:W*(.2+Math.random()*.6),y:H*.25+Math.random()*20,life:6}))}};
$('createForm').onsubmit=async e=>{e.preventDefault();if(await act('create',{species:$('speciesSelect').value,name:$('fishName').value,color:$('fishColor').value,pattern:$('pattern').value,personality:$('personality').value})){$('fishName').value='';changeTank('mine');showPanel('fish',false);$('water').scrollIntoView({behavior:'smooth',block:'center'})}};$('speciesSelect').onchange=()=>{$('fishColor').value=species($('speciesSelect').value).color;drawCreator()};['fishColor','pattern','personality'].forEach(id=>$(id).oninput=drawCreator);
$('bookFilters').querySelectorAll('button').forEach(b=>b.onclick=()=>{bookFilter=b.dataset.filter;$('bookFilters').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderPanel()});
['positionX','positionY','positionSize'].forEach((id,i)=>$(id).oninput=()=>{if(draft?.[selectedItem]){draft[selectedItem][['x','y','size'][i]]=Number($(id).value)/100;dirty=true;$('layoutStatus').textContent='未保存のプレビュー'}});$('removeItem').onclick=()=>{draft.splice(selectedItem,1);selectedItem=-1;dirty=true;renderPlacement()};$('saveLayout').onclick=async()=>{if(await act('layout',{items:draft})){dirty=false;draft=structuredClone(state.player.decor);renderPlacement()}};
$('profileForm').oninput=()=>profileDirty=true;$('profileForm').onsubmit=async e=>{e.preventDefault();if(await act('profile',{name:$('ownerName').value,title:$('aquariumName').value,public:$('publicTank').checked})){profileDirty=false;renderPanel()}};$('exportKey').onclick=()=>{$('recoveryKey').value=key;$('keyDialog').showModal()};$('copyKey').onclick=async()=>{try{await navigator.clipboard.writeText(key);tell('復元キーをコピーしました')}catch{$('recoveryKey').select();tell('キーを選択しました。コピーしてください')}};$('importKey').onclick=()=>{if(pending||busy||dirty){tell('保存中の操作・配置を先に完了してください');return}const value=prompt('復元キーを入力してください。現在の水槽に戻るには、先に現在のキーを控えてください。');if(value===null)return;if(!/^[a-f0-9-]{36,80}$/.test(value)){tell('キーの形式を確認してください');return}if(!confirm('このキーの水槽に切り替えますか？'))return;try{localStorage.setItem('sakana-ocean-key',value);location.reload()}catch{tell('ブラウザの保存設定を確認してください')}};
window.addEventListener('beforeunload',e=>{if(dirty||pending||busy){e.preventDefault();e.returnValue=''}});document.addEventListener('visibilitychange',()=>{if(document.hidden){if(audioCtx)audioCtx.suspend()}else{if(audioCtx&&audioOn)audioCtx.resume();sync()}});window.addEventListener('online',sync);setInterval(sync,8000);setInterval(updateControls,1000);
setupLens();setupResidentRoster();updateControls();await sync();if(pending)showRetry();if(!storageOK)tell('このブラウザでは鍵を保存できません。復元キーを控えてください。');
