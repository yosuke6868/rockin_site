export const categories = [
  { name: '緊急会見', prompts: [
    ['炊飯器、辞任へ', '炊飯器が保温業務から引退。代理人として、最後まで守った信念を発表してください。'],
    ['月が有給を取った', '今夜の月が有給休暇です。担当大臣として、代わりに夜空に出すものを説明してください。'],
    ['プリンの戒厳令', '冷蔵庫のプリンが消えました。容疑者は全員スプーンです。会見の第一声は？'],
  ] },
  { name: '架空の商品', prompts: [
    ['低速エレベーター・サブスク', '各階で一息つける、月額980円のエレベーター。その最高級プランに付く謎の特典は？'],
    ['既読を温める電子レンジ', '冷え切った既読を、500Wで30秒。通販番組の司会として、最後のひと押しをどうぞ。'],
    ['使うと増える消しゴム', '使うたびに間違いがひとつ増える消しゴム。受験生に売れるキャッチコピーを考えてください。'],
  ] },
  { name: '無茶ぶり', prompts: [
    ['おにぎりを弁護せよ', '海苔をまとっていた罪で、おにぎりが法廷に。弁護側の最終陳述を一言で。'],
    ['無音のカラオケ', '歌詞も音楽も表情も使わず、「サビに入った」と分かる方法を考えてください。'],
    ['カニの面接練習', '「あなたの短所は？」に、横歩き以外で答えたいカニ。回答を添削してください。'],
  ] },
  { name: '世界線バグ', prompts: [
    ['改札が敬語を要求する', 'ICカードの残高では通れません。改札機が思わず道を開ける敬語を考えてください。'],
    ['雨が下から降ってくる', '明日から雨は地面側から降ります。新型の傘を、図の代わりに一文で説明してください。'],
    ['火曜日が二度来た', '今週だけ火曜日が二回あります。絶対に二回目へ持ち越したくないことは？'],
  ] },
  { name: '謎ルール', prompts: [
    ['会議は語尾が「ぬ」', '次の架空の会議では、全発言を「ぬ」で終えてください。いちばん真面目そうな議事録の一文は？'],
    ['寝坊が国技になった', '寝坊の全国大会が開かれます。素人とプロの差が出る採点項目をひとつ提案してください。'],
    ['謝ると得点になる', '謝罪に点数がつく競技です。謝ることが何もない状態から、満点を狙うには？'],
  ] },
  { name: '大喜利', prompts: [
    ['社長が全部メニューで返す', '部下が「今期の予算を増やしてください」と頼みました。社長は定食屋のメニューで何と答えた？'],
    ['全員が席を譲られる電車', '乗客全員が同時に席を譲られました。車内アナウンスが伝えた解決策とは？'],
    ['チャック付きの雲', '空にチャック付きの雲が一個だけあります。開けたら出てきた、一番がっかりするものは？'],
  ] },
  { name: 'もしも部門', prompts: [
    ['冷蔵庫に主導権を奪われた', '冷蔵庫が住人の食事を決め、反対すると中の電球が消えます。どう交渉しますか？'],
    ['異世界にコンビニを出す', '来店客はゴブリンとドラゴンばかり。開店初日の売上トップの商品は？'],
    ['明日から家賃がどんぐり', '大家さんから、家賃は月8万どんぐりと通達がありました。物件の紹介文はどう変わる？'],
  ] },
  { name: '特別枠', prompts: [
    ['何もしない選手権', 'おめでとう。何もしなかったので優勝です。ただし受賞スピーチだけは必要です。第一声をどうぞ。'],
    ['ルーレットが辞表を出した', 'このルーレットは人を振り回す仕事に疲れています。転職先を紹介してください。'],
    ['画面の向こうから拍手', '架空の観客がスタンディングオベーション。何をやったことにしてお礼を言いますか？'],
  ] },
];

export const deck = categories.flatMap(({ name, prompts }, sector) =>
  prompts.map(([title, prompt]) => ({ sector, name, title, prompt })));
const fullTurn = 360;
const modTurn = angle => ((angle % fullTurn) + fullTurn) % fullTurn;
export const restingAngle = sector => modTurn(-sector * (fullTurn / categories.length));

export function nextTurn(currentAngle, sector) {
  return currentAngle + 5 * fullTurn + modTurn(restingAngle(sector) - currentAngle);
}

export function createDraw(random = Math.random, pool = deck) {
  if (!Array.isArray(pool) || pool.length === 0) throw new Error("Empty draw pool");
  let remaining = [];
  let last;
  return () => {
    if (!remaining.length) remaining = [...pool];
    const eligible = remaining.length === 1 ? remaining : remaining.filter(entry => entry !== last);
    last = eligible[Math.floor(random() * eligible.length)];
    remaining.splice(remaining.indexOf(last), 1);
    return last;
  };
}

const formatNumber = number => String(number).padStart(2, '0');

export function mountRoulette(doc, { draw = createDraw(), reducedMotion = () => false, canDraw = () => true, onResult = () => {}, onBusy = () => {} } = {}) {
  const get = id => doc.getElementById('chaos-' + id);
  const button = get('spin');
  const wheel = get('wheel');
  const history = get('history');
  let drawing = false;
  let angle = 0;
  let count = 0;

  button.addEventListener('click', async () => {
    if (drawing || !canDraw()) return;
    drawing = true;
    button.setAttribute('aria-disabled', 'true');
    button.textContent = '抽選中…';
    onBusy(true);
    const entry = draw();
    const target = nextTurn(angle, entry.sector);
    try {
      if (!reducedMotion() && typeof wheel.animate === 'function') {
        await wheel.animate([
          { transform: `rotate(${angle}deg)` },
          { transform: `rotate(${target}deg)` },
        ], { duration: 2100, easing: 'cubic-bezier(.13,.65,.19,1)' }).finished;
      }
    } catch {
      // An interrupted animation must still reveal the selected result.
    }
    angle = restingAngle(entry.sector);
    wheel.style.transform = `rotate(${angle}deg)`;
    count += 1;
    get('draw').textContent = '#' + formatNumber(count);
    get('category').textContent = formatNumber(entry.sector + 1) + ' / ' + entry.name;
    get('title').textContent = entry.title;
    get('prompt').textContent = entry.prompt;

    const item = doc.createElement('li');
    item.textContent = entry.title;
    history.prepend(item);
    if (history.children.length > 5) history.lastElementChild.remove();
    get('empty').hidden = true;
    button.textContent = 'もう一度回す';
    button.removeAttribute('aria-disabled');
    drawing = false;
    try { onResult(entry); } finally { onBusy(false); }
  });
  button.disabled = false;
}


export function newParty(names, rounds, seconds) {
  const players = names.map(name => name.trim()).filter(Boolean);
  if (players.length < 2 || players.length > 6 || players.some(name => name.length > 20) || new Set(players).size !== players.length) throw new Error('異なる名前を2〜6人分、各20文字以内で入力してください。');
  if (![1,2,3,4].includes(rounds) || ![15,30,60].includes(seconds)) throw new Error('回数と回答時間を選び直してください。');
  return { players, rounds, seconds, scores:players.map(() => 0), log:[], phase:'ready', deadline:0, entry:null };
}
export function partyPlayer(match) { return match.log.length % match.players.length; }
export function partyDraw(match, entry, now) {
  if (match.phase !== 'ready') return match;
  return {...match, phase:'answer', entry, deadline:now + match.seconds * 1000};
}
export function partyJudge(match) {
  return match.phase === 'answer' ? {...match, phase:'judge'} : match;
}
export function partyRemaining(match, now) {
  return Math.max(0, Math.min(match.seconds, Math.ceil((match.deadline - now) / 1000)));
}
export function partyScore(match, points) {
  if (match.phase !== 'judge' || ![0,1,2,3].includes(points)) return match;
  const player = partyPlayer(match), scores = [...match.scores];
  scores[player] += points;
  const log = [...match.log, {player, points, title:match.entry.title}];
  return {...match, scores, log, entry:null, deadline:0, phase:log.length === match.players.length * match.rounds ? 'finished' : 'ready'};
}
export function partyWinners(match) {
  const top = Math.max(...match.scores);
  return match.players.filter((_,i) => match.scores[i] === top);
}
export function mountParty(doc, {now=Date.now, every=setInterval, cancel=clearInterval, storage=null,onModeChange=()=>{}}={}) {
  const get = id => doc.getElementById('party-' + id);
  const spin = doc.getElementById('chaos-spin');
  let match = null, timer = null;
  const stopTimer = () => { if (timer !== null) cancel(timer); timer = null; };
  const spinning = () => spin.getAttribute('aria-disabled') === 'true';
  const set = (id, value) => { get(id).textContent = value; };
  function lastResult() {
    try {
      const value = storage?.getItem('chaos-party-last-v1');
      get('last').hidden = !value;
      if (value) set('last', '前回の対戦：' + value.slice(0,160));
    } catch { get('last').hidden = true; }
  }
  function render() {
    onModeChange(!!match);
    get('setup').hidden = !!match;
    get('match').hidden = !match;
    get('answer').hidden = !match || match.phase === 'ready';
    if (!match) { spin.disabled = false; return; }
    const {players,log,scores,rounds,phase} = match;
    const total = players.length * rounds, current = partyPlayer(match);
    const player = players[current], finished = phase === 'finished';
    spin.disabled = phase !== 'ready';
    const summary = finished ? '優勝：' + partyWinners(match).join('・') + ' ／ ' + Math.max(...scores) + '点' :
      'ROUND ' + (Math.floor(log.length / players.length) + 1) + ' / ' + rounds + ' ｜ ' + player + 'の番';
    set('status', summary + ' ｜ ' + log.length + '/' + total + ' 採点済み');
    get('progress').max = total; get('progress').value = log.length;
    get('board').replaceChildren(...players.map((name,i) => {
      const li=doc.createElement('li'), title=doc.createElement('span'), score=doc.createElement('strong'), detail=doc.createElement('small');
      title.textContent=name; score.textContent=String(scores[i]); detail.textContent=log.filter(turn=>turn.player===i).length+'/'+rounds+' 回';
      if (!finished && i===current) li.setAttribute('aria-current','true');
      li.append(title,score,detail); return li;
    }));
    get('log').replaceChildren(...log.slice().reverse().map(turn => {
      const li=doc.createElement('li'); li.textContent=players[turn.player]+'：'+turn.title+' ／ '+turn.points+'点'; return li;
    }));
    set('answer-title', finished ? '対戦終了' : phase==='judge' ? '審査タイム' : '回答タイム');
    set('answer-status', finished ? summary : player+'の回答を'+(phase==='judge'?'採点してください。':'考えよう！'));
    get('clock').hidden=phase!=='answer'; get('finish').hidden=phase!=='answer';
    get('judge').hidden=phase!=='judge'; get('replay').hidden=!finished;
  }
  function tick() {
    if (!match || match.phase !== 'answer') return;
    const left=partyRemaining(match,now());
    set('time',String(left)); get('timebar').max=match.seconds; get('timebar').value=left;
    if (left===0) { stopTimer(); match=partyJudge(match); render(); }
  }
  function start(next) {
    stopTimer(); match=next; set('error',''); render();
    spin.focus();
  }
  get('setup').addEventListener('submit', event => {
    event.preventDefault();
    if (spinning()) { set('error','抽選が終わってから開始してください。'); return; }
    try { start(newParty(get('names').value.split(/\r?\n/),Number(get('rounds').value),Number(get('seconds').value))); }
    catch(error) { set('error',error.message); }
  });
  get('stop').addEventListener('click', () => {
    if (spinning()) return;
    stopTimer(); match=null; render(); lastResult(); get('start').focus();
  });
  get('finish').addEventListener('click', () => {
    if (match?.phase !== 'answer') return;
    stopTimer(); match=partyJudge(match); render(); doc.querySelector('[data-party-score="0"]').focus();
  });
  for (const button of doc.querySelectorAll('[data-party-score]')) button.addEventListener('click', () => {
    if (match?.phase !== 'judge') return;
    const next=partyScore(match,Number(button.dataset.partyScore));
    if (next===match) return;
    match=next; render();
    if (match.phase==='finished') {
      try { storage?.setItem('chaos-party-last-v1',partyWinners(match).join('・')+' ／ '+Math.max(...match.scores)+'点'); } catch {}
      get('replay').focus();
    } else spin.focus();
  });
  get('replay').addEventListener('click', () => {
    if (match?.phase==='finished') start(newParty(match.players,match.rounds,match.seconds));
  });
  lastResult();
  return {
    isActive: () => !!match,
    canDraw: () => !match || match.phase==='ready',
    onResult: entry => {
      if (match?.phase!=='ready') return;
      match=partyDraw(match,entry,now()); render(); tick();
      doc.getElementById('chaos-title').focus();
      if (match.phase==='answer') timer=every(tick,200);
    },
  };
}


export const COLLECTION_KEY = 'chaos-collection-v1';
export function cleanCollection(raw) {
  return Array.isArray(raw) ? [...new Set(raw.filter(i => Number.isInteger(i) && i >= 0 && i < deck.length))].sort((a,b)=>a-b) : [];
}
export function mountSolo(doc, {storage=null,random=Math.random}={}) {
  const get=id=>doc.getElementById('solo-'+id);
  let seen=[], active=false, busy=false, sector=-1, saved=!!storage;
  try { seen=cleanCollection(JSON.parse(storage?.getItem(COLLECTION_KEY)||'[]')); } catch { saved=false; }
  const make=(tag,content)=>{const node=doc.createElement(tag);if(content!==undefined)node.textContent=content;return node};
  const pools=[deck,...categories.map((_,i)=>deck.filter(entry=>entry.sector===i))];
  const draws=pools.map(pool=>createDraw(random,pool));
  const buttons=[];
  for(let i=-1;i<categories.length;i++){
    const button=make('button',i===-1?'全ジャンル':categories[i].name);
    button.type='button'; const metric=make('span');button.append(metric);
    buttons.push({button,metric,i});
    button.addEventListener('click',()=>{if(active||busy)return;sector=i;renderControls()});
    get('filters').append(button);
  }
  function renderControls(){
    const found=new Set(seen);
    for(const {button,metric,i} of buttons){
      const pool=pools[i+1];
      metric.textContent=pool.filter(entry=>found.has(deck.indexOf(entry))).length+' / '+pool.length;
      button.disabled=active||busy;
      button.setAttribute('aria-pressed',String(i===sector));
    }
    get('filter-text').textContent=(sector===-1?'全ジャンル':categories[sector].name)+'・'+pools[sector+1].length+'題';
    get('progress').value=seen.length;
    get('progress-text').textContent=seen.length+' / '+deck.length;
    get('complete').textContent=categories.filter((_,i)=>pools[i+1].every(entry=>found.has(deck.indexOf(entry)))).length+' / '+categories.length;
    get('storage').textContent=saved?'このブラウザに保存中':'保存できないため、この画面内だけに記録します。';
  }
  function renderArchive(){
    const found=new Set(seen);
    const previous=Array.from(get('archive-list').children).map(node=>node.open);
    get('archive-list').replaceChildren(...categories.map(({name},i)=>{
      const group=make('details'), list=make('ol'), pool=pools[i+1];
      group.open=previous[i]??false;
      const summary=make('summary',name);
      summary.append(make('span',pool.filter(entry=>found.has(deck.indexOf(entry))).length+' / '+pool.length));
      for(const entry of pool){
        const li=make('li');
        if(found.has(deck.indexOf(entry))){
          li.append(make('strong',entry.title),make('p',entry.prompt));
        }else{
          li.textContent='未発見のお題';
          li.setAttribute('data-locked','');
        }
        list.append(li);
      }
      group.append(summary,list);
      return group;
    }));
  }
  function setPartyActive(value){active=!!value;get('deck').hidden=active;get('archive').hidden=active;renderControls()}
  function setBusy(value){busy=!!value;renderControls()}
  function onResult(entry){
    if(active)return;
    const index=deck.indexOf(entry);
    if(index<0||seen.includes(index))return;
    seen=cleanCollection([...seen,index]);
    try { if(storage){storage.setItem(COLLECTION_KEY,JSON.stringify(seen));saved=true} } catch {saved=false}
    renderControls();renderArchive();
  }
  renderControls();renderArchive();
  return {draw:()=>draws[sector+1](),onResult,setPartyActive,setBusy};
}

if (typeof document !== 'undefined') {
  let storage=null;
  try { storage=window.localStorage; } catch {}
  const solo=mountSolo(document,{storage});
  const party=mountParty(document,{storage,onModeChange:active=>solo.setPartyActive(active)});
  const partyDeck=createDraw();
  mountRoulette(document, {
    canDraw:party.canDraw,
    draw:()=>party.isActive()?partyDeck():solo.draw(),
    onResult:entry=>party.isActive()?party.onResult(entry):solo.onResult(entry),
    onBusy:solo.setBusy,
    reducedMotion: () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion==='off'
  });
}
