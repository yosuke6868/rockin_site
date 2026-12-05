import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categories, deck, createDraw, mountRoulette, nextTurn, restingAngle, newParty, partyPlayer, partyDraw, partyJudge, partyRemaining, partyScore, partyWinners, mountParty, cleanCollection, mountSolo, COLLECTION_KEY } from '../chaos-roulette.mjs';

test('eight sectors contribute three unique prompts each, without repeat within a cycle or across its boundary', () => {
  assert.equal(categories.length, 8);
  assert.ok(categories.every(category => category.prompts.length === 3));
  assert.equal(new Set(deck.map(entry => entry.title)).size, 24);
  for (const random of [() => 0, () => 0.999999]) {
    const draw = createDraw(random);
    let previous;
    for (let round = 0; round < 3; round++) {
      const entries = Array.from({ length: deck.length }, draw);
      assert.notEqual(entries[0], previous);
      assert.deepEqual(new Set(entries), new Set(deck));
      previous = entries.at(-1);
    }
  }
  let call = 0;
  const draw = createDraw(() => call++ < 23 ? 0.999 : 0);
  const entries = Array.from({ length: 25 }, draw);
  assert.equal(entries[23], deck[0]);
  assert.equal(entries[24], deck[1]);
});

test('all start and target sectors finish under the pointer after five or more turns', () => {
  for (let from = 0; from < 8; from++) {
    for (let to = 0; to < 8; to++) {
      const current = restingAngle(from);
      const target = nextTurn(current, to);
      assert.equal((target + to * 45) % 360, 0);
      assert.ok(target - current >= 1800 && target - current < 2160);
    }
  }
});

function fixture(options) {
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, { style: {}, children: [], setAttribute() {}, removeAttribute() {} });
    return nodes.get(id);
  };
  const history = get('history');
  history.prepend = item => history.children.unshift(item);
  Object.defineProperty(history, 'lastElementChild', { get: () => history.children.at(-1) });
  const button = get('spin');
  button.addEventListener = (event, handler) => { assert.equal(event, 'click'); button.click = handler; };
  mountRoulette({
    getElementById: id => get(id.slice('chaos-'.length)),
    createElement: () => ({ remove: () => history.children.pop() }),
  }, options);
  return get;
}

test('spin locks against double activation and still settles when animation is interrupted', async () => {
  const entry = deck.at(-1);
  let calls = 0;
  const get = fixture({ draw: () => { calls++; return entry; } });
  let cancel;
  get('wheel').animate = (_frames, { duration }) => {
    assert.equal(duration, 2100);
    return { finished: new Promise((_resolve, reject) => { cancel = reject; }) };
  };
  assert.equal(get('spin').disabled, false);
  const click = get('spin').click();
  await get('spin').click();
  assert.equal(calls, 1);
  cancel(new Error('interrupted'));
  await click;
  assert.equal(get('wheel').style.transform, 'rotate(45deg)');
  assert.equal(get('category').textContent, '08 / ' + entry.name);
  assert.equal(get('title').textContent, entry.title);
  assert.equal(get('prompt').textContent, entry.prompt);
  assert.equal(get('draw').textContent, '#01');
  assert.equal(get('history').children.length, 1);
  assert.equal(get('spin').textContent, 'もう一度回す');
});

test('reduced motion skips spin animation and history keeps the latest five draws', async () => {
  let cursor = 0;
  const get = fixture({ draw: () => deck[cursor++], reducedMotion: () => true });
  let animated = false;
  get('wheel').animate = () => { animated = true; };
  for (let i = 0; i < 7; i++) await get('spin').click();
  assert.equal(animated, false);
  assert.equal(get('empty').hidden, true);
  assert.equal(get('draw').textContent, '#07');
  assert.deepEqual(get('history').children.map(item => item.textContent),
    deck.slice(2, 7).reverse().map(entry => entry.title));
});

test('party mode rotates each player equally, scores once per turn, and handles ties', () => {
  for (let n=2;n<=6;n++) for(let rounds=1;rounds<=4;rounds++) for(const seconds of [15,30,60]) {
    const players=Array.from({length:n},(_,i)=>'Player '+i);
    let match=newParty(players,rounds,seconds);
    assert.equal(partyScore(match,3),match);
    for(let i=0;i<n*rounds;i++) {
      assert.equal(partyPlayer(match),i%n);
      match=partyDraw(match,deck[i%deck.length],1000);
      assert.equal(partyRemaining(match,1000),seconds);
      assert.equal(partyRemaining(match,1000+seconds*1000),0);
      assert.equal(partyDraw(match,deck[0],2000),match);
      assert.equal(partyScore(match,3),match);
      match=partyJudge(match);
      assert.equal(partyScore(match,4),match);
      match=partyScore(match,2);
      assert.equal(partyScore(match,2),match);
    }
    assert.equal(match.phase,'finished');
    assert.deepEqual(match.scores,players.map(()=>rounds*2));
    assert.deepEqual(partyWinners(match),players);
    assert.equal(partyDraw(match,deck[0],0),match);
  }
});
test('party setup rejects invalid or duplicate names and invalid settings', () => {
  for(const names of [[],['A'],['A',' A '],['A','B'.repeat(21)],Array.from({length:7},(_,i)=>String(i))]) assert.throws(()=>newParty(names,2,30));
  assert.throws(()=>newParty(['A','B'],0,30));
  assert.throws(()=>newParty(['A','B'],2,10));
  assert.deepEqual(newParty([' A ','','B'],1,15).players,['A','B']);
});
test('party controller connects the original draw, countdown, scoring, replay and solo mode', async () => {
  const nodes=new Map();
  function node(id) {
    if (!nodes.has(id)) {
      const attrs=new Map();
      const el={style:{},children:[],dataset:{},hidden:false,disabled:false,value:'',focus(){},setAttribute(k,v){attrs.set(k,v)},getAttribute(k){return attrs.get(k)},removeAttribute(k){attrs.delete(k)},addEventListener(k,fn){this[k]=fn},append(...items){this.children.push(...items)},prepend(item){this.children.unshift(item)},replaceChildren(...items){this.children=items}};
      Object.defineProperty(el,'lastElementChild',{get:()=>el.children.at(-1)});
      nodes.set(id,el);
    }
    return nodes.get(id);
  }
  let time=1000, callback=null, last='', serial=0;
  const scores=[0,1,2,3].map(i=>{const el=node('score'+i);el.dataset.partyScore=String(i);return el});
  const doc={getElementById:node,createElement:()=>{const el=node('new'+serial++);el.remove=()=>node('chaos-history').children.pop();return el},querySelectorAll:()=>scores,querySelector:()=>scores[0]};
  const controller=mountParty(doc,{now:()=>time,every:fn=>{callback=fn;return 1},cancel:()=>{callback=null},storage:{getItem:()=>last,setItem:(_,v)=>{last=v}}});
  let cursor=0;
  mountRoulette(doc,{...controller,draw:()=>deck[cursor++],reducedMotion:()=>true});
  const get=id=>node('party-'+id), spin=node('chaos-spin');
  await spin.click();
  assert.equal(cursor,1);
  get('names').value='A\nB';get('rounds').value='1';get('seconds').value='15';get('setup').submit({preventDefault(){}});
  let resultFocused=false; node('chaos-title').focus=()=>{resultFocused=true};
  await spin.click();
  assert.equal(resultFocused,true);
  assert.equal(spin.disabled,true);
  assert.equal(get('time').textContent,'15');
  await spin.click();assert.equal(cursor,2);
  time+=15000;callback();
  assert.equal(get('judge').hidden,false);assert.equal(callback,null);
  scores[3].click();scores[3].click();
  assert.equal(get('progress').value,1);assert.equal(spin.disabled,false);
  await spin.click();get('finish').click();scores[1].click();
  assert.equal(get('progress').value,2);assert.equal(spin.disabled,true);
  assert.match(get('answer-status').textContent,/優勝：A/);
  assert.match(last,/A/);
  get('replay').click();assert.equal(get('progress').value,0);
  await spin.click();get('stop').click();assert.equal(callback,null);
  assert.equal(get('setup').hidden,false);assert.equal(get('answer').hidden,true);
  assert.equal(get('last').hidden,false);await spin.click();assert.equal(cursor,5);
});

test('filtered deck cycles independently and handles one-entry pools',()=>{
 for(let i=0;i<8;i++){
  const pool=deck.filter(e=>e.sector===i), draw=createDraw(()=>0,pool);
  const one=Array.from({length:3},draw), two=Array.from({length:3},draw);
  assert.deepEqual(new Set(one),new Set(pool));
  assert.deepEqual(new Set(two),new Set(pool));
  assert.notEqual(one.at(-1),two[0]);
 }
 const single=createDraw(()=>0,[deck[0]]);
 assert.equal(single(),deck[0]);assert.equal(single(),deck[0]);
 assert.throws(()=>createDraw(()=>0,[]));
});
test('solo collection restores validated progress, locks filters while drawing, preserves party isolation and reveals only discovered prompts',()=>{
 const make=()=>({children:[],attrs:{},hidden:false,disabled:false,open:false,
  append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},
  setAttribute(k,v){this.attrs[k]=v},addEventListener(k,v){this[k]=v}});
 const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
 const doc={getElementById:node,createElement:make};
 let stored='[0,0,23,99,-1,"1",null]',writes=0;
 const storage={getItem:key=>{assert.equal(key,COLLECTION_KEY);return stored},setItem:(key,v)=>{assert.equal(key,COLLECTION_KEY);stored=v;writes++}};
 const solo=mountSolo(doc,{storage,random:()=>0});
 const get=id=>node('solo-'+id),filters=get('filters').children;
 assert.deepEqual(cleanCollection(JSON.parse(stored)),[0,23]);
 assert.equal(get('progress').value,2);
 assert.equal(filters.length,9);
 const group=get('archive-list').children[0];
 assert.equal(group.children[1].children[0].children[0].textContent,deck[0].title);
 assert.equal(group.children[1].children[1].textContent,'未発見のお題');
 group.open=true;
 filters[3].click();
 assert.equal(solo.draw().sector,2);
 solo.setBusy(true);assert.ok(filters.every(b=>b.disabled));
 filters[1].click();assert.equal(solo.draw().sector,2);
 solo.setBusy(false);assert.ok(filters.every(b=>!b.disabled));
 solo.onResult(deck[6]);assert.equal(writes,1);assert.deepEqual(JSON.parse(stored),[0,6,23]);
 assert.equal(get('archive-list').children[0].open,true);
 solo.onResult(deck[6]);assert.equal(writes,1);
 solo.setPartyActive(true);assert.equal(get('deck').hidden,true);assert.equal(get('archive').hidden,true);
 solo.onResult(deck[7]);assert.equal(writes,1);
 solo.setPartyActive(false);assert.equal(get('archive').hidden,false);
 const restored=mountSolo({getElementById:(()=>{const map=new Map();return id=>{if(!map.has(id))map.set(id,make());return map.get(id)}})(),createElement:make},{storage});
 assert.equal(typeof restored.draw,'function');
 const isolated=mountSolo({getElementById:(()=>{const map=new Map();return id=>{if(!map.has(id))map.set(id,make());return map.get(id)}})(),createElement:make},{storage:{getItem:()=>'{bad',setItem(){throw Error('quota')}}});
 isolated.onResult(deck[1]);
 assert.equal(typeof isolated.draw,'function');
});
