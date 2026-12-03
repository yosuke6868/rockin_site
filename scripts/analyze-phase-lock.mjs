import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {STAGES} from '../phase-lock.mjs';

const dirs = [[0,-1], [1,0], [0,1], [-1,0]];
export function enumerate(spec, {noPulse = false, check} = {}) {
  const maps = spec.maps.map(rows => rows.join(''));
  const w = spec.maps[0][0].length, h = spec.maps[0].length, n = w*h;
  const phased = maps.some(m => /[+-]/.test(m));
  const capped = Number.isInteger(spec.pulseLimit);
  const caps = capped ? spec.pulseLimit + 1 : 1;
  const labels = [null, ...Array.from({length: spec.links}, (_, i) =>
    maps.map(m => m.indexOf(String(i+1))))];
  // Unlimited stages merge histories that differ only by the number of pulses used.
  const id = (a,b,p,k,q) => (((k * caps + q) * 2 + p) * n + a) * n + b;
  const states = [], index = new Map(), goals = [];
  function add(a,b,p,k,q,depth) {
    const key = id(a,b,p,k,q);
    if (index.has(key)) return index.get(key);
    const s = {a,b,p,k,q,depth,out:[],in:[],dist:Infinity,short:0n};
    index.set(key, s);
    states.push(s);
    if (k === spec.links) goals.push(s);
    return s;
  }
  function walk(side, pos, d, p) {
    const [dx, dy] = dirs[d];
    const x = pos % w + (side ? -dx : dx), y = Math.floor(pos / w) + dy;
    if (x < 0 || x >= w || y < 0 || y >= h) return pos;
    const t = maps[side][y*w+x];
    return t === '#' || t === (p ? '+' : '-') ? pos : y*w+x;
  }
  const first = add(...maps.map(m => m.indexOf('S')), 0, 0, 0, 0);
  // Forward BFS: list every unique reachable state and record its earliest arrival.
  for (const s of states) {
    for (let d=0;d<5;d++) {
      let next;
      if (s.k !== spec.links && (d < 4 || (phased && !noPulse && (!capped || s.q < caps-1)))) {
        const [a,b] = d === 4 ? [s.a,s.b] : [walk(0,s.a,d,s.p),walk(1,s.b,d,s.p)];
        if (d === 4 || a !== s.a || b !== s.b) {
          const [ta,tb] = labels[s.k+1];
          next = add(a,b,phased ? 1-s.p : 0,s.k+Number(a===ta && b===tb),
            s.q+Number(capped && d===4),s.depth+1);
          s.out.push([d,next]);
          next.in.push(s);
        }
      }
      if (check) check(s,d,next);
    }
  }
  // Reverse BFS: exact remaining distance and number of shortest suffixes.
  for (const s of goals) {s.dist=0; s.short=1n;}
  const queue = [...goals];
  for (const s of queue)
    for (const prev of s.in) {
      if (!Number.isFinite(prev.dist)) {
        prev.dist = s.dist+1;
        queue.push(prev);
      }
      if (prev.dist === s.dist+1) prev.short += s.short;
    }
  return {first,states,labels,goals};
}
export function analyze(spec, graph = enumerate(spec), budget=spec.budget) {
  const {first,states,goals} = graph;
  const alive = states.filter(s => s.k < spec.links && s.depth + s.dist <= budget);
  function counter(){return {contexts:0,options:0,viable:0,optimal:0,single:0,singleAmongChoices:0,branching:0,multiViable:0,deadStructural:0,viableByDir:[0,0,0,0,0],optionsByDir:[0,0,0,0,0]};}
  function tally(c,s,t) {
    const ok=s.out.filter(([,n])=> t+1+n.dist <= budget);
    c.contexts++; c.options+=s.out.length; c.viable+=ok.length;
    c.optimal+=s.out.filter(([,n])=>n.dist===s.dist-1).length;
    c.single+=Number(ok.length===1);
    c.singleAmongChoices+=Number(ok.length===1 && s.out.length>=2);
    c.branching+=Number(s.out.length>=2);
    c.multiViable+=Number(ok.length>=2);
    c.deadStructural+=s.out.filter(([,n])=>!Number.isFinite(n.dist)).length;
    for (const [a] of s.out) c.optionsByDir[a]++;
    for (const [a] of ok) c.viableByDir[a]++;
  }
  const structural=counter();
  for (const s of alive) tally(structural,s,s.depth);
  const timed=counter(), phases=Array.from({length:spec.links},counter);
  // Time-layered DP: keep only still-solvable contexts, but count all distinct
  // input prefixes reaching each one, including longer detours.
  let active=new Map([[first,1n]]);
  const lengths={}, checkpoints=Array.from({length:spec.links},()=>new Map());
  for(let t=0;t<=budget && active.size;t++){
    const next=new Map();
    for(const [s,ways] of active) {
      if (s.k===spec.links) {lengths[t]=String(BigInt(lengths[t]??0)+ways); continue;}
      if (t+s.dist>budget) continue;
      tally(timed,s,t); tally(phases[s.k],s,t);
      for(const [,n] of s.out){
        if (t+1+n.dist>budget) continue;
        next.set(n,(next.get(n)??0n)+ways);
        if(n.k>s.k){
          const key=[n.p,n.q].join('/');
          const m=checkpoints[s.k], times=m.get(key)??new Set();
          times.add(t+1);m.set(key,times);
        }
      }
    }
    active=next;
  }
  const checkpointStates=checkpoints.map(m=>Object.fromEntries([...m].sort().map(([k,v])=>[k,[...v]])));
  const checkpointDistances=Array.from({length:spec.links},()=>new Map());
  for(const s of states) {
    for(const [,n] of s.out) if(n.k>s.k)
      checkpointDistances[s.k].set([n.p,n.q].join('/'),[n.depth,Number.isFinite(n.dist)?n.dist:null]);
  }
  const checksum={shortest:first.dist,shortestCount:String(first.short),lengths,reachable:states.length,reachableUnboundedOut:states.filter(s=>!Number.isFinite(s.dist)).length,
    withinBudget:states.filter(s=>s.depth<=budget).length,
    withinBudgetButNotSalvageable:states.filter(s=>s.depth<=budget && s.depth+s.dist>budget).length,
    totalLegalUnbounded:states.reduce((n,s)=>n+s.out.length,0),
    totalClearPreservingUnbounded:states.reduce((n,s)=>n+s.out.filter(([,q])=>Number.isFinite(q.dist)).length,0),
    structural,timed,phases,checkpointStates,
    checkpointDistances:checkpointDistances.map(m=>Object.fromEntries([...m].sort())),
  };
  if (Number.isFinite(first.dist) && first.dist<=budget && lengths[first.dist]!==String(first.short)) throw Error('Shortest counts disagree');
  return checksum;
}
// Count the clear sequences after removing every immediate two-turn return to the
// same full state. A pulse followed by a pulse qualifies only when it is unlimited.
export function withoutTwoTurnReturns(graph, budget) {
  const {first} = graph;
  const result = {};
  let current = new Map([[first, new Map([[null, 1n]])]]);
  for(let t=0;t<=budget && current.size;t++){
    const next=new Map();
    for(const [s,from] of current){
      const total=[...from.values()].reduce((a,b)=>a+b,0n);
      if(s.dist===0){result[t]=String(BigInt(result[t]??0)+total);continue;}
      for(const [,n] of s.out){
        if(t+1+n.dist>budget)continue;
        const count=total-(from.get(n)??0n);
        if(count===0n)continue;
        if(!next.has(n))next.set(n,new Map());
        const ways=next.get(n);
        ways.set(s,(ways.get(s)??0n)+count);
      }
    }
    current=next;
  }
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  for (const spec of STAGES) {
    const graph = enumerate(spec);
    const report = analyze(spec, graph);
    if (spec.phased) report.noPulse = enumerate(spec, {noPulse: true}).first.dist;
    report.noTwoTurnReturn = withoutTwoTurnReturns(graph, spec.budget);
    console.log(JSON.stringify({id: spec.id, budget: spec.budget, ...report}));
  }
}
